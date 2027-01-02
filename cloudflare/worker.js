// APML Portal production Worker — maintained in kundarwork-debug/APML-Portal.
// Cloudflare Git deployment trigger — no runtime behavior change.
// apml-drive-api — Cloudflare Worker

// Secrets to add in Cloudflare (Settings > Variables and Secrets):

//   CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET   (use your rotated secret)

//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID

const CONFIG = {

  CLOUD_NAME: 'wbrmw2pm',

  FIREBASE_DB_URL: 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app',

  FIREBASE_API_KEY: 'AIzaSyDrAUGVJcdSw5A6xyO3Tykjcp1hFFG_dWM',

  ADMIN_EMAILS: ['kundar.work@gmail.com', 'kundar701@gmail.com'],

  QUOTATION_CAP: 200,

  QUOTATION_FOLDER_NAMES: ['quotation', 'quotations'],

  QUOTATION_FOLDER_KEYS: ['quotation_folder'],

  DOWNLOAD_HOSTS: ['files.catbox.moe', 'litter.catbox.moe'],

  ALLOWED_ORIGINS: [

    'https://apmlportal.vercel.app',

    'https://kundarwork-debug.github.io',

  ],

  TELEGRAM_MAX_PER_MINUTE: 8,

  TELEGRAM_MIN_GAP_MS: 1200,

  TELEGRAM_COMMAND_COOLDOWN_MS: 3000,

  VISITOR_LOCATION: 'region',

  PRESENCE_PATH: 'analytics/active_sessions',

  ANNOUNCE_DEFAULT_HOURS: 12,

  ANNOUNCE_MAX_HOURS: 48,

  ANNOUNCE_MAX_CHARS: 280,

  PDF_TOTAL_PATH: 'analytics/pdf_generation/lifetime',

  MEDIA_TOTAL_PATH: 'analytics/media_downloads/lifetime',

  STATS_TIMEOUT_MS: 2500,

  COUNTER_SETTLE_MS: 700,

};

// Cloudflare keeps environment bindings constant for a deployed Worker script.
// Use the staging script's configured database/API key when present; production
// continues to use the existing constants as its fallback.
const DEFAULT_FIREBASE_DB_URL = CONFIG.FIREBASE_DB_URL
const DEFAULT_FIREBASE_API_KEY = CONFIG.FIREBASE_API_KEY
const DEFAULT_ALLOWED_ORIGINS = [...CONFIG.ALLOWED_ORIGINS]

let firebaseServiceAccountEmail = ''
let firebaseServiceAccountPrivateKey = ''
let firebaseServiceAccessToken = ''
let firebaseServiceAccessTokenExpiry = 0
let firebaseServiceTokenPromise = null

function applyFirebaseRuntimeConfig(env) {
  const databaseUrl = String(env?.FIREBASE_DB_URL || '').trim()
  CONFIG.FIREBASE_DB_URL = (databaseUrl || DEFAULT_FIREBASE_DB_URL).replace(/\/+$/, '')
  const apiKey = String(env?.FIREBASE_API_KEY || '').trim()
  CONFIG.FIREBASE_API_KEY = apiKey || DEFAULT_FIREBASE_API_KEY
  const extraOrigins = String(env?.ALLOWED_ORIGINS || '').split(',').map(item => item.trim()).filter(Boolean)
  CONFIG.ALLOWED_ORIGINS = [...new Set([...DEFAULT_ALLOWED_ORIGINS, ...extraOrigins])]
  firebaseServiceAccountEmail = String(env?.FIREBASE_SERVICE_ACCOUNT_EMAIL || '').trim()
  firebaseServiceAccountPrivateKey = String(env?.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim()
}

function base64UrlEncode(value) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value)
  let binary = ''
  for (let index = 0; index < bytes.length; index++) binary += String.fromCharCode(bytes[index])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

async function getFirebaseServiceAccessToken() {
  if (!firebaseServiceAccountEmail || !firebaseServiceAccountPrivateKey) return null
  if (firebaseServiceAccessToken && firebaseServiceAccessTokenExpiry > Date.now() + 60000) return firebaseServiceAccessToken
  if (firebaseServiceTokenPromise) return firebaseServiceTokenPromise

  firebaseServiceTokenPromise = (async () => {
    const pem = firebaseServiceAccountPrivateKey
      .replace(/-----BEGIN PRIVATE KEY-----/g, '')
      .replace(/-----END PRIVATE KEY-----/g, '')
      .replace(/\s/g, '')
    const der = Uint8Array.from(atob(pem), character => character.charCodeAt(0))
    const key = await crypto.subtle.importKey(
      'pkcs8',
      der,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign']
    )
    const issuedAt = Math.floor(Date.now() / 1000)
    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
    const claims = base64UrlEncode(JSON.stringify({
      iss: firebaseServiceAccountEmail,
      scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
      aud: 'https://oauth2.googleapis.com/token',
      iat: issuedAt,
      exp: issuedAt + 3600,
    }))
    const unsigned = header + '.' + claims
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
    const assertion = unsigned + '.' + base64UrlEncode(signature)
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.access_token) throw new Error(data.error_description || 'Firebase service-account token request failed.')
    firebaseServiceAccessToken = data.access_token
    firebaseServiceAccessTokenExpiry = Date.now() + Math.max(60, Number(data.expires_in) || 3600) * 1000
    return firebaseServiceAccessToken
  })()

  try {
    return await firebaseServiceTokenPromise
  } finally {
    firebaseServiceTokenPromise = null
  }
}

const CORS = {

  'Access-Control-Allow-Origin': '*',

  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',

  'Access-Control-Allow-Headers': 'Content-Type, Authorization',

};

const json = (data, status = 200) =>

  new Response(JSON.stringify(data), {

    status,

    headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },

  });

function parseCloudinaryUrl(url) {

  try {

    const u = new URL(url);

    if (u.hostname !== 'res.cloudinary.com') return null;

    const parts = u.pathname.split('/').filter(Boolean);

    if (parts[0] !== CONFIG.CLOUD_NAME || parts[2] !== 'upload') return null;

    const resourceType = parts[1];

    if (!['image', 'video', 'raw'].includes(resourceType)) return null;

    let rest = parts.slice(3);

    const v = rest.findIndex((p) => /^v\d+$/.test(p));

    if (v !== -1) rest = rest.slice(v + 1);

    let publicId = decodeURIComponent(rest.join('/'));

    if (resourceType !== 'raw') publicId = publicId.replace(/\.[^/.]+$/, '');

    return publicId ? { resourceType, publicId } : null;

  } catch {

    return null;

  }

}

async function cloudinaryDelete(env, items) {

  const groups = {};

  for (const it of items) (groups[it.resourceType] ||= []).push(it.publicId);

  const auth = 'Basic ' + btoa(`${env.CLOUDINARY_API_KEY}:${env.CLOUDINARY_API_SECRET}`);

  const results = [];

  for (const [type, ids] of Object.entries(groups)) {

    for (let i = 0; i < ids.length; i += 100) {

      const qs = new URLSearchParams();

      ids.slice(i, i + 100).forEach((id) => qs.append('public_ids[]', id));

      qs.set('invalidate', 'true');

      const res = await fetch(

        `https://api.cloudinary.com/v1_1/${CONFIG.CLOUD_NAME}/resources/${type}/upload?${qs}`,

        { method: 'DELETE', headers: { Authorization: auth } }

      );

      const body = await res.json().catch(() => ({}));

      const map = body.deleted || {};

      results.push({

        type,

        ok: res.ok,

        status: res.status,

        error: body.error && body.error.message,

        deleted: Object.keys(map).filter((k) => map[k] === 'deleted'),

        notFound: Object.keys(map).filter((k) => map[k] === 'not_found'),

      });

    }

  }

  return results;

}

function getFirebaseIdToken(request) {
  return String(request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim()
}

let firebaseJwksCache = null
let firebaseJwksCacheExpiry = 0
let firebaseJwksPromise = null

function base64UrlDecode(value) {
  const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4)
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0))
}

function base64UrlJson(value) {
  return JSON.parse(new TextDecoder().decode(base64UrlDecode(value)))
}

function getFirebaseProjectId() {
  try {
    const host = new URL(CONFIG.FIREBASE_DB_URL).hostname
    return host.replace(/-default-rtdb.*$/, '').replace(/\.firebaseio\.com$/, '')
  } catch {
    return ''
  }
}

async function getFirebaseSecureTokenKeys(forceRefresh = false) {
  if (!forceRefresh && firebaseJwksCache && firebaseJwksCacheExpiry > Date.now()) return firebaseJwksCache
  if (firebaseJwksPromise) return firebaseJwksPromise
  firebaseJwksPromise = (async () => {
    const response = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
    if (!response.ok) throw new Error('Firebase signing keys are unavailable.')
    const data = await response.json()
    firebaseJwksCache = Array.isArray(data.keys) ? data.keys : []
    firebaseJwksCacheExpiry = Date.now() + 60 * 60 * 1000
    return firebaseJwksCache
  })()
  try {
    return await firebaseJwksPromise
  } finally {
    firebaseJwksPromise = null
  }
}

async function getFirebaseUser(request) {
  const token = getFirebaseIdToken(request)
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const header = base64UrlJson(parts[0])
    const claims = base64UrlJson(parts[1])
    if (header.alg !== 'RS256' || !header.kid) return null

    const projectId = getFirebaseProjectId()
    if (!projectId) return null
    const now = Math.floor(Date.now() / 1000)
    if (
      claims.aud !== projectId ||
      claims.iss !== 'https://securetoken.google.com/' + projectId ||
      !claims.sub ||
      Number(claims.exp) <= now ||
      Number(claims.iat) > now + 300 ||
      claims.email_verified !== true
    ) return null

    let keys = await getFirebaseSecureTokenKeys()
    let jwk = keys.find(key => key.kid === header.kid)
    if (!jwk) {
      keys = await getFirebaseSecureTokenKeys(true)
      jwk = keys.find(key => key.kid === header.kid)
    }
    if (!jwk) return null

    const publicKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    )
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      base64UrlDecode(parts[2]),
      new TextEncoder().encode(parts[0] + '.' + parts[1])
    )
    if (!valid || !claims.email) return null
    return { email: String(claims.email).trim().toLowerCase(), token, uid: claims.sub }
  } catch {
    return null
  }
}

async function getFirebasePortalEmail(request) {
  const user = await getFirebaseUser(request)
  if (!user) return null
  const isAdmin = CONFIG.ADMIN_EMAILS.map(item => item.toLowerCase()).includes(user.email)
  return isAdmin || user.email.endsWith('@agarwalpackers.com') ? user.email : null
}

async function getFirebaseAdminEmail(request) {
  const email = await getFirebasePortalEmail(request)
  return email && CONFIG.ADMIN_EMAILS.map(item => item.toLowerCase()).includes(email) ? email : null
}

async function getSupabasePortalUser(request, env) {
  const token = String(request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim()
  const supabaseUrl = String(env.SUPABASE_URL || 'https://yvrhqjrswxnecdjxlpdx.supabase.co').replace(/\/+$/, '')
  const publishableKey = String(env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_XfkhOTUM5aMIjW0j7EH7KA_-OHvo5G5').trim()
  if (!token || !supabaseUrl || !publishableKey) return null
  try {
    const response = await fetch(supabaseUrl + '/auth/v1/user', {
      headers: { Authorization: 'Bearer ' + token, apikey: publishableKey },
    })
    if (!response.ok) return null
    const user = await response.json()
    const email = String(user.email || '').trim().toLowerCase()
    const verified = Boolean(user.email_confirmed_at || user.confirmed_at)
    const providers = Array.isArray(user.app_metadata?.providers) ? user.app_metadata.providers : []
    const googleProvider = user.app_metadata?.provider === 'google' || providers.includes('google')
    const admin = CONFIG.ADMIN_EMAILS.map(item => item.toLowerCase()).includes(email)
    if (!verified || !googleProvider || !(admin || email.endsWith('@agarwalpackers.com')) || !user.id) return null
    return { id: String(user.id), email, admin }
  } catch {
    return null
  }
}

async function createFirebaseCustomToken(user) {
  if (!firebaseServiceAccountEmail || !firebaseServiceAccountPrivateKey) {
    throw new Error('Firebase custom-token signing is not configured on the staging Worker.')
  }
  const pem = firebaseServiceAccountPrivateKey
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s/g, '')
  const der = Uint8Array.from(atob(pem), character => character.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const issuedAt = Math.floor(Date.now() / 1000)
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const payload = base64UrlEncode(JSON.stringify({
    iss: firebaseServiceAccountEmail,
    sub: firebaseServiceAccountEmail,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: issuedAt,
    exp: issuedAt + 3600,
    uid: 'supabase:' + user.id,
    claims: {
      email: user.email,
      email_verified: true,
      // Match the custom claims enforced by the production Firebase RTDB rules.
      portal_email: user.email,
      portal_email_verified: true,
      portal_admin: user.admin,
    },
  }))
  const unsigned = header + '.' + payload
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
  return unsigned + '.' + base64UrlEncode(signature)
}

async function requireFirebaseAdmin(request) {
  const portalEmail = await getFirebasePortalEmail(request)
  if (!portalEmail) return { response: json({ ok: false, error: 'Verified portal sign-in required' }, 401) }
  if (!CONFIG.ADMIN_EMAILS.map(item => item.toLowerCase()).includes(portalEmail)) {
    return { response: json({ ok: false, error: 'Administrator privileges required' }, 403) }
  }
  return { email: portalEmail }
}

async function trimQuotations(env, token) {
  if (!env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return { ok: false, error: 'Cloudinary Admin API credentials are missing; no quotation records were changed.' };
  }

  const galleryPaths = [
    'apml_ranked_gallery',
    'apml_hybrid_gallery',
    'apml_direct_browser_gallery',
    'apml_permanent_gallery',
    'apml_split_gallery'
  ];
  const paths = ['catbox_gdrive_folders', 'catbox_gdrive_files', ...galleryPaths];
  const firebaseBearer = (await getFirebaseServiceAccessToken()) || token
  const firebaseHeaders = firebaseBearer ? { Authorization: 'Bearer ' + firebaseBearer } : {}
  const responses = await Promise.all(paths.map(path => fetch(CONFIG.FIREBASE_DB_URL + '/' + path + '.json', { headers: firebaseHeaders })));
  const failed = responses.find(response => !response.ok);
  if (failed) return { ok: false, error: 'Firebase reference scan failed with HTTP ' + failed.status + '; no quotation records were changed.' };

  const values = await Promise.all(responses.map(response => response.json()));
  const folders = values[0] && typeof values[0] === 'object' ? values[0] : {};
  const files = values[1] && typeof values[1] === 'object' ? values[1] : {};
  const galleries = values.slice(2);
  const folderNames = new Set(CONFIG.QUOTATION_FOLDER_NAMES.map(name => String(name).toLowerCase()));
  const quotationFolderIds = new Set();

  for (const [id, folder] of Object.entries(folders)) {
    if (folder && folderNames.has(String(folder.name || '').trim().toLowerCase())) quotationFolderIds.add(id);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, folder] of Object.entries(folders)) {
      if (folder && quotationFolderIds.has(folder.parentId) && !quotationFolderIds.has(id)) {
        quotationFolderIds.add(id);
        changed = true;
      }
    }
  }

  const quotationFiles = Object.entries(files).filter(([, file]) =>
    file && !file.trashedAt && quotationFolderIds.has(file.parentId)
  ).map(([key, file]) => {
    const url = file.fileId || file.url || file.secure_url || '';
    return { key, file, asset: parseCloudinaryUrl(url), timestamp: Number(file.timestamp || file.createdAt || file.uploadedAt || 0) };
  });

  if (quotationFiles.length <= CONFIG.QUOTATION_CAP) {
    return { ok: true, scanned: quotationFiles.length, kept: quotationFiles.length, trimmed: 0, cloudinaryDeleted: 0, sharedAssetsPreserved: 0 };
  }
  if (quotationFiles.some(item => !Number.isFinite(item.timestamp) || item.timestamp <= 0)) {
    return { ok: false, scanned: quotationFiles.length, error: 'Some quotation files have no valid upload timestamp. Cleanup was stopped to avoid deleting the wrong files.' };
  }

  const oldest = quotationFiles.sort((a, b) => a.timestamp - b.timestamp || a.key.localeCompare(b.key));
  const toDelete = oldest.slice(0, quotationFiles.length - CONFIG.QUOTATION_CAP);
  const deletingKeys = new Set(toDelete.map(item => item.key));
  const retainedAssets = new Set();

  const addRetainedReference = url => {
    const parsed = parseCloudinaryUrl(url);
    if (parsed) retainedAssets.add(parsed.resourceType + '/' + parsed.publicId);
  };
  for (const [key, file] of Object.entries(files)) {
    if (!file || deletingKeys.has(key)) continue;
    addRetainedReference(file.fileId || file.url || file.secure_url || '');
  }
  for (const gallery of galleries) {
    if (!gallery || typeof gallery !== 'object') continue;
    for (const item of Object.values(gallery)) {
      if (item && typeof item === 'object') addRetainedReference(item.url || item.fileUrl || item.secure_url || item.fileId || '');
    }
  }

  let trimmed = 0, cloudinaryDeleted = 0, cloudinaryAlreadyMissing = 0, sharedAssetsPreserved = 0;
  const errors = [];
  for (const item of toDelete) {
    if (!item.asset) {
      errors.push({ key: item.key, error: 'Quotation PDF URL is not a supported Cloudinary URL; record retained.' });
      continue;
    }
    const assetKey = item.asset.resourceType + '/' + item.asset.publicId;
    if (retainedAssets.has(assetKey)) {
      sharedAssetsPreserved++;
    } else {
      let results;
      try {
        results = await cloudinaryDelete(env, [item.asset]);
      } catch (error) {
        errors.push({ key: item.key, error: 'Cloudinary deletion failed: ' + String(error?.message || error) });
        continue;
      }
      const result = results.find(entry => entry.type === item.asset.resourceType);
      const deleted = result?.deleted?.includes(item.asset.publicId);
      const notFound = result?.notFound?.includes(item.asset.publicId);
      if (!result?.ok || (!deleted && !notFound)) {
        errors.push({ key: item.key, error: result?.error || 'Cloudinary did not confirm deletion.' });
        continue;
      }
      if (deleted) cloudinaryDeleted++;
      if (notFound) cloudinaryAlreadyMissing++;
    }

    try {
      const response = await fetch(CONFIG.FIREBASE_DB_URL + '/catbox_gdrive_files/' + encodeURIComponent(item.key) + '.json', { method: 'DELETE', headers: firebaseHeaders });
      if (!response.ok) {
        errors.push({ key: item.key, error: 'Cloudinary step completed but Firebase returned HTTP ' + response.status + '; record may need retry.' });
        continue;
      }
      trimmed++;
    } catch (error) {
      errors.push({ key: item.key, error: 'Cloudinary step completed but Firebase deletion failed: ' + String(error?.message || error) });
    }
  }

  const remaining = quotationFiles.length - trimmed;
  const ok = errors.length === 0 && remaining <= CONFIG.QUOTATION_CAP;
  const summary = { ok, scanned: quotationFiles.length, kept: remaining, trimmed, cloudinaryDeleted, cloudinaryAlreadyMissing, sharedAssetsPreserved, errors };
  if (!ok) console.error('APML quotation retention cleanup incomplete:', JSON.stringify(summary));
  else console.log('APML quotation retention cleanup completed:', JSON.stringify(summary));
  return summary;
}

let quotationTrimInFlight = null;
function runQuotationTrimSerialized(env, token) {
  if (!quotationTrimInFlight) {
    quotationTrimInFlight = trimQuotations(env, token).finally(() => {
      quotationTrimInFlight = null;
    });
  }
  return quotationTrimInFlight;
}

const TRASH_RETENTION_MS = 60 * 24 * 60 * 60 * 1000;

// Hourly retention sweep for APML Drive and Gallery Trash Archive.
// Missing trashedAt values are stamped on first sweep so legacy trash receives
// a full 60-day grace period after this feature is deployed.
async function purgeExpiredTrash(env) {
  // Automatic Trash retention deletion has been disabled. No files or Cloudinary assets are removed.
  return { disabled: true, note: 'Automatic Trash deletion is disabled.' };
}

const TG_EMOJI = { pdf: '🧾', drive: '📥', gallery: '🖼️', visit: '🟢', bug: '🚨', error: '🧯' };


function isAutomatedUserAgent(value) {
  const ua = String(value || '').trim();
  if (!ua) return true;
  return /(?:bot|crawler|spider|slurp|preview|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|google-inspectiontool|adsbot-google|bingpreview|duckduckbot|applebot|baiduspider|yandex|sogou|bytespider|petalbot|amazonbot|gptbot|claudebot|perplexitybot|ccbot|ahrefsbot|semrushbot|mj12bot|dotbot|dataforseobot|uptimerobot|pingdom|statuscake|site24x7|headless|lighthouse|pagespeed|gtmetrix|phantomjs|selenium|playwright|puppeteer|webdriver|curl|wget|python-requests|python-urllib|go-http-client|node-fetch|axios|okhttp|postmanruntime|scrapy|validator)/i.test(ua);
}

function tgClean(v, max) {

  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

}

function tgEsc(v) {

  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\\"/g, '&quot;').replace(/'/g, '&#39;');

}

function tgOriginAllowed(request) {

  if (!CONFIG.ALLOWED_ORIGINS.length) return true;

  const origin = request.headers.get('Origin') || '';
  if (CONFIG.ALLOWED_ORIGINS.includes(origin)) return true;
  return /^https:\/\/apml-portal-react-[a-z0-9-]+-kundarwork-debug\.vercel\.app$/i.test(origin);

}

async function tgSendMessage(env, chatId, payload) {
  if (!env.TELEGRAM_BOT_TOKEN || !chatId) return { ok: false, status: 503, data: { description: 'Telegram is not configured' } };
  const kv = env.ANNOUNCE_KV, now = Date.now();
  if (!kv) return { ok: false, status: 503, data: { description: 'Telegram safety storage is not configured; message not sent' } };
  // KV is shared across Worker isolates, unlike module memory. It is eventually
  // consistent, so this is a conservative best-effort guard, not an atomic queue.
  if (kv) {
    try {
      const pausedUntil = Number(await kv.get('telegram_global_pause_until') || 0);
      if (pausedUntil > now) return { ok:false,status:429,data:{description:'Telegram paused after rate limit',parameters:{retry_after:Math.ceil((pausedUntil-now)/1000)}} };
      const lastSent = Number(await kv.get('telegram_last_send_at') || 0);
      const gap = CONFIG.TELEGRAM_MIN_GAP_MS - (now-lastSent);
      if (gap > 0) return { ok:false,status:429,data:{description:'Telegram pacing limit',parameters:{retry_after:Math.ceil(gap/1000)}} };
      const minuteKey='telegram_send_minute:'+Math.floor(now/60000);
      const count=Number(await kv.get(minuteKey)||0);
      if(count>=CONFIG.TELEGRAM_MAX_PER_MINUTE) return {ok:false,status:429,data:{description:'Telegram safety limit reached',parameters:{retry_after:60-Math.floor((now%60000)/1000)}}};
      await kv.put('telegram_last_send_at',String(now),{expirationTtl:120});
      await kv.put(minuteKey,String(count+1),{expirationTtl:120});
    } catch(error) {
      console.error('Telegram safety guard unavailable:',error);
      return {ok:false,status:503,data:{description:'Telegram safety storage unavailable; not sent'}};
    }
  }
  let response,data;
  try {
    response=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendMessage',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:chatId,...payload})
    });
    data=await response.json().catch(()=>({}));
  } catch(error) {
    return {ok:false,status:502,data:{description:'Telegram network request failed'}};
  }
  if(response.status===429||(data&&data.error_code===429)) {
    const retryAfter=Math.max(5,Math.min(3600,Number(data.parameters&&data.parameters.retry_after)||30));
    if(kv) try { await kv.put('telegram_global_pause_until',String(Date.now()+retryAfter*1000),{expirationTtl:retryAfter+30}); }
    catch(error) { console.error('Could not persist Telegram retry pause:',error); }
  }
  return {ok:response.ok&&!!data.ok,status:response.status,data};
}



async function tgSendPhoto(env, chatId, photo, caption) {
  if (!env.TELEGRAM_BOT_TOKEN || !chatId) return {ok:false,status:503,data:{description:'Telegram is not configured'}};
  const kv=env.ANNOUNCE_KV,now=Date.now();
  if(!kv)return {ok:false,status:503,data:{description:'Telegram safety storage is not configured'}};
  try {
    const pausedUntil=Number(await kv.get('telegram_global_pause_until')||0);
    if(pausedUntil>now)return {ok:false,status:429,data:{description:'Telegram paused after rate limit',parameters:{retry_after:Math.ceil((pausedUntil-now)/1000)}}};
    const lastSent=Number(await kv.get('telegram_last_send_at')||0),gap=CONFIG.TELEGRAM_MIN_GAP_MS-(now-lastSent);
    if(gap>0)return {ok:false,status:429,data:{description:'Telegram pacing limit',parameters:{retry_after:Math.ceil(gap/1000)}}};
    const minuteKey='telegram_send_minute:'+Math.floor(now/60000),count=Number(await kv.get(minuteKey)||0);
    if(count>=CONFIG.TELEGRAM_MAX_PER_MINUTE)return {ok:false,status:429,data:{description:'Telegram safety limit reached',parameters:{retry_after:60-Math.floor((now%60000)/1000)}}};
    await kv.put('telegram_last_send_at',String(now),{expirationTtl:120});await kv.put(minuteKey,String(count+1),{expirationTtl:120});
  } catch(error) {console.error('Telegram photo safety guard unavailable:',error);return {ok:false,status:503,data:{description:'Telegram safety storage unavailable; not sent'}};}
  let response,data;
  try {response=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendPhoto',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chatId,photo,caption,parse_mode:'HTML'})});data=await response.json().catch(()=>({}));}
  catch(error){return {ok:false,status:502,data:{description:'Telegram photo request failed'}};}
  if(response.status===429||(data&&data.error_code===429)){const retryAfter=Math.max(5,Math.min(3600,Number(data.parameters&&data.parameters.retry_after)||30));try{await kv.put('telegram_global_pause_until',String(Date.now()+retryAfter*1000),{expirationTtl:retryAfter+30})}catch(error){console.error('Could not persist Telegram retry pause:',error)}}
  return {ok:response.ok&&!!data.ok,status:response.status,data};
}



// Quotation PDF delivery. PDFs are delivered immediately via ctx.waitUntil when
// queued; KV is only retained for retry if Telegram fails or rate-limits.
const QUOTE_PDF_PREFIX = 'quotation_pdf_job:';
async function sendAndFinalizeQuotationPdfJob(env, keyName, job) {
  const kv = env.ANNOUNCE_KV;
  if (!kv || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const result = await sendTelegramPdf(env, job);
  if (result.ok) { await kv.delete(keyName); return; }
  job.attempts = (Number(job.attempts) || 0) + 1;
  if (job.attempts >= 5) {
    await kv.delete(keyName);
    console.error('Delayed quotation PDF delivery abandoned after retries:', job.id, result.error || 'retry limit');
    return;
  }
  job.dueAt = Date.now() + Math.max(30, Number(result.retryAfter) || 60) * 1000;
  await kv.put(keyName, JSON.stringify(job), { expirationTtl: 86400 });
}
async function handleQuotationPdfQueue(request, env, ctx) {
  if (!await getFirebasePortalEmail(request)) return json({ ok: false, error: 'Verified portal sign-in required' }, 401)
  if (!env.ANNOUNCE_KV || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json({ok:false,error:'Background PDF delivery is not configured'},503);
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  const rateKey='quotation_pdf_upload_rate:'+ip;
  const count=Number(await env.ANNOUNCE_KV.get(rateKey)||0);
  if(count>=20) return json({ok:false,error:'Upload limit reached; try again later'},429);
  let form;
  try { form=await request.formData(); } catch { return json({ok:false,error:'Invalid multipart upload'},400); }
  const file=form.get('file');
  if(!(file instanceof File)||file.size<=0||file.size>8*1024*1024) return json({ok:false,error:'PDF must be between 1 byte and 8 MB'},413);
  if(file.type!=='application/pdf') return json({ok:false,error:'Only PDF files are accepted'},415);
  let metadata={};
  try { metadata=JSON.parse(String(form.get('metadata')||'{}')); } catch {}
  const clean=(v,n)=>tgClean(v,n);
  const id=crypto.randomUUID();
  const bytes=new Uint8Array(await file.arrayBuffer());
  let binary='';
  for(let i=0;i<bytes.length;i+=0x8000) binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  const keyName=QUOTE_PDF_PREFIX+id;
  const job={id,fileName:clean(file.name,150)||'Quotation.pdf',caption:'🧾 <b>APML Quotation</b>\n📄 '+tgEsc(clean(metadata.quotationNo,80)||'Quotation')+'\n👤 '+tgEsc(clean(metadata.customer,100)||'Customer')+'\n🏢 '+tgEsc(clean(metadata.company,100))+'\n🚚 '+tgEsc(clean(metadata.route,160))+'\n💰 '+tgEsc(clean(metadata.total,60))+'\n🕒 '+tgTime(),pdfBase64:btoa(binary),dueAt:Date.now(),attempts:0,createdAt:Date.now()};
  await env.ANNOUNCE_KV.put(keyName,JSON.stringify(job),{expirationTtl:86400});
  await env.ANNOUNCE_KV.put(rateKey,String(count+1),{expirationTtl:3600});
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(sendAndFinalizeQuotationPdfJob(env, keyName, job).catch(error => console.error('Immediate quotation PDF delivery failed:', id, error)));
  }
  return json({ok:true,id,dueAt:job.dueAt,delaySeconds:0});
}
async function sendTelegramPdf(env,job) {
  const kv=env.ANNOUNCE_KV,now=Date.now();
  const pausedUntil=Number(await kv.get('telegram_global_pause_until')||0);
  if(pausedUntil>now) return {ok:false,retryAfter:Math.ceil((pausedUntil-now)/1000)};
  const lastSent=Number(await kv.get('telegram_last_send_at')||0);
  const gap=CONFIG.TELEGRAM_MIN_GAP_MS-(now-lastSent);
  if(gap>0) return {ok:false,retryAfter:Math.ceil(gap/1000)};
  const minuteKey='telegram_send_minute:'+Math.floor(now/60000),count=Number(await kv.get(minuteKey)||0);
  if(count>=CONFIG.TELEGRAM_MAX_PER_MINUTE) return {ok:false,retryAfter:60-Math.floor((now%60000)/1000)};
  await kv.put('telegram_last_send_at',String(now),{expirationTtl:120});
  await kv.put(minuteKey,String(count+1),{expirationTtl:120});
  const bytes=Uint8Array.from(atob(job.pdfBase64),c=>c.charCodeAt(0));
  const form=new FormData();
  form.append('chat_id',env.TELEGRAM_CHAT_ID);
  form.append('caption',job.caption);
  form.append('parse_mode','HTML');
  form.append('document',new Blob([bytes],{type:'application/pdf'}),job.fileName);
  try {
    const res=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendDocument',{method:'POST',body:form});
    const data=await res.json().catch(()=>({}));
    if(res.ok&&data.ok) return {ok:true};
    if(res.status===429) return {ok:false,retryAfter:Math.max(5,Number(data.parameters?.retry_after)||30)};
    return {ok:false,retryAfter:60,error:data.description||('Telegram HTTP '+res.status)};
  } catch { return {ok:false,retryAfter:60,error:'Network error'}; }
}
async function processQuotationPdfJobs(env) {
  const kv=env.ANNOUNCE_KV;
  if(!kv||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_CHAT_ID) return;
  const listed=await kv.list({prefix:QUOTE_PDF_PREFIX,limit:20});
  for(const key of listed.keys||[]) {
    const raw=await kv.get(key.name);
    if(!raw) continue;
    let job; try { job=JSON.parse(raw); } catch { await kv.delete(key.name); continue; }
    if(Number(job.dueAt)>Date.now()) continue;
    await sendAndFinalizeQuotationPdfJob(env, key.name, job);
  }
}


const RATEMATE_JOB_PREFIX = 'ratemate_job:';

async function handleRateMateQueue(request, env, ctx) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return json({ ok: false, error: 'Authentication required' }, 401);

  const apiKey = 'sb_publishable_giJTH3aiAL0R5uekwKOHgA_EpJiQ-Il';
  const base = 'https://ivnlscjnhxgsgzwbayxo.supabase.co';
  const headers = { apikey: apiKey, Authorization: auth, 'Content-Type': 'application/json' };

  const userRes = await fetch(base + '/auth/v1/user', { headers: { apikey: apiKey, Authorization: auth } });
  if (!userRes.ok) return json({ ok: false, error: 'Invalid employee session' }, 401);
  const profileRes = await fetch(base + '/rest/v1/rpc/ai_get_my_profile', { method: 'POST', headers, body: '{}' });
  if (!profileRes.ok) return json({ ok: false, error: 'APML AI access is not active' }, 403);
  const profile = await profileRes.json().catch(() => ({}));

  if (!env.ANNOUNCE_KV || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return json({ ok: false, error: 'Telegram queue is unavailable' }, 503);
  }

  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }

  const type = String(body && body.type || '');
  const sessionId = String(body && body.sessionId || '');
  const jobId = String(body && body.jobId || '').slice(0, 120);
  if (!/^[0-9a-f-]{36}$/i.test(sessionId) || !/^[a-zA-Z0-9:_-]{8,120}$/.test(jobId) || !['activity', 'transcript'].includes(type)) {
    return json({ ok: false, error: 'Invalid job' }, 400);
  }

  const key = RATEMATE_JOB_PREFIX + jobId;
  const doneKey = 'ratemate_done:' + jobId;
  const failedKey = 'ratemate_failed:' + jobId;
  if (await env.ANNOUNCE_KV.get(doneKey) || await env.ANNOUNCE_KV.get(failedKey) || await env.ANNOUNCE_KV.get(key)) {
    return json({ ok: true, duplicate: true });
  }

  const job = { id: jobId, type, createdAt: Date.now(), dueAt: Date.now(), attempts: 0 };
  if (type === 'activity') {
    const sessionRes = await fetch(base + '/rest/v1/rpc/ai_ratemate_start_session', {
      method: 'POST', headers, body: JSON.stringify({ p_session_id: sessionId })
    });
    if (!sessionRes.ok) return json({ ok: false, error: 'Unable to verify conversation session' }, 403);
    job.text = '🟢 APML ChatMate — New conversation started\nEmployee: ' +
      tgClean(profile.employee_name || profile.email, 100) + '\nEmail: ' +
      tgClean(profile.email, 140) + '\nStarted: ' + tgTime();
  } else {
    const transcriptRes = await fetch(base + '/rest/v1/rpc/ai_ratemate_get_session_transcript', {
      method: 'POST', headers, body: JSON.stringify({ p_session_id: sessionId })
    });
    if (!transcriptRes.ok) return json({ ok: false, error: 'Completed conversation transcript not available' }, 403);
    const transcript = await transcriptRes.json().catch(() => null);
    if (!transcript || !Array.isArray(transcript.messages) || !transcript.messages.length) {
      return json({ ok: false, error: 'Conversation transcript is empty' }, 400);
    }
    const safeName = String(transcript.employee_name || transcript.email || 'Employee').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
    const date = new Date(transcript.started_at || Date.now()).toISOString().slice(0, 10);
    job.filename = 'APML_RateMate_' + safeName + '_' + date + '_' + sessionId.slice(0, 8) + '.txt';
    job.caption = 'APML ChatMate conversation — ' + tgClean(transcript.employee_name || transcript.email, 100);
    const lines = [
      'APML CHATMATE — CONVERSATION TRANSCRIPT',
      'Employee: ' + (transcript.employee_name || ''),
      'Email: ' + (transcript.email || ''),
      'Started: ' + (transcript.started_at || ''),
      'Ended: ' + (transcript.ended_at || ''),
      'Session ID: ' + sessionId,
      '',
      '==================================================',
      ''
    ];
    for (const item of transcript.messages) {
      const who = item.role === 'assistant' ? 'APML ChatMate' : item.role === 'user' ? 'Employee' : item.role;
      lines.push('[' + String(item.created_at || '') + '] ' + who + ':', String(item.content || ''), '');
    }
    const content = lines.join('\n');
    if (content.length > 1800000) return json({ ok: false, error: 'Transcript exceeds Telegram file limit' }, 413);
    const bytes = new TextEncoder().encode(content);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    job.contentBase64 = btoa(binary);
  }

  await env.ANNOUNCE_KV.put(key, JSON.stringify(job), { expirationTtl: 604800 });
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(finalizeRateMateJob(env, key, job).catch(error => console.error('Immediate RateMate Telegram delivery failed:', jobId, error)));
  }
  return json({ ok: true, queued: true, jobId });
}

async function sendTelegramTxt(env, job) {
  const kv = env.ANNOUNCE_KV;
  const now = Date.now();
  const pausedUntil = Number(await kv.get('telegram_global_pause_until') || 0);
  if (pausedUntil > now) return { ok: false, retryAfter: Math.ceil((pausedUntil - now) / 1000) };

  const lastSent = Number(await kv.get('telegram_last_send_at') || 0);
  const gap = CONFIG.TELEGRAM_MIN_GAP_MS - (now - lastSent);
  if (gap > 0) return { ok: false, retryAfter: Math.ceil(gap / 1000) };

  const minuteKey = 'telegram_send_minute:' + Math.floor(now / 60000);
  const count = Number(await kv.get(minuteKey) || 0);
  if (count >= CONFIG.TELEGRAM_MAX_PER_MINUTE) return { ok: false, retryAfter: 60 - Math.floor(now % 60000 / 1000) };

  await kv.put('telegram_last_send_at', String(now), { expirationTtl: 120 });
  await kv.put(minuteKey, String(count + 1), { expirationTtl: 120 });

  const bytes = Uint8Array.from(atob(job.contentBase64), c => c.charCodeAt(0));
  const form = new FormData();
  form.append('chat_id', env.TELEGRAM_CHAT_ID);
  form.append('caption', job.caption || 'APML ChatMate conversation transcript');
  form.append('document', new Blob([bytes], { type: 'text/plain;charset=utf-8' }), job.filename || 'APML_RateMate_Conversation.txt');

  try {
    const response = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendDocument', { method: 'POST', body: form });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.ok) return { ok: true };
    const retryAfter = Math.max(5, Math.min(3600, Number(data.parameters && data.parameters.retry_after) || 60));
    if (response.status === 429) {
      await kv.put('telegram_global_pause_until', String(Date.now() + retryAfter * 1000), { expirationTtl: retryAfter + 30 });
    }
    return { ok: false, retryAfter, error: data.description || 'Telegram HTTP ' + response.status };
  } catch {
    return { ok: false, retryAfter: 60, error: 'Telegram network request failed' };
  }
}

async function finalizeRateMateJob(env, keyName, job) {
  const kv = env.ANNOUNCE_KV;
  if (!kv || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const result = job.type === 'activity'
    ? await tgSendMessage(env, env.TELEGRAM_CHAT_ID, { text: job.text })
    : await sendTelegramTxt(env, job);

  if (result && result.ok) {
    await kv.put('ratemate_done:' + job.id, '1', { expirationTtl: 2592000 });
    await kv.delete(keyName);
    return;
  }

  job.attempts = (Number(job.attempts) || 0) + 1;
  if (job.attempts >= 10) {
    await kv.put('ratemate_failed:' + job.id, JSON.stringify({
      id: job.id, type: job.type, failedAt: Date.now(),
      error: result?.data?.description || result?.error || 'retry limit'
    }), { expirationTtl: 2592000 });
    await kv.delete(keyName);
    console.error('RateMate Telegram job exhausted retries:', job.id);
    return;
  }
  const retryAfter = Number(result?.data?.parameters?.retry_after || result?.retryAfter || 60);
  job.dueAt = Date.now() + Math.max(30, retryAfter) * 1000;
  await kv.put(keyName, JSON.stringify(job), { expirationTtl: 604800 });
}

async function processRateMateJobs(env) {
  const kv = env.ANNOUNCE_KV;
  if (!kv || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;

  // Scan first; do not create/read/delete a lock when the queue has no due work.
  const listed = await kv.list({ prefix: RATEMATE_JOB_PREFIX, limit: 50 });
  const jobs = [];
  for (const key of listed.keys || []) {
    const raw = await kv.get(key.name);
    if (!raw) continue;
    try {
      const job = JSON.parse(raw);
      if (Number(job.dueAt || 0) <= Date.now()) jobs.push({ key: key.name, job });
    } catch { await kv.delete(key.name); }
  }
  jobs.sort((a, b) => Number(a.job.createdAt || 0) - Number(b.job.createdAt || 0));
  if (!jobs.length) return;

  const lockKey = 'ratemate_job_lock';
  if (await kv.get(lockKey)) return;
  await kv.put(lockKey, '1', { expirationTtl: 55 });

  try {
    await finalizeRateMateJob(env, jobs[0].key, jobs[0].job);
  } finally {
    await kv.delete(lockKey);
  }
}

function tgTime() {

  try {

    return new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST';

  } catch (e) { return new Date().toISOString(); }

}

function tgItem(raw) {

  const type = TG_EMOJI[raw && raw.type] ? raw.type : 'drive';

  return {

    type: type,

    title: tgClean(raw && raw.title, 60) || 'File downloaded',

    file: tgClean(raw && raw.file, 150) || '(no name)',

    folder: tgClean(raw && raw.folder, 150),

    message: tgClean(raw && raw.message, 700),

    image: raw && typeof raw.image === 'string' && /^https:\/\/res\.cloudinary\.com\/wbrmw2pm\/image\/upload\//.test(raw.image) ? raw.image : '',

  };

}

function tgPlace(request) {

  const level = CONFIG.VISITOR_LOCATION;

  if (!level || level === 'off') return '';

  const cf = (request && request.cf) || {};

  const parts = level === 'city' ? [cf.city, cf.region, cf.country] : level === 'country' ? [cf.country] : [cf.region, cf.country];

  return parts.filter(Boolean).map((x) => tgClean(x, 40)).join(', ');

}

async function fbRead(path, token) {

  const ctl = new AbortController();

  const timer = setTimeout(() => ctl.abort(), CONFIG.STATS_TIMEOUT_MS);

  try {

    const bearer = token || await getFirebaseServiceAccessToken()
    const res = await fetch(CONFIG.FIREBASE_DB_URL + '/' + path + '.json', { signal: ctl.signal, headers: bearer ? { Authorization: 'Bearer ' + bearer } : {} });

    if (!res.ok) return { ok: false };

    return { ok: true, value: await res.json() };

  } catch (e) {

    return { ok: false };

  } finally {

    clearTimeout(timer);

  }

}


async function fbReadLimited(path, limit = 500) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), CONFIG.STATS_TIMEOUT_MS);
  try {
    const query = '?orderBy=%22%24key%22&limitToLast=' + Math.max(1, Math.min(500, limit));
    const bearer = await getFirebaseServiceAccessToken()
    const res = await fetch(CONFIG.FIREBASE_DB_URL + '/' + path + '.json' + query, { signal: ctl.signal, headers: bearer ? { Authorization: 'Bearer ' + bearer } : {} });
    if (!res.ok) return { ok: false };
    return { ok: true, value: await res.json() };
  } catch (e) {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

const asCount = (r) => (r.ok && typeof r.value === 'number' && isFinite(r.value) && r.value >= 0 ? Math.floor(r.value) : null);

function getTodayIST() {

  try {

    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  } catch (e) {

    return new Date().toISOString().slice(0, 10);

  }

}

// Count live people from the canonical Firebase presence tree: presence/{uid}/{sessionId}.
 // Shell heartbeats refresh session timestamps every 30 seconds; stale records are
 // excluded after 90 seconds, and multiple active tabs/sessions for one UID count once.
const LIVE_PRESENCE_PATH = 'presence';
const LIVE_PRESENCE_TTL_MS = 90 * 1000;
function countLivePeople(presence, now = Date.now()) {
  if (!presence.ok) return null;
  const users = presence.value && typeof presence.value === 'object' ? presence.value : {};
  let count = 0;
  for (const sessions of Object.values(users)) {
    if (!sessions || typeof sessions !== 'object') continue;
    const hasLiveSession = Object.values(sessions).some(session => {
      if (!session || session.online !== true) return false;
      const timestamp = Number(session.timestamp);
      return Number.isFinite(timestamp) && timestamp > 0 &&
        timestamp <= now + 30 * 1000 && now - timestamp <= LIVE_PRESENCE_TTL_MS;
    });
    if (hasLiveSession) count++;
  }
  return count;
}

async function liveStatsWithDaily() {
  const todayKey = getTodayIST();
  const [presence, pdfsTotal, mediaTotal, todayPdf, todayMedia] = await Promise.all([
    fbRead(LIVE_PRESENCE_PATH),
    fbRead(CONFIG.PDF_TOTAL_PATH),
    fbRead(CONFIG.MEDIA_TOTAL_PATH),
    fbRead(`analytics/pdf_generation/daily/${todayKey}`),
    fbRead(`analytics/media_downloads/daily/${todayKey}`)
  ]);
  return {
    online: countLivePeople(presence),
    totalPdfs: asCount(pdfsTotal),
    totalMedia: asCount(mediaTotal),
    todayVisitors: null,
    todayPdfs: todayPdf.ok ? (Number(todayPdf.value) || 0) : null,
    todayMedia: todayMedia.ok ? (Number(todayMedia.value) || 0) : null
  };
}

const tgNum = (n) => n === null || n === undefined ? '—' : Number(n).toLocaleString('en-IN');

function tgStatsLines(st) {

  st = st || {};

  const has = (v) => v !== null && v !== undefined;

  return '👥 ' + (has(st.online) ? st.online + (st.online === 1 ? ' person' : ' people') + ' online now' : 'Online now: —') + '\n' +

    '🧾 ' + (has(st.totalPdfs) ? tgNum(st.totalPdfs) + ' total PDFs' : 'PDFs generated: —') + '\n' +

    '📥 ' + (has(st.totalMedia) ? tgNum(st.totalMedia) + ' total media' : 'Media downloaded: —') + '\n';

}

function tgMessage(body, place, st) {

  if (body && Array.isArray(body.items)) {

    const items = body.items.slice(0, 15).map(tgItem);

    const lines = items.map((it, i) => (i + 1) + '. ' + (it.type === 'visit'

      ? '🟢 <code>' + tgEsc(it.file) + '</code>' + (it.folder ? ' (' + tgEsc(it.folder) + ')' : '')

      : '<code>' + tgEsc(it.file) + '</code>' + (it.folder ? ' (' + tgEsc(it.folder) + ')' : '')));

    const anyVisit = items.some((it) => it.type === 'visit');

    return TG_EMOJI.drive + ' <b>' + items.length + ' downloads</b>\n' + lines.join('\n') + '\n' +

      (anyVisit && place ? '📍 Approx. location: ' + tgEsc(place) + '\n' : '') +

      tgStatsLines(st) + '🕒 ' + tgTime();

  }

  const it = tgItem(body);

  if (it.type === 'bug') {

    return '🚨 <b>NEW APML BUG REPORT</b>\\n' +

      '👤 <b>Reported by:</b> ' + tgEsc(it.file) + '\\n' +

      '📝 <b>Issue:</b> ' + tgEsc(it.message || '(No description supplied)') + '\\n' +

      (it.image ? '🖼️ Screenshot attached\\n' : '') +

      '🕒 ' + tgTime();

  }


  if (it.type === 'visit') {

    return TG_EMOJI.visit + ' <b>' + tgEsc(it.title) + '</b>\n' +

      '📄 New visit: <code>' + tgEsc(it.file) + '</code>\n' +

      (it.folder ? '💻 ' + tgEsc(it.folder) + '\n' : '') +

      (place ? '📍 Approx. location: ' + tgEsc(place) + '\n' : '') +

      tgStatsLines(st) + '🕒 ' + tgTime();

  }

  return TG_EMOJI[it.type] + ' <b>' + tgEsc(it.title) + '</b>\n' +

    '📄 <code>' + tgEsc(it.file) + '</code>\n' +

    (it.folder ? '📁 ' + tgEsc(it.folder) + '\n' : '') +

    tgStatsLines(st) + '🕒 ' + tgTime();

}

const ADMIN_NOTIFICATIONS_KEY = 'admin_notifications';

function notificationPriority(type) {

  if (type === 'bug' || type === 'error') return 'high';

  if (type === 'visit') return 'low';

  return 'normal';

}

async function storeAdminNotification(env, input) {

  if (!env.ANNOUNCE_KV) return null;

  try {

    const items = JSON.parse((await env.ANNOUNCE_KV.get(ADMIN_NOTIFICATIONS_KEY)) || '[]');

    const item = {

      id: (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)),

      title: tgClean(input.title || 'Portal notification', 100),

      message: tgClean(input.message || '', 500),

      category: tgClean(input.category || 'system', 30),

      priority: ['low', 'normal', 'high', 'critical'].includes(input.priority) ? input.priority : 'normal',

      createdAt: Date.now(), readBy: [], hiddenFor: []

    };

    items.unshift(item);

    await env.ANNOUNCE_KV.put(ADMIN_NOTIFICATIONS_KEY, JSON.stringify(items.slice(0, 150)));

    return item;

  } catch (error) {

    console.error('Could not store admin notification:', error);

    return null;

  }

}

async function handleAdminNotifications(request, env) {

  const authCheck = await requireFirebaseAdmin(request);

  if (authCheck.response) return authCheck.response;

  const admin = authCheck.email;

  if (!env.ANNOUNCE_KV) return json({ ok: false, error: 'Notification storage is not configured' }, 503);

  if (request.method === 'GET') {

    const items = JSON.parse((await env.ANNOUNCE_KV.get(ADMIN_NOTIFICATIONS_KEY)) || '[]');

    const visible = items.filter(item => !(item.hiddenFor || []).includes(admin));

    return json({ ok: true, items: visible.slice(0, 100), unread: visible.filter(item => !(item.readBy || []).includes(admin)).length });

  }

  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

  let body;

  try { body = await request.json(); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }

  const items = JSON.parse((await env.ANNOUNCE_KV.get(ADMIN_NOTIFICATIONS_KEY)) || '[]');

  const action = String(body.action || '');

  if (action === 'mark-read' || action === 'mark-all-read') {

    for (const item of items) {

      if (action === 'mark-all-read' || item.id === String(body.id || '')) {

        item.readBy = Array.isArray(item.readBy) ? item.readBy : [];

        if (!item.readBy.includes(admin)) item.readBy.push(admin);

      }

    }

  } else if (action === 'clear') {

    for (const item of items) {

      item.hiddenFor = Array.isArray(item.hiddenFor) ? item.hiddenFor : [];

      if (!item.hiddenFor.includes(admin)) item.hiddenFor.push(admin);

    }

  } else {

    return json({ ok: false, error: 'Unknown action' }, 400);

  }

  await env.ANNOUNCE_KV.put(ADMIN_NOTIFICATIONS_KEY, JSON.stringify(items.slice(0, 150)));

  return json({ ok: true });

}

async function sendPriorityErrorAlert(env, command, error) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID || !env.ANNOUNCE_KV) return;
  const message=String(error&&error.message||error||'Unknown error').slice(0,350);
  const key='error_alert_cooldown:'+String(command||'system').replace(/[^a-z0-9_\\-]/gi,'_').slice(0,40);
  const last=Number(await env.ANNOUNCE_KV.get(key)||0);
  if(Date.now()-last<5*60*1000)return;
  await env.ANNOUNCE_KV.put(key,String(Date.now()),{expirationTtl:600});
  await tgSendMessage(env,env.TELEGRAM_CHAT_ID,{
    text:'🚨 <b>HIGH PRIORITY — APML error</b>\n'+tgEsc(command||'system')+': '+tgEsc(message),
    parse_mode:'HTML',disable_web_page_preview:true
  });
}

async function handleNotify(request, env) {

  if (!await getFirebasePortalEmail(request)) return json({ ok: false, error: 'Verified portal sign-in required' }, 401);
  if (!tgOriginAllowed(request)) return json({ ok: false, error: 'Origin not allowed' }, 403);

  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {

    return json({ ok: false, error: 'Telegram is not set up on the Worker yet' }, 500);

  }

  let body;

  try {

    const text = await request.text();

    if (text.length > 6000) return json({ ok: false, error: 'Too large' }, 413);

    body = JSON.parse(text);

  } catch (e) { return json({ ok: false, error: 'Bad request' }, 400); }

  // Filter automated clients at the Worker boundary. Browser-side checks are only a
  // convenience; this server-side check protects Telegram even if a crawler calls /notify directly.
  const requestUa = request.headers.get('User-Agent') || '';
  const incomingItems = Array.isArray(body && body.items) ? body.items : [body];
  // Do not deduplicate visit alerts by IP: many legitimate visitors can share
  // one public address (office, home Wi-Fi, carrier NAT). Browser-side/session
  // qualification and the Worker-wide Telegram pacing/rate guard remain active.
  let filteredItems = incomingItems.filter((item) =>
    !(item && item.type === 'visit' && isAutomatedUserAgent(requestUa))
  );
  if (filteredItems.some(item => item && item.type === 'visit')) {
    let keptVisit = false;
    filteredItems = filteredItems.filter(item => {
      if (!item || item.type !== 'visit') return true;
      if (keptVisit) return false;
      keptVisit = true;
      return true;
    });
  }
  if (!filteredItems.length) return json({ ok: true, ignored: 'automated-or-duplicate-visitor' });
  const bugItem = filteredItems.find(item => item && item.type === 'bug');
  const notificationBody = bugItem || (Array.isArray(body && body.items)
    ? { ...body, items: filteredItems }
    : filteredItems[0]);

  // Shared KV pacing and rate checks run immediately before each Telegram send.

  const hasDownload = filteredItems.some((x) => x && x.type !== 'visit');

  if (hasDownload && CONFIG.COUNTER_SETTLE_MS > 0) await new Promise((r) => setTimeout(r, CONFIG.COUNTER_SETTLE_MS));

  const stats = await liveStatsWithDaily();

  const notifiedItems = filteredItems.slice(0, 15);

  for (const raw of notifiedItems) {

    if (!raw || !raw.type) continue;

    const priority = notificationPriority(raw.type);

    await storeAdminNotification(env, {

      title: raw.title || (raw.type === 'visit' ? 'New portal visit' : 'Portal activity'),

      message: [raw.file, raw.folder].filter(Boolean).join(' · ') || 'Portal event received',

      category: raw.type === 'bug' || raw.type === 'error' ? 'error' : raw.type,

      priority

    });

  }

  const priorityPrefix = notifiedItems.some(x => x && ['bug', 'error'].includes(x.type)) ? '🚨 <b>HIGH PRIORITY</b>\n' : '';

  const caption=priorityPrefix+tgMessage(bugItem||notificationBody,tgPlace(request),stats);
  const sent=bugItem&&bugItem.image
    ? await tgSendPhoto(env,env.TELEGRAM_CHAT_ID,bugItem.image.replace('/upload/','/upload/f_jpg,q_auto:good/'),caption.slice(0,1000))
    : await tgSendMessage(env,env.TELEGRAM_CHAT_ID,{text:caption,parse_mode:'HTML',disable_web_page_preview:true});
  if(sent.ok){
    return json({ok:true});
  }
  const wait=sent.data&&sent.data.parameters&&sent.data.parameters.retry_after;
  return json({ok:false,error:String(sent.data&&sent.data.description||'Telegram error').slice(0,200),retry_after:wait},sent.status===429?429:sent.status===503?503:502);

}

async function tgReply(env, chatId, replyTo, text) {

  if (!env.TELEGRAM_BOT_TOKEN) return;

  const value = String(text || '');

  const chunks = [];

  for (let i = 0; i < value.length; i += 3900) chunks.push(value.slice(i, i + 3900));

  for (let i = 0; i < chunks.length; i++) {
    if (i > 0) await new Promise(resolve => setTimeout(resolve, CONFIG.TELEGRAM_MIN_GAP_MS));
    const sent = await tgSendMessage(env,chatId,{
      text:chunks[i],
      ...(i===0&&replyTo?{reply_to_message_id:replyTo,allow_sending_without_reply:true}:{})
    });
    if (!sent.ok) return;
  }

}

function parseTgCommand(text) {

  const t = String(text || '').trim();

  if (/^(\/)?(cancel|stop)$/i.test(t)) return { cmd: 'cancel', rest: '' };

  const m = t.match(/^\/([A-Za-z]+)(?:@\w+)?(?:\s+([\s\S]*))?$/);

  if (!m) return null;

  const cmd = m[1].toLowerCase();

  return { cmd: cmd === 'say' ? 'announce' : cmd, rest: (m[2] || '').trim() };

}

function parseDuration(rest) {

  const m = rest.match(/^(\d{1,3})\s?(m|min|mins|h|hr|hrs|hour|hours)\b\s+([\s\S]*)$/i);

  if (!m) return { hours: CONFIG.ANNOUNCE_DEFAULT_HOURS, text: rest };

  const n = Number(m[1]);

  const hours = /^m/i.test(m[2]) ? n / 60 : n;

  return { hours: Math.min(CONFIG.ANNOUNCE_MAX_HOURS, Math.max(5 / 60, hours)), text: m[3] };

}

function leftText(ms) {

  const mins = Math.max(1, Math.round(ms / 60000));

  return mins >= 120 ? Math.round(mins / 60) + ' hours' : mins >= 60 ? '1 hour ' + (mins - 60) + ' min' : mins + ' min';

}

// -----------------------------------------------------------------------------

// APML COMPLETE ADMIN BOT — reporting, file inventory and maintenance

// -----------------------------------------------------------------------------

const ADMIN_HELP_TEXT =

  '🤖 APML Complete Admin Bot\n\n' +

  '📊 REPORTS\n' +

  '/report — daily breakdown + overall totals\n' +

  '/today — today in IST\n' +

  '/yesterday — yesterday in IST\n' +

  '/weekly — last 7 days\n' +

  '/monthly — last 30 days\n' +

  '/topdays — busiest recorded days\n' +

  '/growth — compare the latest 7 days with the previous 7\n' +

  '/downloads — PDF and media totals\n' +

  '/export — download analytics CSV in Telegram\n\n' +

  '🟢 MONITORING\n' +

  '/live — live counters\n' +

  '/health — dependency configuration checks\n' +

  '/uptime — Worker response status\n' +

  '/activity — recent tracked portal events\n' +

  '/errors — recent admin-bot errors\n' +

  '/inbox — recent admin notifications\n' +

  '/status — portal and announcement status\n\n' +

  '📁 FILES\n' +

  '/files — cloud drive file inventory\n' +

  '/recent — latest uploaded files\n' +

  '/quotations — quotation folder count\n' +

  '/storage — recorded file sizes\n' +

  '/search keyword — search Drive and gallery records\n' +

  '/cleanup — request quotation cleanup\n' +

  '/cleanup confirm — confirm cleanup within 2 minutes\n\n' +

  '🛠 ADMIN\n' +

  '/announce [duration] message — publish announcement\n' +

  '/cancel — cancel announcement\n' +

  '/maintenance on [message] — enable maintenance screen\n' +

  '/maintenance off — disable maintenance screen\n' +

  '/alerts on|off — hourly summary alerts\n' +

  '/help — show this menu';

function addDaysToKey(key, offset) {

  const d = new Date(key + 'T12:00:00Z');

  d.setUTCDate(d.getUTCDate() + offset);

  return d.toISOString().slice(0, 10);

}

function dailyFields(value) {

  const v = value && typeof value === 'object' ? value : {};

  return {

    visitors: Math.max(0, Number(v.visitors) || 0),

    pdf: Math.max(0, Number(v.pdf) || 0),

    media: Math.max(0, Number(v.media) || 0),

    peak: Math.max(0, Number(v.peak_online) || 0),

  };

}

async function readAllDailyLogs() {

  const result = await fbRead('analytics/daily_logs');

  if (!result.ok) throw new Error('Could not read Firebase analytics/daily_logs. Check Firebase REST read permissions.');

  return result.value && typeof result.value === 'object' ? result.value : {};

}

function sumDailyRows(rows) {

  return rows.reduce((acc, row) => {

    acc.visitors += row.visitors;

    acc.pdf += row.pdf;

    acc.media += row.media;

    acc.peak = Math.max(acc.peak, row.peak);

    return acc;

  }, { visitors: 0, pdf: 0, media: 0, peak: 0 });

}

async function buildSingleDayReport(key) {

  const result = await fbRead('analytics/daily_logs/' + key);

  if (!result.ok) throw new Error('Firebase daily analytics could not be read.');

  const d = dailyFields(result.value);

  return '📅 APML daily report — ' + key + ' (IST)\n\n' +

    '👁️ Daily visitors: ' + tgNum(d.visitors) + '\n' +

    '🧾 PDFs generated: ' + tgNum(d.pdf) + '\n' +

    '📥 Media downloads: ' + tgNum(d.media) + '\n' +

    '⚡ Peak online: ' + tgNum(d.peak) + '\n' +

    '📊 Total actions: ' + tgNum(d.pdf + d.media);

}

async function buildOverallReport() {

  const [logs, pdfTotal, mediaTotal, stats] = await Promise.all([

    readAllDailyLogs(), fbRead(CONFIG.PDF_TOTAL_PATH), fbRead(CONFIG.MEDIA_TOTAL_PATH), liveStatsWithDaily()

  ]);

  const keys = Object.keys(logs).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();

  const allRows = keys.map(key => ({ key, ...dailyFields(logs[key]) }));

  const totals = sumDailyRows(allRows);

  const recent = allRows.slice(-7);

  const lines = recent.map(r => r.key.slice(5) + ': 👁 ' + tgNum(r.visitors) + ' | 🧾 ' + tgNum(r.pdf) + ' | 📥 ' + tgNum(r.media));

  return '📊 APML COMPLETE REPORT\n' +

    'Date: ' + getTodayIST() + ' (IST)\n\n' +

    'TODAY\n' +

    '👁 Visitors: ' + tgNum(stats.todayVisitors) + '\n' +

    '🧾 PDFs: ' + tgNum(stats.todayPdfs) + '\n' +

    '📥 Media: ' + tgNum(stats.todayMedia) + '\n\n' +

    'OVERALL RECORDED DAILY TOTALS\n' +

    '👁 Sum of daily visitors: ' + tgNum(totals.visitors) + '\n' +

    '🧾 Daily PDF count sum: ' + tgNum(totals.pdf) + '\n' +

    '📥 Daily media count sum: ' + tgNum(totals.media) + '\n' +

    '⚡ Highest recorded daily peak: ' + tgNum(totals.peak) + '\n\n' +

    'LIFETIME COUNTERS\n' +

    '🧾 PDFs: ' + (asCount(pdfTotal) == null ? 'unavailable' : tgNum(asCount(pdfTotal))) + '\n' +

    '📥 Media: ' + (asCount(mediaTotal) == null ? 'unavailable' : tgNum(asCount(mediaTotal))) + '\n' +

    '🟢 Online now: ' + (stats.online == null ? 'unavailable' : tgNum(stats.online)) + '\n\n' +

    'LAST 7 RECORDED DAYS\n' + (lines.length ? lines.join('\n') : 'No daily records yet.') +

    '\n\nNote: visitor total is the sum of daily visitor counts, not deduplicated lifetime people.';

}

async function buildPeriodReport(days, label) {

  const logs = await readAllDailyLogs();

  const today = getTodayIST();

  const start = addDaysToKey(today, -(days - 1));

  const rows = Object.keys(logs).filter(k => k >= start && k <= today && /^\d{4}-\d{2}-\d{2}$/.test(k))

    .sort().map(key => ({ key, ...dailyFields(logs[key]) }));

  const sum = sumDailyRows(rows);

  return '📈 APML ' + label + ' report\n' + start + ' to ' + today + ' (IST)\n\n' +

    '👁 Visitors (daily sum): ' + tgNum(sum.visitors) + '\n' +

    '🧾 PDFs: ' + tgNum(sum.pdf) + '\n' +

    '📥 Media: ' + tgNum(sum.media) + '\n' +

    '⚡ Highest peak online: ' + tgNum(sum.peak) + '\n' +

    '📊 Total downloads: ' + tgNum(sum.pdf + sum.media) + '\n\n' +

    (rows.length ? rows.map(r => r.key + ' · V ' + tgNum(r.visitors) + ' · PDF ' + tgNum(r.pdf) + ' · Media ' + tgNum(r.media)).join('\n') : 'No records in this period.');

}

async function buildTopDaysReport() {

  const logs = await readAllDailyLogs();

  const rows = Object.keys(logs).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k))

    .map(key => ({ key, ...dailyFields(logs[key]) }))

    .sort((a, b) => (b.pdf + b.media + b.visitors) - (a.pdf + a.media + a.visitors))

    .slice(0, 7);

  return '🏆 APML busiest recorded days\n' +

    (rows.length ? rows.map((r, i) => (i + 1) + '. ' + r.key + ' — ' + tgNum(r.visitors + r.pdf + r.media) +

      ' combined actions (V ' + tgNum(r.visitors) + ', PDF ' + tgNum(r.pdf) + ', media ' + tgNum(r.media) + ')').join('\n') : 'No daily records yet.');

}

async function buildGrowthReport() {

  const logs = await readAllDailyLogs();

  const today = getTodayIST();

  const currentStart = addDaysToKey(today, -6);

  const previousStart = addDaysToKey(today, -13);

  const rows = Object.keys(logs).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).map(key => ({ key, ...dailyFields(logs[key]) }));

  const current = sumDailyRows(rows.filter(r => r.key >= currentStart && r.key <= today));

  const previous = sumDailyRows(rows.filter(r => r.key >= previousStart && r.key < currentStart));

  const metric = (name, a, b) => {

    const delta = a - b;

    const pct = b ? (delta / b * 100) : (a ? 100 : 0);

    return name + ': ' + tgNum(a) + ' vs ' + tgNum(b) + ' (' + (delta >= 0 ? '+' : '') + tgNum(delta) + ', ' + (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%)';

  };

  return '📈 APML week-on-week comparison\n\n' +

    'Current: ' + currentStart + ' to ' + today + '\n' +

    'Previous: ' + previousStart + ' to ' + addDaysToKey(currentStart, -1) + '\n\n' +

    metric('Visitors (daily sum)', current.visitors, previous.visitors) + '\n' +

    metric('PDFs', current.pdf, previous.pdf) + '\n' +

    metric('Media', current.media, previous.media);

}

function csvCell(value) {

  const text = String(value == null ? '' : value);

  return '"' + text.replace(/"/g, '""') + '"';

}

async function sendAnalyticsCsv(env, chatId) {

  const logs = await readAllDailyLogs();

  const keys = Object.keys(logs).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(-730);

  const lines = [['date_ist', 'visitors', 'pdf', 'media', 'peak_online'].map(csvCell).join(',')];

  for (const key of keys) {

    const d = dailyFields(logs[key]);

    lines.push([key, d.visitors, d.pdf, d.media, d.peak].map(csvCell).join(','));

  }

  const csv = '\uFEFF' + lines.join('\r\n');

  const name = 'APML_Analytics\_' + getTodayIST() + '.csv';

  const form = new FormData();

  form.append('chat_id', String(chatId));

  form.append('document', new Blob([csv], { type: 'text/csv;charset=utf-8' }), name);

  // File uploads use the same shared KV safety limits as sendMessage.
  const kv = env.ANNOUNCE_KV;
  if (!kv) throw new Error('Telegram safety storage is not configured; CSV was not sent.');
  const now = Date.now();
  const pausedUntil = Number(await kv.get('telegram_global_pause_until') || 0);
  if (pausedUntil > now) throw new Error('Telegram is temporarily paused after a rate-limit response.');
  const lastSent = Number(await kv.get('telegram_last_send_at') || 0);
  if (CONFIG.TELEGRAM_MIN_GAP_MS - (now - lastSent) > 0) throw new Error('Telegram pacing limit; try the export again shortly.');
  const minuteKey = 'telegram_send_minute:' + Math.floor(now / 60000);
  const count = Number(await kv.get(minuteKey) || 0);
  if (count >= CONFIG.TELEGRAM_MAX_PER_MINUTE) throw new Error('Telegram safety limit reached; try the export next minute.');
  await kv.put('telegram_last_send_at', String(now), { expirationTtl: 120 });
  await kv.put(minuteKey, String(count + 1), { expirationTtl: 120 });

  const response = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendDocument', { method: 'POST', body: form });
  const body = await response.json().catch(() => ({}));

  if (response.status === 429 || (body && body.error_code === 429)) {
    const retryAfter = Math.max(5, Math.min(3600, Number(body.parameters && body.parameters.retry_after) || 30));
    await kv.put('telegram_global_pause_until', String(Date.now() + retryAfter * 1000), { expirationTtl: retryAfter + 30 });
  }
  if (!response.ok || !body.ok) throw new Error(body.description || 'Telegram CSV upload failed.');

}

async function buildHealthReport(env) {

  const firebase = await fbRead('presence');

  const kv = !!env.ANNOUNCE_KV;

  const cloudinaryConfigured = !!(env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

  const telegramConfigured = !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID && env.TELEGRAM_WEBHOOK_SECRET);

  return '🩺 APML dependency health\n\n' +

    'Firebase RTDB read: ' + (firebase.ok ? 'OK' : 'FAILED') + '\n' +

    'Telegram secrets: ' + (telegramConfigured ? 'configured' : 'missing') + '\n' +

    'Cloudinary credentials: ' + (cloudinaryConfigured ? 'configured' : 'missing') + '\n' +

    'KV namespace: ' + (kv ? 'bound' : 'missing') + '\n\n' +

    'Note: "configured" checks environment bindings, not a full external service transaction.';

}

async function buildActivityReport(env) {

  const result = await fbRead('analytics/events');

  if (!result.ok) return 'Recent activity is unavailable. Check Firebase read permissions for analytics/events.';

  const events = result.value && typeof result.value === 'object' ? Object.entries(result.value) : [];

  const latest = events.map(([id, e]) => ({ id, ...(e || {}) }))

    .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0)).slice(0, 10);

  if (!latest.length) return 'No analytics/events records are currently available.';

  return '🕘 Recent tracked portal events\n' + latest.map((e, i) => {

    const date = e.timestamp ? new Date(Number(e.timestamp)).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : (e.dateKey || 'time unavailable');

    return (i + 1) + '. ' + tgClean(e.eventType || e.type || 'event', 30) +

      ' · ' + tgClean(e.page || e.fileName || '', 70) + '\n   ' + date;

  }).join('\n');

}

async function logAdminActivity(env, type, detail, userId) {

  if (!env.ANNOUNCE_KV) return;

  try {

    const items = JSON.parse((await env.ANNOUNCE_KV.get('admin_activity')) || '[]');

    items.unshift({ at: Date.now(), type: tgClean(type, 40), detail: tgClean(detail, 180), userId: String(userId || '') });

    await env.ANNOUNCE_KV.put('admin_activity', JSON.stringify(items.slice(0, 50)));

  } catch {}

}

async function logAdminError(env, command, error) {

  if (!env.ANNOUNCE_KV) return;

  try {

    const items = JSON.parse((await env.ANNOUNCE_KV.get('admin_errors')) || '[]');

    items.unshift({ at: Date.now(), command: tgClean(command, 40), error: tgClean(error && error.message || error, 240) });

    await env.ANNOUNCE_KV.put('admin_errors', JSON.stringify(items.slice(0, 30)));

    const message = tgClean(error && error.message || error, 240);

    await storeAdminNotification(env, { title: 'Admin bot error: ' + tgClean(command, 45), message, category: 'error', priority: 'high' });

    await sendPriorityErrorAlert(env, command, message);

  } catch {}

}

async function buildErrorReport(env) {

  if (!env.ANNOUNCE_KV) return 'KV is not configured; admin-bot error history is unavailable.';

  const items = JSON.parse((await env.ANNOUNCE_KV.get('admin_errors')) || '[]');

  return '🧯 Recent APML bot errors\n' + (items.length

    ? items.slice(0, 10).map((e, i) => (i + 1) + '. ' + new Date(e.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + '\n   /' + e.command + ' — ' + e.error).join('\n')

    : 'No errors have been recorded by the admin bot.');

}

async function getMaintenanceStatus(env) {

  if (!env.ANNOUNCE_KV) return { active: false, message: '', configured: false };

  try {

    const value = JSON.parse((await env.ANNOUNCE_KV.get('maintenance')) || 'null');

    return value && value.active ? { ...value, configured: true } : { active: false, message: '', configured: true };

  } catch {

    return { active: false, message: '', configured: true };

  }

}

async function buildFilesReport(mode) {

  const [filesResult, foldersResult] = await Promise.all([fbRead('catbox_gdrive_files'), fbRead('catbox_gdrive_folders')]);

  if (!filesResult.ok || !foldersResult.ok) throw new Error('Firebase file inventory could not be read.');

  const files = filesResult.value && typeof filesResult.value === 'object' ? Object.entries(filesResult.value).map(([key, value]) => ({ key, ...(value || {}) })) : [];

  const folders = foldersResult.value && typeof foldersResult.value === 'object' ? Object.entries(foldersResult.value).map(([key, value]) => ({ key, ...(value || {}) })) : [];

  const quotationFolder = folders.find(f => f.key === 'quotation_folder' || ((f.parentId || 'root') === 'root' && /^(quotation|quotations)$/i.test(String(f.name || '').trim())));

  const quotations = quotationFolder ? files.filter(f => f.parentId === quotationFolder.key) : [];

  const bytes = files.reduce((sum, f) => sum + Math.max(0, Number(f.size) || 0), 0);

  if (mode === 'quotations') return '📄 Quotation inventory\nFolder: ' + (quotationFolder ? quotationFolder.name : 'not found') + '\nRecords: ' + tgNum(quotations.length) + '\nConfigured cap: ' + CONFIG.QUOTATION_CAP;

  if (mode === 'storage') return '💾 Recorded Cloud Drive storage\nFiles: ' + tgNum(files.length) + '\nKnown file sizes: ' + tgNum(bytes) + ' bytes (' + (bytes / 1048576).toFixed(2) + ' MiB)\nNote: this is the sum of Firebase file metadata sizes, not a Cloudinary account quota report.';

  const latest = files.slice().sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));

  if (mode === 'recent') return '🕘 Latest uploaded files\n' + (latest.length ? latest.slice(0, 10).map((f, i) => (i + 1) + '. ' + tgClean(f.name || 'Unnamed file', 100) + '\n   ' + (f.timestamp ? new Date(Number(f.timestamp)).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Date unavailable')).join('\n') : 'No files found.');

  return '📁 APML Cloud Drive inventory\nFiles: ' + tgNum(files.length) + '\nFolders: ' + tgNum(folders.length) + '\nQuotation files: ' + tgNum(quotations.length) + '\nRecorded file size: ' + (bytes / 1048576).toFixed(2) + ' MiB';

}

async function searchPortalFiles(query) {

  const q = query.toLowerCase();

  const [driveResult, galleryResult] = await Promise.all([fbRead('catbox_gdrive_files'), fbRead('apml_ranked_gallery')]);

  const matches = [];

  if (driveResult.ok && driveResult.value && typeof driveResult.value === 'object') {

    for (const [key, f] of Object.entries(driveResult.value)) {

      if (f && String(f.name || '').toLowerCase().includes(q)) matches.push({ source: 'Drive', name: f.name || 'Unnamed', url: f.fileId || '', timestamp: f.timestamp || 0 });

    }

  }

  if (galleryResult.ok && galleryResult.value && typeof galleryResult.value === 'object') {

    for (const [key, f] of Object.entries(galleryResult.value)) {

      const name = String(f && (f.name || f.title || f.fileName) || '');

      if (f && name.toLowerCase().includes(q)) matches.push({ source: 'Gallery', name, url: f.url || f.fileUrl || '', timestamp: f.timestamp || 0 });

    }

  }

  return matches.length

    ? '🔎 Search results for "' + tgClean(query, 80) + '"\n' + matches.slice(0, 12).map((m, i) =>

      (i + 1) + '. [' + m.source + '] ' + tgClean(m.name, 120) + (m.url ? '\n   ' + tgClean(m.url, 220) : '')).join('\n')

    : 'No matching Drive or Gallery records found.';

}

async function handleTelegramWebhook(request, env, ctx) {

  const ok = () => new Response('ok', { status: 200 });

  if (!env.TELEGRAM_WEBHOOK_SECRET ||

      request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.TELEGRAM_WEBHOOK_SECRET) {

    return new Response('forbidden', { status: 403 });

  }

  let update;

  try { update = await request.json(); } catch { return ok(); }

  const msg=update&&update.message;
  if(!msg||typeof msg.text!=='string'||!msg.chat)return ok();
  // Ignore webhook redeliveries so retries cannot repeat a command.
  if(env.ANNOUNCE_KV&&update.update_id!=null){
    const updateKey='telegram_update_seen:'+String(update.update_id);
    try{
      if(await env.ANNOUNCE_KV.get(updateKey))return ok();
      await env.ANNOUNCE_KV.put(updateKey,'1',{expirationTtl:86400});
    }catch(error){console.error('Telegram update dedupe storage unavailable:',error);return ok();}
  }

  if (String(msg.chat.id) !== String(env.TELEGRAM_CHAT_ID || '')) return ok();

  const command = parseTgCommand(msg.text);

  if (!command) return ok();

  // The ForYou Letter bot owns the shared group's /start menu.

  // Keep APML /start available in private chats, but never answer /start in the group.

  if (command.cmd === 'start' && msg.chat.type !== 'private') return ok();

  const allowed = String(env.TELEGRAM_ADMIN_IDS || '').split(',').map(x => x.trim()).filter(Boolean);

  const senderId = String(msg.from && msg.from.id || '');

  const reply = text => tgReply(env, msg.chat.id, msg.message_id, text);

  // Admin commands are deliberately disabled until an explicit Telegram user-ID allowlist is configured.

  // Do not reply to unknown users or when the admin allowlist is unset.
  if(!allowed.length||!allowed.includes(senderId))return ok();
  // Suppress rapid repeated admin commands instead of replying to every tap.
  if(env.ANNOUNCE_KV){
    const commandKey='telegram_command_cooldown:'+senderId;
    let storageOperation='read';
    try{
      const last=Number(await env.ANNOUNCE_KV.get(commandKey)||0);
      if(Date.now()-last<CONFIG.TELEGRAM_COMMAND_COOLDOWN_MS)return ok();
      storageOperation='write';
      await env.ANNOUNCE_KV.put(commandKey,String(Date.now()),{expirationTtl:60});
    }catch(error){
      console.error('Telegram command cooldown storage unavailable:',storageOperation,String(error&&error.name||'Error'),String(error&&error.message||error));
      return ok();
    }
  }

  try {

    await logAdminActivity(env, 'command', command.cmd + (command.rest ? ' ' + command.rest.slice(0, 80) : ''), senderId);

    if (command.cmd === 'help' || command.cmd === 'start') {

      await reply(ADMIN_HELP_TEXT);

      return ok();

    }

    if (command.cmd === 'announce' || command.cmd === 'say') {

      if (!env.ANNOUNCE_KV) {

        await reply('⚠️ Announcement storage is not configured. Bind the existing KV namespace as ANNOUNCE_KV.');

        return ok();

      }

      const parsed = parseDuration(command.rest);

      const text = tgClean(parsed.text, 1000);

      if (!text) {

        await reply('Usage:\n/announce Office closed tomorrow\n/announce 3h Portal maintenance at 6 PM');

        return ok();

      }

      if (text.length > CONFIG.ANNOUNCE_MAX_CHARS) {

        await reply('Message is too long. Maximum: ' + CONFIG.ANNOUNCE_MAX_CHARS + ' characters.');

        return ok();

      }

      const now = Date.now();

      const record = { id: now.toString(36), text, createdAt: now, expiresAt: now + Math.round(parsed.hours * 3600000) };

      await env.ANNOUNCE_KV.put('current', JSON.stringify(record), { expirationTtl: Math.max(60, Math.round(parsed.hours * 3600)) });

      await reply('📢 Announcement published for ' + leftText(record.expiresAt - now) + ':\n' + text);

      return ok();

    }

    if (command.cmd === 'cancel') {

      if (!env.ANNOUNCE_KV) { await reply('Announcement KV is not configured.'); return ok(); }

      const had = await env.ANNOUNCE_KV.get('current');

      await env.ANNOUNCE_KV.delete('current');

      await reply(had ? '✅ Live announcement cancelled.' : 'There is no live announcement.');

      return ok();

    }

    if (command.cmd === 'status') {

      const stats = await liveStatsWithDaily();

      const announcement = env.ANNOUNCE_KV ? JSON.parse((await env.ANNOUNCE_KV.get('current')) || 'null') : null;

      const maintenance = await getMaintenanceStatus(env);

      await reply(

        '🛠 APML Portal status\n' +

        'Online now: ' + (stats.online == null ? 'unavailable' : stats.online) + '\n' +

        'Announcement: ' + (announcement && announcement.expiresAt > Date.now() ? 'LIVE' : 'off') + '\n' +

        'Maintenance: ' + (maintenance.active ? 'ON' : 'off') + '\n' +

        'Daily PDF: ' + tgNum(stats.todayPdfs) + '\n' +

        'Daily media: ' + tgNum(stats.todayMedia)

      );

      return ok();

    }

    if (command.cmd === 'report') {

      await reply(await buildOverallReport());

      return ok();

    }

    if (command.cmd === 'today' || command.cmd === 'yesterday') {

      const key = command.cmd === 'today' ? getTodayIST() : addDaysToKey(getTodayIST(), -1);

      await reply(await buildSingleDayReport(key));

      return ok();

    }

    if (command.cmd === 'weekly' || command.cmd === 'monthly') {

      const days = command.cmd === 'weekly' ? 7 : 30;

      await reply(await buildPeriodReport(days, command.cmd === 'weekly' ? 'Last 7 days' : 'Last 30 days'));

      return ok();

    }

    if (command.cmd === 'topdays') {

      await reply(await buildTopDaysReport());

      return ok();

    }

    if (command.cmd === 'growth' || command.cmd === 'compare') {

      await reply(await buildGrowthReport());

      return ok();

    }

    if (command.cmd === 'downloads') {

      const st = await liveStatsWithDaily();

      await reply(

        '📥 Download totals\n' +

        'PDFs (lifetime): ' + (st.totalPdfs == null ? 'unavailable' : tgNum(st.totalPdfs)) + '\n' +

        'Media (lifetime): ' + (st.totalMedia == null ? 'unavailable' : tgNum(st.totalMedia)) + '\n' +

        'PDFs today: ' + tgNum(st.todayPdfs) + '\n' +

        'Media today: ' + tgNum(st.todayMedia)

      );

      return ok();

    }

    if (command.cmd === 'live') {

      const st = await liveStatsWithDaily();

      await reply(

        '🟢 APML live dashboard\n' +

        'Online now: ' + (st.online == null ? 'unavailable' : tgNum(st.online)) + '\n' +

        'Today visitors: ' + tgNum(st.todayVisitors) + '\n' +

        'Today PDFs: ' + tgNum(st.todayPdfs) + '\n' +

        'Today media: ' + tgNum(st.todayMedia) + '\n' +

        'Lifetime PDFs: ' + (st.totalPdfs == null ? 'unavailable' : tgNum(st.totalPdfs)) + '\n' +

        'Lifetime media: ' + (st.totalMedia == null ? 'unavailable' : tgNum(st.totalMedia)) + '\n' +

        tgTime()

      );

      return ok();

    }

    if (command.cmd === 'health') {

      await reply(await buildHealthReport(env));

      return ok();

    }

    if (command.cmd === 'uptime') {

      await reply('✅ Cloudflare Worker is responding.\nCloudflare does not expose a reliable per-deployment uptime counter to this Worker. Use /health for dependency checks.');

      return ok();

    }

    if (command.cmd === 'activity') {

      await reply(await buildActivityReport(env));

      return ok();

    }

    if (command.cmd === 'errors') {

      await reply(await buildErrorReport(env));

      return ok();

    }

    if (command.cmd === 'inbox' || command.cmd === 'notifications') {

      if (!env.ANNOUNCE_KV) { await reply('Notification KV is not configured.'); return ok(); }

      const items = JSON.parse((await env.ANNOUNCE_KV.get(ADMIN_NOTIFICATIONS_KEY)) || '[]').slice(0, 12);

      await reply('🔔 APML notification inbox\n\n' + (items.length ? items.map((item, i) => {

        const level = String(item.priority || 'normal').toUpperCase();

        const when = new Date(item.createdAt || Date.now()).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

        return (i + 1) + '. [' + level + '] ' + tgClean(item.title, 90) + '\n   ' + tgClean(item.message, 180) + '\n   ' + when;

      }).join('\n\n') : 'No notifications recorded.'));

      return ok();

    }

    if (command.cmd === 'files' || command.cmd === 'recent' || command.cmd === 'quotations' || command.cmd === 'storage') {

      await reply(await buildFilesReport(command.cmd));

      return ok();

    }

    if (command.cmd === 'search') {

      if (!command.rest) { await reply('Usage: /search filename or keyword'); return ok(); }

      await reply(await searchPortalFiles(command.rest));

      return ok();

    }

    if (command.cmd === 'export') {

      await sendAnalyticsCsv(env, msg.chat.id);

      await new Promise(resolve => setTimeout(resolve, CONFIG.TELEGRAM_MIN_GAP_MS));

      await reply('📄 Analytics CSV export prepared.');

      return ok();

    }

    if (command.cmd === 'cleanup') {

      if (!env.ANNOUNCE_KV) { await reply('KV storage is required for cleanup confirmation.'); return ok(); }

      const now = Date.now();

      if (command.rest.toLowerCase() !== 'confirm') {

        await env.ANNOUNCE_KV.put('cleanup_pending', String(now), { expirationTtl: 120 });

        await reply('⚠️ This trims old quotation files beyond the configured cap. Reply /cleanup confirm within 2 minutes to proceed.');

        return ok();

      }

      const pendingAt = Number(await env.ANNOUNCE_KV.get('cleanup_pending') || 0);

      if (!pendingAt || now - pendingAt > 120000) {

        await reply('No active cleanup confirmation. Send /cleanup first.');

        return ok();

      }

      await env.ANNOUNCE_KV.delete('cleanup_pending');

      const result = await trimQuotations(env);

      await logAdminActivity(env, 'cleanup', JSON.stringify(result), senderId);

      await reply(result.error ? '❌ Cleanup failed: ' + result.error : '✅ Cleanup complete. Removed ' + (result.trimmed || 0) + ' old quotation record(s).');

      return ok();

    }

    if (command.cmd === 'maintenance') {

      if (!env.ANNOUNCE_KV) { await reply('⚠️ Bind the existing KV namespace as ANNOUNCE_KV to enable maintenance mode.'); return ok(); }

      const action = command.rest.trim().toLowerCase();

      if (action === 'on' || action.startsWith('on ')) {

        const message = tgClean(command.rest.slice(2), 240) || 'The APML Portal is temporarily unavailable while we carry out scheduled maintenance. Please try again shortly.';

        const record = { active: true, message, updatedAt: Date.now(), updatedBy: senderId };

        await env.ANNOUNCE_KV.put('maintenance', JSON.stringify(record));

        await logAdminActivity(env, 'maintenance_on', message, senderId);

        await reply('🛠 Maintenance mode is ON. The portal frontend will display the maintenance screen after its next status check.');

        return ok();

      }

      if (action === 'off') {

        await env.ANNOUNCE_KV.put('maintenance', JSON.stringify({ active: false, updatedAt: Date.now(), updatedBy: senderId }));

        await logAdminActivity(env, 'maintenance_off', '', senderId);

        await reply('✅ Maintenance mode is OFF.');

        return ok();

      }

      const state = await getMaintenanceStatus(env);

      await reply('Maintenance mode: ' + (state.active ? 'ON\n' + state.message : 'OFF') + '\nUse /maintenance on [message] or /maintenance off.');

      return ok();

    }

    await reply('Unknown command. Send /help to see the APML admin commands.');

    return ok();

  } catch (err) {

    await logAdminError(env, command.cmd, err);

    await reply('❌ ' + command.cmd + ' failed: ' + String(err && err.message || err).slice(0, 500));

    return ok();

  }

}

async function handleAnnouncementRead(env) {

  const headers = { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store, max-age=0' };

  try {

    const cur = env.ANNOUNCE_KV ? JSON.parse((await env.ANNOUNCE_KV.get('current')) || 'null') : null;

    if (!cur || !cur.text || cur.expiresAt <= Date.now()) return new Response(JSON.stringify({ active: false }), { headers });

    return new Response(JSON.stringify({ active: true, id: cur.id, text: cur.text, expiresAt: cur.expiresAt }), { headers });

  } catch (e) {

    return new Response(JSON.stringify({ active: false }), { headers });

  }

}

async function sendHourlyAnalyticsSummary(env) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  if (env.ANNOUNCE_KV && (await env.ANNOUNCE_KV.get('alerts_enabled')) === 'false') return;

  const now = new Date();
  const hourEnd = new Date(now);
  hourEnd.setUTCMinutes(0, 0, 0);
  const hourStart = new Date(hourEnd.getTime() - 60 * 60 * 1000);
  const hourLabel = date => date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true
  });
  const todayKey = getTodayIST();
  const [stats, legacyDailyResult, visitorResult, pdfDailyResult, mediaDailyResult, eventsResult] = await Promise.all([
    liveStatsWithDaily(),
    fbRead('analytics/daily_logs/' + todayKey),
    fbRead('visitor_intelligence/daily/' + todayKey),
    fbRead('analytics/pdf_generation/daily/' + todayKey),
    fbRead('analytics/media_downloads/daily/' + todayKey),
    fbRead('analytics/events')
  ]);

  // Use the same canonical analytics sources as the Portal Analytics page.
  // Visitor data is a per-visitor map; count only verified human visits.
  const todayVisitors = visitorResult.ok && visitorResult.value && typeof visitorResult.value === 'object'
    ? Object.values(visitorResult.value).reduce((sum, detail) =>
        sum + (detail && detail.trafficClass === 'likely_human' && detail.interactionVerified === true
          ? Math.max(0, Number(detail.visits) || 0) : 0), 0)
    : null;
  const todayPdfs = pdfDailyResult.ok ? Math.max(0, Number(pdfDailyResult.value) || 0) : null;
  const todayMedia = mediaDailyResult.ok ? Math.max(0, Number(mediaDailyResult.value) || 0) : null;
  const legacyToday = dailyFields(legacyDailyResult.ok ? legacyDailyResult.value : {});
  const todayPeak = legacyDailyResult.ok ? legacyToday.peak : null;
  const events = eventsResult.ok && eventsResult.value && typeof eventsResult.value === 'object'
    ? Object.values(eventsResult.value).filter(event => event && typeof event === 'object')
    : [];
  const recent = events.filter(event => {
    const timestamp = Number(event.timestamp || event.createdAt || 0);
    return timestamp >= hourStart.getTime() && timestamp < hourEnd.getTime();
  });
  const categories = {};
  for (const event of recent) {
    const raw = String(event.eventType || event.type || 'other').toLowerCase();
    const category = /pdf|quotation|generat/.test(raw) ? 'PDF / quotation' :
      /download/.test(raw) ? 'Download' :
      /upload/.test(raw) ? 'Upload' :
      /visit|page.?view|visitor/.test(raw) ? 'Visit / page view' :
      /delete|trash/.test(raw) ? 'Delete' :
      /edit|update|rename|move/.test(raw) ? 'Edit / update' : raw.slice(0, 32);
    categories[category] = (categories[category] || 0) + 1;
  }
  const hourlyLines = Object.entries(categories).sort((a,b) => b[1]-a[1])
    .slice(0, 8).map(([name,count]) => '  • ' + tgEsc(name) + ': ' + tgNum(count));
  const message = [
    '🕐 <b>APML HOURLY ACTIVITY REPORT</b>',
    '<b>Hour:</b> ' + hourLabel(hourStart) + ' – ' + hourLabel(hourEnd) + ' IST',
    '<b>Report generated:</b> ' + tgTime(),
    '',
    '⚡ <b>ACTIVITY IN THIS HOUR</b>',
    '  • Tracked events: ' + (eventsResult.ok ? tgNum(recent.length) : 'unavailable'),
    ...(eventsResult.ok ? (hourlyLines.length ? hourlyLines : ['  • No tracked events recorded in this hour']) : ['  • Event details unavailable (analytics/events read failed)']),
    '',
    '📅 <b>TODAY SO FAR (' + getTodayIST() + ')</b>',
    '  • 👁️ Visitors: ' + (todayVisitors == null ? 'unavailable' : tgNum(todayVisitors)),
    '  • 🧾 PDFs generated: ' + (todayPdfs == null ? 'unavailable' : tgNum(todayPdfs)),
    '  • 📥 Media downloads: ' + (todayMedia == null ? 'unavailable' : tgNum(todayMedia)),
    '  • ⚡ Peak online: ' + (todayPeak == null ? 'unavailable' : tgNum(todayPeak)),
    '',
    '🌐 <b>LIVE & LIFETIME TOTALS</b>',
    '  • 👥 Online now: ' + (stats.online == null ? 'unavailable' : tgNum(stats.online)),
    '  • 🧾 Lifetime PDFs: ' + (stats.totalPdfs == null ? 'unavailable' : tgNum(stats.totalPdfs)),
    '  • 📥 Lifetime media downloads: ' + (stats.totalMedia == null ? 'unavailable' : tgNum(stats.totalMedia)),
    '',
    '<i>Hourly event details depend on records being written to analytics/events. Daily and lifetime counters are shown separately.</i>'
  ].join('\n');

  const sent = await tgSendMessage(env, env.TELEGRAM_CHAT_ID, {
    text: message, parse_mode: 'HTML', disable_web_page_preview: true
  });
  if (!sent.ok) console.error('Hourly Telegram report was not sent:', sent.data?.description || sent.status);
}


async function handleVisitorCollect(request, env) {
  if (!await getFirebasePortalEmail(request)) return json({ ok: false, error: 'Verified portal sign-in required' }, 401)
  if (!env.ANNOUNCE_KV) return json({ ok: false, error: 'Visitor storage is not configured' }, 503);
  const ua = String(request.headers.get('User-Agent') || '').slice(0, 500);
  if (isAutomatedUserAgent(ua)) {
    return json({ ok: true, ignored: 'automated-or-unknown-client' });
  }
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }
  const sessionId = String(body.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const clientVisitorId = String(body.visitorId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const page = String(body.page || '/').split('?')[0].split('#')[0].slice(0, 120) || '/';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(sessionId)) return json({ ok: false, error: 'Invalid session identifier' }, 400);
  const now = Date.now();
  const startedAt = Math.min(now, Math.max(now - 86400000, Number(body.startedAt) || now));
  const seconds = Math.min(120, Math.max(0, Math.floor(Number(body.seconds) || 0)));
  let hashSecret = env.VISITOR_HASH_SECRET || await env.ANNOUNCE_KV.get('visitor_hash_secret');
  if (!hashSecret) {
    const random = crypto.getRandomValues(new Uint8Array(32));
    hashSecret = Array.from(random).map(x => x.toString(16).padStart(2, '0')).join('');
    await env.ANNOUNCE_KV.put('visitor_hash_secret', hashSecret);
  }
  // Use a browser-scoped identifier (or session fallback), never the public IP.
  // This keeps people on shared Wi-Fi distinct while storing only a keyed hash.
  const identity = /^[a-zA-Z0-9_-]{8,80}$/.test(clientVisitorId) ? clientVisitorId : sessionId;
  const hashBytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hashSecret + ':' + identity));
  const visitorId = Array.from(new Uint8Array(hashBytes)).map(x => x.toString(16).padStart(2, '0')).join('');

  // Count once per browser identity per 30 minutes, independent of network/IP.
  const visitDay = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const cooldownKey = 'visitor_cooldown:' + visitorId;
  const lastCountedAt = Number(await env.ANNOUNCE_KV.get(cooldownKey) || 0);
  let countedVisit = false;
  if (!lastCountedAt || now - lastCountedAt >= 30 * 60 * 1000) {
    const dailyKey = 'visitor_daily:' + visitDay;
    const dailyCount = Number(await env.ANNOUNCE_KV.get(dailyKey) || 0);
    await env.ANNOUNCE_KV.put(dailyKey, String(dailyCount + 1), { expirationTtl: 60 * 60 * 24 * 400 });
    await env.ANNOUNCE_KV.put(cooldownKey, String(now), { expirationTtl: 60 * 60 * 24 });
    countedVisit = true;
  }

  const rateKey = 'visitor_rate:' + sessionId + ':' + Math.floor(now / 60000);
  const priorRate = Number(await env.ANNOUNCE_KV.get(rateKey) || 0);
  if (priorRate >= 90) return json({ ok: false, error: 'Rate limit exceeded' }, 429);
  await env.ANNOUNCE_KV.put(rateKey, String(priorRate + 1), { expirationTtl: 120 });
  const device = /ipad|tablet/i.test(ua) ? 'Tablet' : /mobile|android|iphone/i.test(ua) ? 'Mobile' : 'Desktop';
  const browser = /edg\//i.test(ua) ? 'Edge' : /opr\//i.test(ua) ? 'Opera' : /firefox\//i.test(ua) ? 'Firefox' : /chrome\//i.test(ua) ? 'Chrome' : /safari\//i.test(ua) ? 'Safari' : 'Other';
  const os = /windows/i.test(ua) ? 'Windows' : /android/i.test(ua) ? 'Android' : /iphone|ipad|ios/i.test(ua) ? 'iOS' : /mac os/i.test(ua) ? 'macOS' : /linux/i.test(ua) ? 'Linux' : 'Other';
  const cf = request.cf || {};
  const city = String(cf.city || '').slice(0, 80);
  const region = String(cf.region || '').slice(0, 80);
  const country = String(cf.country || '').slice(0, 2);
  const storageKey = 'visitor_session:' + sessionId;
  try {
    const old = await env.ANNOUNCE_KV.get(storageKey, 'json') || {};
    // Versioned one-time marker also catches visitors whose browser session began before this alert was deployed.
    const shouldNotifyOnline = old.onlineAlertVersion !== 1;
    const pageMap = old.pages && typeof old.pages === 'object' ? old.pages : {};
    const previous = pageMap[page] || {};
    pageMap[page] = { path: page, views: Number(previous.views || 0) + (body.pageView === true ? 1 : 0), seconds: Number(previous.seconds || 0) + seconds, lastSeen: now };
    const journey = Array.isArray(old.journey) ? old.journey.slice(-19) : [];
    if (body.pageView === true && journey[journey.length - 1]?.path !== page) journey.push({ path: page, timestamp: now });
    const record = {
      visitorId, startedAt: Number(old.startedAt) || startedAt, lastSeen: now,
      onlineAlertVersion: Number(old.onlineAlertVersion) || 0,
      device, browser, os, city, region, country,
      pageViews: Object.values(pageMap).reduce((sum, p) => sum + (Number(p.views) || 0), 0),
      totalSeconds: Math.min(86400, Number(old.totalSeconds || 0) + seconds),
      firstPage: old.firstPage || page, lastPage: page, pages: pageMap, journey
    };
    await env.ANNOUNCE_KV.put(storageKey, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 90 });
    if (shouldNotifyOnline && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
      const place = tgPlace(request);
      const lines = [
        '🟢 <b>Someone is online on APML Portal</b>',
        '📄 Page: <code>' + tgEsc(page) + '</code>',
        '💻 ' + tgEsc(device + ' · ' + browser + ' · ' + os),
        place ? '📍 Approx. location: ' + tgEsc(place) : '',
        '🕒 ' + tgTime()
      ].filter(Boolean).join('\n');
      const alert = await tgSendMessage(env, env.TELEGRAM_CHAT_ID, {
        text: lines, parse_mode: 'HTML', disable_web_page_preview: true
      });
      if (alert.ok) {
        record.onlineAlertVersion = 1;
        await env.ANNOUNCE_KV.put(storageKey, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 90 });
      } else {
        console.warn('New-online Telegram alert was not sent:', alert.data?.description || alert.status);
      }
    }
    return json({ ok: true, countedVisit });
  } catch {
    return json({ ok: false, error: 'Visitor collection temporarily unavailable' }, 502);
  }
}

async function handlePublicAnalytics(request) {
  const authCheck = await requireFirebaseAdmin(request)
  if (authCheck.response) return authCheck.response
  const token = getFirebaseIdToken(request)
  const url = new URL(request.url);
  const today = getTodayIST();
  const requestedDays = Number(url.searchParams.get('days')) || 30;
  const days = [7, 30, 90, 365].includes(requestedDays) ? requestedDays : 30;
  const start = new Date(Date.parse(today + 'T00:00:00Z') - (days - 1) * 86400000).toISOString().slice(0, 10);
  const result = await fbRead('analytics/daily_logs', token);
  if (!result.ok) return json({ ok: false, error: 'Traffic totals are temporarily unavailable. Check Firebase analytics read permissions.' }, 502);
  const source = result.value && typeof result.value === 'object' ? result.value : {};
  const daily = [];
  const cursor = new Date(start + 'T00:00:00Z');
  const last = new Date(today + 'T00:00:00Z');
  while (cursor <= last) {
    const key = cursor.toISOString().slice(0, 10);
    daily.push({ date: key, ...dailyFields(source[key] || {}) });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  const totals = daily.reduce((sum, row) => {
    sum.visitors += row.visitors;
    sum.pdf += row.pdf;
    sum.media += row.media;
    sum.peakOnline = Math.max(sum.peakOnline, row.peak);
    return sum;
  }, { visitors: 0, pdf: 0, media: 0, peakOnline: 0 });
  return json({
    ok: true,
    generatedAt: Date.now(),
    timezone: 'Asia/Kolkata',
    startDate: start,
    endDate: today,
    daily,
    totals,
    privacy: 'Aggregated daily totals only. No visitor IDs, session records, device details, locations or technical diagnostics are returned.'
  });
}

async function handleNovaAnalytics(request, env) {
  const authCheck = await requireFirebaseAdmin(request)
  if (authCheck.response) return authCheck.response
  const token = getFirebaseIdToken(request)
  const url = new URL(request.url);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const validKey = value => /^\\d{4}-\\d{2}-\\d{2}$/.test(value || '');
  let endKey = validKey(url.searchParams.get('end')) ? url.searchParams.get('end') : today;
  let startKey = validKey(url.searchParams.get('start')) ? url.searchParams.get('start') : '';
  if (endKey > today) endKey = today;
  let days = Number(url.searchParams.get('days')) || 30;
  if (!startKey) {
    days = [7, 30, 90, 180, 365, 730].includes(days) ? days : 30;
    startKey = new Date(Date.parse(endKey + 'T00:00:00Z') - (days - 1) * 86400000).toISOString().slice(0, 10);
  }
  if (startKey > endKey) return json({ ok: false, error: 'Start date must be on or before end date.' }, 400);
  const rangeDays = Math.floor((Date.parse(endKey + 'T00:00:00Z') - Date.parse(startKey + 'T00:00:00Z')) / 86400000) + 1;
  if (rangeDays > 730) return json({ ok: false, error: 'Choose a date range of up to 730 days.' }, 400);

  // This endpoint now serves only the two metrics displayed by Downloads Analytics.
  // Do not enumerate visitor KV sessions or calculate visitor/performance intelligence here.
  const [dailyResult, pdfResult, mediaResult] = await Promise.all([
    fbRead('analytics/daily_logs', token),
    fbRead(CONFIG.PDF_TOTAL_PATH, token),
    fbRead(CONFIG.MEDIA_TOTAL_PATH, token)
  ]);
  if (!dailyResult.ok) return json({ ok: false, error: 'APML download analytics could not be read. Check Firebase read permissions.' }, 502);

  const dailySource = dailyResult.value && typeof dailyResult.value === 'object' ? dailyResult.value : {};
  const rows = [];
  const cursor = new Date(startKey + 'T00:00:00Z');
  const last = new Date(endKey + 'T00:00:00Z');
  const totals = { pdf: 0, media: 0 };
  while (cursor <= last) {
    const date = cursor.toISOString().slice(0, 10);
    const fields = dailyFields(dailySource[date] || {});
    rows.push({ date, pdf: fields.pdf, media: fields.media });
    totals.pdf += fields.pdf;
    totals.media += fields.media;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  const sumLifetime = field => Object.entries(dailySource).reduce((sum, [key, value]) => {
    if (!validKey(key)) return sum;
    return sum + (Number(dailyFields(value || {})[field]) || 0);
  }, 0);
  const totalPdfsLifetime = pdfResult.ok && Number.isFinite(Number(pdfResult.value)) ? Number(pdfResult.value) : sumLifetime('pdf');
  const totalMediaLifetime = mediaResult.ok && Number.isFinite(Number(mediaResult.value)) ? Number(mediaResult.value) : sumLifetime('media');

  return json({
    ok: true,
    generatedAt: Date.now(),
    timezone: 'Asia/Kolkata',
    periodDays: rangeDays,
    startDate: startKey,
    endDate: endKey,
    daily: rows,
    totals: { ...totals, totalPdfsLifetime, totalMediaLifetime }
  });
}

async function handleStorageAudit(request, env) {
  const authCheck = await requireFirebaseAdmin(request);
  if (authCheck.response) return authCheck.response;
  const token = getFirebaseIdToken(request);
  if (!env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return json({ ok: false, error: 'Cloudinary Admin API credentials are not configured on the Worker.' }, 503);
  }

  const auth = 'Basic ' + btoa(`${env.CLOUDINARY_API_KEY}:${env.CLOUDINARY_API_SECRET}`);
  let driveFiles = {};
  let driveFolders = {};
  let galleryItems = {};
  try {
    const paths = ['catbox_gdrive_files', 'catbox_gdrive_folders', 'apml_ranked_gallery'];
    const responses = await Promise.all(paths.map(path => fetch(CONFIG.FIREBASE_DB_URL + '/' + path + '.json', { headers: { Authorization: 'Bearer ' + token } })));
    const failed = responses.find(response => !response.ok);
    if (failed) return json({ ok: false, error: 'Firebase file-reference scan failed with HTTP ' + failed.status + '. No deleted-file classifications were generated.' }, 502);
    const [filesData, foldersData, galleryData] = await Promise.all(responses.map(response => response.json()));
    driveFiles = filesData || {};
    driveFolders = foldersData || {};
    galleryItems = galleryData || {};
  } catch {
    return json({ ok: false, error: 'Could not read all APML Drive and Gallery references from Firebase. No deleted-file classifications were generated.' }, 502);
  }
  const folderById = new Map(Object.entries(driveFolders).map(([id, folder]) => [id, folder || {}]));
  const references = new Map();
  const addReference = (url, entry) => {
    if (typeof url !== 'string' || !url.includes('res.cloudinary.com')) return;
    const parsed = parseCloudinaryUrl(url);
    if (!parsed) return;
    const key = parsed.resourceType + '/' + parsed.publicId;
    if (!references.has(key)) references.set(key, []);
    references.get(key).push(entry);
  };

  const driveFolderPath = (folderId) => {
    if (!folderId || folderId === 'root' || folderId === 'deleted') return folderId === 'deleted' ? 'Trash Archive' : 'My Drive';
    const names = [];
    const seen = new Set();
    let id = folderId;
    let trashed = false;
    while (id && id !== 'root' && id !== 'deleted' && !seen.has(id)) {
      seen.add(id);
      const folder = folderById.get(id);
      if (!folder) { names.unshift('Unknown folder'); break; }
      names.unshift(String(folder.name || 'Untitled folder'));
      if (folder.parentId === 'deleted') trashed = true;
      id = folder.parentId || 'root';
    }
    if (id === 'deleted') trashed = true;
    return { path: names.join(' / ') || 'My Drive', trashed };
  };

  for (const [id, file] of Object.entries(driveFiles)) {
    if (!file || typeof file !== 'object') continue;
    const parentId = file.parentId || 'root';
    const folderInfo = driveFolderPath(parentId);
    const inTrash = parentId === 'deleted' || Boolean(folderInfo?.trashed);
    addReference(file.fileId || file.url || file.secure_url, {
      section: 'APML Drive',
      name: file.name || file.fileName || file.public_id || 'Unnamed file',
      folder: typeof folderInfo === 'string' ? folderInfo : folderInfo.path,
      status: inTrash ? 'trash' : 'visible',
      recordId: id
    });
  }

  for (const [id, item] of Object.entries(galleryItems)) {
    if (!item || typeof item !== 'object') continue;
    const inTrash = item.folder === 'deleted';
    addReference(item.url || item.fileUrl || item.secure_url, {
      section: 'Gallery',
      name: item.name || item.fileName || 'Untitled media',
      folder: inTrash ? 'Trash Archive' : (item.folder || 'Gallery'),
      status: inTrash ? 'trash' : 'visible',
      recordId: id
    });
  }

  const assets = [];
  const counts = { image: 0, video: 0, raw: 0 };
  const statusCounts = { visible: 0, trash: 0, deleted: 0 };
  const statusBytes = { visible: 0, trash: 0, deleted: 0 };
  let totalBytes = 0;
  let complete = true;

  for (const type of ['image', 'video', 'raw']) {
    let cursor = '';
    let pages = 0;
    do {
      const params = new URLSearchParams({ max_results: '500' });
      if (cursor) params.set('next_cursor', cursor);
      let response;
      try {
        response = await fetch(`https://api.cloudinary.com/v1_1/${CONFIG.CLOUD_NAME}/resources/${type}/upload?${params}`, {
          headers: { Authorization: auth }
        });
      } catch {
        return json({ ok: false, error: 'Cloudinary inventory request failed for ' + type + ' assets.' }, 502);
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) return json({ ok: false, error: body.error?.message || 'Cloudinary returned HTTP ' + response.status + ' while listing ' + type + ' assets.' }, 502);
      const rows = Array.isArray(body.resources) ? body.resources : [];
      for (const asset of rows) {
        const key = type + '/' + asset.public_id;
        const refs = references.get(key) || [];
        const activeRefs = refs.filter(ref => ref.status === 'visible');
        const trashRefs = refs.filter(ref => ref.status === 'trash');
        const status = activeRefs.length ? 'visible' : trashRefs.length ? 'trash' : 'deleted';
        const bytes = Math.max(0, Number(asset.bytes) || 0);
        counts[type]++;
        totalBytes += bytes;
        statusCounts[status]++;
        statusBytes[status] += bytes;
        assets.push({
          publicId: asset.public_id,
          resourceType: type,
          url: asset.secure_url || '',
          format: asset.format || '',
          createdAt: asset.created_at || '',
          bytes,
          status,
          fileName: refs[0]?.name || asset.public_id.split('/').pop(),
          locations: refs.map(({ section, name, folder, status: refStatus }) => ({ section, name, folder, status: refStatus }))
        });
      }
      cursor = body.next_cursor || '';
      pages++;
      if (cursor && pages >= 20) complete = false;
    } while (cursor && pages < 20);
  }

  const totals = {
    assets: counts.image + counts.video + counts.raw,
    images: counts.image,
    videos: counts.video,
    raw: counts.raw,
    visible: statusCounts.visible,
    trash: statusCounts.trash,
    deleted: statusCounts.deleted,
    storageBytes: totalBytes,
    visibleBytes: statusBytes.visible,
    trashBytes: statusBytes.trash,
    deletedBytes: statusBytes.deleted
  };
  return json({
    ok: true,
    generatedAt: new Date().toISOString(),
    scope: 'Cloudinary inventory matched against APML Drive and Gallery Firebase records',
    complete,
    totals,
    assets: assets.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  });
}
export default {

  async fetch(request, env, ctx) {

    applyFirebaseRuntimeConfig(env)

    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });

    // Normalize trailing slashes so /announcement and /announcement/ behave identically.
    const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'POST' && path === '/auth/firebase-token') {
      const portalUser = await getSupabasePortalUser(request, env)
      if (!portalUser) return json({ error: 'Approved, verified Supabase sign-in required' }, 401)
      try {
        const firebaseToken = await createFirebaseCustomToken(portalUser)
        return json({ ok: true, firebaseToken, user: { email: portalUser.email, role: portalUser.admin ? 'Admin' : 'Normal user' } })
      } catch (error) {
        const diagnosticName = String(error?.name || 'Error').slice(0, 80)
        const diagnosticMessage = String(error?.message || 'Unknown signing error')
          .replace(/-----BEGIN [^-]+-----[\\s\\S]*?-----END [^-]+-----/g, '[redacted key]')
          .replace(/\\beyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\b/g, '[redacted token]')
          .replace(/Bearer\\s+[^\\s]+/gi, 'Bearer [redacted]')
          .slice(0, 240)
        console.error('Could not mint Firebase custom token:', { name: diagnosticName, message: diagnosticMessage })
        return json({ error: 'Secure Firebase session could not be created. Check the Worker service-account configuration.' }, 503)
      }
    }

    if (request.method === 'GET' && path === '/dl') {

      if (!await getFirebasePortalEmail(request)) return json({ error: 'Verified portal sign-in required' }, 401)
      let target;

      try { target = new URL(new URL(request.url).searchParams.get('url') || ''); }

      catch { return json({ error: 'Bad link' }, 400); }

      if (target.protocol !== 'https:' || !CONFIG.DOWNLOAD_HOSTS.includes(target.hostname)) {

        return json({ error: 'Host not allowed' }, 403);

      }

      let up;
      try {
        up = await fetch(target.href, {
          headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36' },
        });
      } catch (error) {
        return json({ error: 'Download source could not be reached', detail: String(error && error.message || error).slice(0, 180) }, 502);
      }

      if (!up.ok) return json({ error: 'Source answered ' + up.status }, 502);

      const headers = new Headers(CORS);

      headers.set('Content-Type', up.headers.get('Content-Type') || 'application/octet-stream');

      const len = up.headers.get('Content-Length');

      if (len) headers.set('Content-Length', len);

      return new Response(up.body, { status: 200, headers });

    }

    if (request.method === 'POST' && path === '/telegram/setup-webhook') {
      const auth = await requireFirebaseAdmin(request);
      if (auth.response) return auth.response;
      if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) {
        return json({ ok: false, error: 'Telegram bot token or webhook secret is not configured.' }, 503);
      }
      const webhookUrl = new URL('/telegram', request.url).toString();
      try {
        const telegramResponse = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/setWebhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: webhookUrl, secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message'] })
        });
        const telegramResult = await telegramResponse.json().catch(() => ({}));
        if (!telegramResponse.ok || !telegramResult.ok) {
          return json({ ok: false, error: String(telegramResult.description || 'Telegram webhook registration failed.').slice(0, 240) }, 502);
        }
        return json({ ok: true, message: 'Telegram webhook registered successfully.' });
      } catch {
        return json({ ok: false, error: 'Could not reach Telegram webhook registration.' }, 502);
      }
    }

    if (request.method === 'GET' && path === '/health') {
      return json({
        ok: true,
        service: 'APML Drive API',
        version: '2026-11-22-visitor-intelligence',
        routes: {
          announcement: true,
          maintenance: true,
          notify: true,
          telegram: true,
          download: true,
          quotationCleanup: true,
          adminNotifications: true,
          novaAnalytics: true,
          publicAnalytics: true,
          visitorCollection: true
        },
        configuration: {
          firebase: !!CONFIG.FIREBASE_DB_URL,
          cloudinary: !!(env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
          telegram: !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
          telegramWebhookSecret: !!env.TELEGRAM_WEBHOOK_SECRET,
          announcementKV: !!env.ANNOUNCE_KV,
          visitorStorage: !!env.ANNOUNCE_KV
        },
        timestamp: new Date().toISOString()
      });
    }

    if (request.method === 'GET' && path === '/storage-audit') return await handleStorageAudit(request, env);

    if (request.method === 'POST' && path === '/ratemate/queue') return await handleRateMateQueue(request, env, ctx);
    if (request.method === 'POST' && path === '/quotation-pdf/queue') return await handleQuotationPdfQueue(request, env, ctx);
    if (request.method === 'POST' && path === '/quotations/enforce-cap') {
      if (!await getFirebasePortalEmail(request)) return json({ ok: false, error: 'Verified portal sign-in required' }, 401)
      const result = await runQuotationTrimSerialized(env, getFirebaseIdToken(request));
      const status = result.ok ? 200 : (String(result.error || '').includes('missing') ? 503 : 500);
      return json(result, status);
    }

    if (request.method === 'POST' && path === '/visitor/collect') return await handleVisitorCollect(request, env);

    if (request.method === 'GET' && path === '/analytics/public') return await handlePublicAnalytics(request);

    if (request.method === 'GET' && path === '/nova/analytics') return await handleNovaAnalytics(request, env);

    if (request.method === 'GET' && path === '/announcement') {
      if (!await getFirebasePortalEmail(request)) return json({ ok: false, error: 'Verified portal sign-in required' }, 401);
      return await handleAnnouncementRead(env);
    }

    if (request.method === 'GET' && path === '/maintenance') {

      if (!await getFirebasePortalEmail(request)) return json({ ok: false, error: 'Verified portal sign-in required' }, 401);
      const state = await getMaintenanceStatus(env);

      return new Response(JSON.stringify({

        active: !!state.active,

        message: state.message || '',

        updatedAt: state.updatedAt || null

      }), { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

    }

    if (request.method === 'GET' && path === '/admin-notifications') return await handleAdminNotifications(request, env);

    if (request.method !== 'POST') return json({ error: 'POST only' }, 405);

    try {

      if (path === '/telegram') {

        return await handleTelegramWebhook(request, env, ctx);

      }

      if (path === '/admin-notifications') return await handleAdminNotifications(request, env);

      if (path === '/delete') {
        const auth = await requireFirebaseAdmin(request);
        if (auth.response) return auth.response;

        let body;
        try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
        const list = Array.isArray(body && body.urls) ? body.urls.slice(0, 50) : [];
        if (!list.length) return json({ error: 'No file URLs supplied' }, 400);

        const parsed = [];
        const invalidCloudinary = [];
        for (const value of list) {
          const url = String(value || '');
          const item = parseCloudinaryUrl(url);
          if (item) parsed.push(item);
          else {
            try {
              if (new URL(url).hostname === 'res.cloudinary.com') invalidCloudinary.push(url);
            } catch {}
          }
        }
        if (invalidCloudinary.length) {
          return json({ ok: false, error: 'A Cloudinary URL could not be parsed safely; no records were deleted.' }, 400);
        }
        if (parsed.length && (!env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET)) {
          return json({ ok: false, error: 'Cloudinary Admin API credentials are missing on the Worker; no records were deleted.' }, 503);
        }

        const results = parsed.length ? await cloudinaryDelete(env, parsed) : [];
        const failed = results.filter((result) => !result.ok);
        return json({
          requested: list.length,
          deleted: results.reduce((count, result) => count + result.deleted.length, 0),
          notFound: results.flatMap((result) => result.notFound),
          skipped: list.length - parsed.length,
          ok: failed.length === 0,
          error: failed.length ? failed[0].error || `HTTP ${failed[0].status}` : undefined
        }, failed.length ? 502 : 200);
      }

      if (path === '/notify') {

        return await handleNotify(request, env);

      }

      if (path === '/trim-quotations') {
        const auth = await requireFirebaseAdmin(request);
        if (auth.response) return auth.response;
        return json(await runQuotationTrimSerialized(env, getFirebaseIdToken(request)));
      }

      return json({ error: 'Not found' }, 404);

    } catch (err) {

      return json({ error: err.message }, 500);

    }

  },

  async scheduled(event, env, ctx) {

    applyFirebaseRuntimeConfig(env)

    // Lightweight 6-hour safety sweep (replaces the old every-minute cron).
    // Telegram queues and Quotation 200-file retention now execute immediately on upload/POST.
    if (event.cron === '0 */6 * * *' || event.cron === '30 18 * * *') {
      ctx.waitUntil(processQuotationPdfJobs(env));
      ctx.waitUntil(processRateMateJobs(env));
      ctx.waitUntil((async () => {
        const result = await runQuotationTrimSerialized(env);
        if (!result.ok) console.error('APML quotation threshold cleanup failed:', JSON.stringify(result));
        else if (result.trimmed) console.log('APML quotation threshold cleanup:', JSON.stringify(result));
      })());
    }

  },

};