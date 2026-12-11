const TOKEN_KEY = 'hiretrack_token';
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function resolveAssetUrl(assetPath) {
  if (!assetPath) return '';
  if (/^(https?:)?\/\//i.test(assetPath) || assetPath.startsWith('blob:') || assetPath.startsWith('data:')) {
    return assetPath;
  }
  return `${API_BASE}${assetPath.startsWith('/') ? assetPath : `/${assetPath}`}`;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function logoutSession(explicitToken) {
  const token = explicitToken || getToken();
  if (!token) return;
  await fetch(`${API_BASE}/api/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function apiRequest(path, { method = 'GET', body, isFormData = false } = {}) {
  const token = getToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!res.ok) throw new Error('Export failed');
    return res.text();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      window.dispatchEvent(new CustomEvent('auth:expired', { detail: data.message }));
    }
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchAuthorizedBlobUrl(apiPath) {
  const token = getToken();
  const res = await fetch(`${API_BASE}/api${apiPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    if (res.status === 401 && token) {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to load file preview');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadAuthorizedFile(apiPath, filename = 'download') {
  const token = getToken();
  const res = await fetch(`${API_BASE}/api${apiPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    if (res.status === 401 && token) {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Download failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
