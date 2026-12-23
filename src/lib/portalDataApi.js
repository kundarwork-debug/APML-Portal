const API_BASE = import.meta.env.VITE_APML_API_BASE || 'https://apml-drive-api.kundar-work.workers.dev';

async function authenticatedRequest(user, path, payload) {
  if (!user || typeof user.getIdToken !== 'function') throw new Error('Sign in with your approved APML Google account to save changes.');
  const token = await user.getIdToken();
  const response = await fetch(API_BASE + path, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload || {}),
    cache: 'no-store',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.ok !== true) throw new Error(result.error || 'The secure APML service rejected this request.');
  return result;
}

export function mutatePortalData(user, payload) {
  return authenticatedRequest(user, '/portal-data', payload);
}

export function getPortalUploadSignature(user, folder = 'apml-drive') {
  return authenticatedRequest(user, '/portal-upload-signature', { folder });
}

export async function uploadPortalFile(user, file, options = {}) {
  if (!file) throw new Error('Choose a file to upload.');
  const folder = options.folder || 'apml-drive';
  const signed = await getPortalUploadSignature(user, folder);
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signed.apiKey);
  form.append('timestamp', String(signed.timestamp));
  form.append('signature', signed.signature);
  form.append('folder', signed.folder);
  form.append('upload_preset', signed.uploadPreset);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', 'https://api.cloudinary.com/v1_1/' + signed.cloudName + '/auto/upload');
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) options.onProgress?.(Math.round(event.loaded / event.total * 100));
    };
    xhr.onload = () => {
      let result = {};
      try { result = JSON.parse(xhr.responseText || '{}'); } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && result.secure_url) resolve(result);
      else reject(new Error(result.error?.message || 'Cloudinary upload failed (HTTP ' + xhr.status + ').'));
    };
    xhr.onerror = () => reject(new Error('Network error during upload.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    xhr.send(form);
  });
}
