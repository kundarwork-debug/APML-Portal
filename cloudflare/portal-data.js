const ALLOWED_DOMAIN = '@agarwalpackers.com';
const ADMIN_EMAILS = new Set(['kundar701@gmail.com', 'kundar.work@gmail.com']);
const RESOURCE_PATHS = Object.freeze({
  directory: 'directory',
  field_officers: 'field_officers',
  driveFolders: 'catbox_gdrive_folders',
  driveFiles: 'catbox_gdrive_files',
  gallery: 'apml_ranked_gallery',
  quotationCounters: 'quotation_counters',
});
const KEY_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
let cachedAccessToken = '';
let cachedAccessTokenExpiresAt = 0;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  },
});

function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function encodeBase64Url(value) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function getFirebaseServiceAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessTokenExpiresAt > now + 60) return cachedAccessToken;

  const clientEmail = String(env.FIREBASE_SERVICE_ACCOUNT_EMAIL || '').trim();
  const privateKeyPem = String(env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!clientEmail || !privateKeyPem) {
    throw new Error('Firebase server credentials are not configured on the APML Worker.');
  }

  const privateKeyBase64 = privateKeyPem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s/g, '');
  const privateKeyBytes = Uint8Array.from(atob(privateKeyBase64), char => char.charCodeAt(0));
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    privateKeyBytes,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const header = encodeBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = encodeBase64Url(JSON.stringify({
    iss: clientEmail,
    scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = header + '.' + claims;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(unsigned));
  const assertion = unsigned + '.' + encodeBase64Url(new Uint8Array(signature));

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.access_token) {
    throw new Error('Firebase server authentication failed: ' + (result.error_description || result.error || response.status));
  }
  cachedAccessToken = result.access_token;
  cachedAccessTokenExpiresAt = now + Number(result.expires_in || 3600);
  return cachedAccessToken;
}

export async function verifyPortalUser(request, env) {
  const token = String(request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return { error: 'Portal sign-in required.', status: 401 };
  const apiKey = String(env.FIREBASE_API_KEY || env.APML_FIREBASE_API_KEY || '').trim();
  if (!apiKey) return { error: 'Firebase identity verification is not configured on the APML Worker.', status: 503 };

  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: token }),
  });
  const result = await response.json().catch(() => ({}));
  const user = Array.isArray(result.users) ? result.users[0] : null;
  if (!response.ok || !user || user.emailVerified !== true) return { error: 'A verified Google sign-in is required.', status: 401 };

  const email = String(user.email || '').trim().toLowerCase();
  if (!(ADMIN_EMAILS.has(email) || email.endsWith(ALLOWED_DOMAIN))) {
    return { error: 'This account is not authorised to use APML Portal.', status: 403 };
  }
  return { email, role: ADMIN_EMAILS.has(email) ? 'admin' : 'employee' };
}

function validRecord(resource, value) {
  if (!isPlainObject(value)) return false;
  if (resource === 'directory') {
    return (!('name' in value) || (typeof value.name === 'string' && value.name.length <= 180))
      && (!('contact' in value) || (typeof value.contact === 'string' && value.contact.length <= 40));
  }
  if (resource === 'field_officers') {
    return (!('name' in value) || (typeof value.name === 'string' && value.name.length <= 180))
      && (!('mobile' in value) || (typeof value.mobile === 'string' && value.mobile.length <= 40));
  }
  if (resource === 'driveFolders') {
    return (!('name' in value) || (typeof value.name === 'string' && value.name.length <= 180))
      && (!('parentId' in value) || (typeof value.parentId === 'string' && value.parentId.length <= 128));
  }
  if (resource === 'driveFiles') {
    const url = String(value.fileId || value.url || '');
    return (!url || (url.length <= 3000 && /^https:\/\//i.test(url)))
      && (!('name' in value) || (typeof value.name === 'string' && value.name.length <= 255));
  }
  if (resource === 'gallery') {
    const url = String(value.url || value.fileUrl || '');
    return (!url || (url.length <= 3000 && /^https:\/\//i.test(url)))
      && (!('name' in value) || (typeof value.name === 'string' && value.name.length <= 255));
  }
  return false;
}


async function reserveFirebaseCounter(env, path) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const token = await getFirebaseServiceAccessToken(env);
    const base = String(env.FIREBASE_DB_URL || 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app').replace(/\/$/, '');
    const url = new URL(base + '/' + path + '.json');
    url.searchParams.set('access_token', token);
    const currentResponse = await fetch(url.toString(), { headers: { 'X-Firebase-ETag': 'true' } });
    if (!currentResponse.ok) throw new Error('Could not read the quotation number counter.');
    const etag = currentResponse.headers.get('ETag');
    const current = await currentResponse.json().catch(() => 0);
    const sequence = Math.max(0, Number(current) || 0) + 1;
    const writeResponse = await fetch(url.toString(), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-Match': etag || 'null_etag' },
      body: JSON.stringify(sequence),
    });
    if (writeResponse.status === 412) continue;
    if (!writeResponse.ok) throw new Error('Could not reserve a quotation number.');
    return sequence;
  }
  throw new Error('Quotation number reservation is busy. Please try again.');
}

async function firebaseRequest(env, path, method, body) {
  const token = await getFirebaseServiceAccessToken(env);
  const base = String(env.FIREBASE_DB_URL || 'https://portalapml-default-rtdb.asia-southeast1.firebasedatabase.app').replace(/\/$/, '');
  const url = new URL(base + '/' + path.replace(/^\/+/, '') + '.json');
  url.searchParams.set('access_token', token);
  const response = await fetch(url.toString(), {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error('Firebase returned HTTP ' + response.status);
  return result;
}

function validateBatchUpdates(updates, role) {
  if (!isPlainObject(updates)) return false;
  const entries = Object.entries(updates);
  if (!entries.length || entries.length > 500) return false;
  return entries.every(([path, value]) => {
    const [node, key, ...rest] = path.split('/');
    if (!['catbox_gdrive_files', 'catbox_gdrive_folders', 'apml_ranked_gallery'].includes(node)) return false;
    if (!key || !KEY_PATTERN.test(key) || rest.length > 0) return false;
    return (value === null && role === 'admin') || isPlainObject(value);
  });
}

export async function handlePortalData(request, env) {
  const user = await verifyPortalUser(request, env);
  if (user.error) return json({ ok: false, error: user.error }, user.status);

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 1024 * 1024) return json({ ok: false, error: 'Request is too large.' }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'A valid JSON request is required.' }, 400);
  }

  const resource = String(body.resource || '');
  const action = String(body.action || '');
  const path = RESOURCE_PATHS[resource];
  if (!path) return json({ ok: false, error: 'Unsupported APML data resource.' }, 400);

  try {
    if (action === 'create') {
      if (!validRecord(resource, body.data)) return json({ ok: false, error: 'The record data is invalid.' }, 400);
      const key = await firebaseRequest(env, path, 'POST', body.data);
      return json({ ok: true, key: key?.name || null, actor: user.email });
    }

    if (action === 'delete' && user.role !== 'admin') return json({ ok: false, error: 'Permanent deletion is reserved for administrators. Move the item to Trash instead.' }, 403);

    if (action === 'update' || action === 'delete') {
      const id = String(body.id || '');
      if (!KEY_PATTERN.test(id)) return json({ ok: false, error: 'A valid record ID is required.' }, 400);
      if (action === 'delete') {
        await firebaseRequest(env, path + '/' + id, 'DELETE');
      } else {
        if (!validRecord(resource, body.data)) return json({ ok: false, error: 'The record update is invalid.' }, 400);
        await firebaseRequest(env, path + '/' + id, 'PATCH', body.data);
      }
      return json({ ok: true, actor: user.email });
    }

    if (action === 'reserve' && resource === 'quotationCounters') {
      const company = String(body.company || '');
      const year = String(body.year || '');
      if (!['exact', 'maxcare'].includes(company) || !/^20[0-9]{2}$/.test(year)) {
        return json({ ok: false, error: 'The quotation counter request is invalid.' }, 400);
      }
      const sequence = await reserveFirebaseCounter(env, path + '/' + company + '/' + year);
      return json({ ok: true, sequence, actor: user.email });
    }

    if (action === 'increment') {
      const id = String(body.id || '');
      const field = String(body.field || '');
      if (resource !== 'gallery' || !KEY_PATTERN.test(id) || !['viewsCount', 'downloadsCount'].includes(field)) {
        return json({ ok: false, error: 'The gallery counter request is invalid.' }, 400);
      }
      const current = await firebaseRequest(env, path + '/' + id + '/' + field, 'GET');
      const next = Math.max(0, Number(current) || 0) + 1;
      await firebaseRequest(env, path + '/' + id + '/' + field, 'PUT', next);
      return json({ ok: true, value: next, actor: user.email });
    }

    if (action === 'batch') {
      if (resource === 'directory' || resource === 'field_officers') {
        if (!isPlainObject(body.data) || Object.keys(body.data).length > 500
          || !Object.entries(body.data).every(([id, value]) => KEY_PATTERN.test(id) && validRecord(resource, value))) {
          return json({ ok: false, error: 'The batch records are invalid.' }, 400);
        }
        await firebaseRequest(env, path, 'PATCH', body.data);
      } else if (resource === 'driveFiles' || resource === 'driveFolders' || resource === 'gallery') {
        if (!validateBatchUpdates(body.updates, user.role)) return json({ ok: false, error: 'The batch update is invalid.' }, 400);
        await firebaseRequest(env, '', 'PATCH', body.updates);
      } else {
        return json({ ok: false, error: 'Batch updates are not supported for this resource.' }, 400);
      }
      return json({ ok: true, actor: user.email });
    }

    return json({ ok: false, error: 'Unsupported APML data action.' }, 400);
  } catch (error) {
    return json({ ok: false, error: String(error?.message || error).slice(0, 240) }, 502);
  }
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function handlePortalUploadSignature(request, env) {
  const user = await verifyPortalUser(request, env);
  if (user.error) return json({ ok: false, error: user.error }, user.status);
  const apiKey = String(env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = String(env.CLOUDINARY_API_SECRET || '').trim();
  if (!apiKey || !apiSecret) return json({ ok: false, error: 'Cloudinary signed uploads are not configured on the APML Worker.' }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'A valid JSON request is required.' }, 400); }
  const folder = String(body.folder || 'apml-drive').trim();
  if (!/^[A-Za-z0-9_ /-]{1,120}$/.test(folder) || folder.includes('..')) {
    return json({ ok: false, error: 'The upload folder is invalid.' }, 400);
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder, timestamp, upload_preset: 'apml_drive' };
  const signatureBase = Object.keys(params).sort().map(key => key + '=' + params[key]).join('&');
  const secretKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(apiSecret),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const signature = toHex(await crypto.subtle.sign('HMAC', secretKey, new TextEncoder().encode(signatureBase)));
  return json({ ok: true, cloudName: 'wbrmw2pm', apiKey, timestamp, signature, folder, uploadPreset: 'apml_drive', actor: user.email });
}

export async function firebaseAdminRequest(env, path, method, body) {
  return firebaseRequest(env, path, method, body);
}
