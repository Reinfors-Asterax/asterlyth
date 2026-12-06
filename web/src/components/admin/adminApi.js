export function getAdminApiBase() {
  if (typeof window === 'undefined') return '/_asterlyth-ops/api';
  const basePath = window.location.pathname.replace(/\/+$/, '') || '/_asterlyth-ops';
  return `${basePath}/api`;
}

export async function adminApiFetch(path, options = {}) {
  const res = await fetch(`${getAdminApiBase()}${path}`, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}
