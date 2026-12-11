export function getAdminApiBase() {
  if (typeof window === 'undefined') return '/_asterlyth-ops/api';
  const basePath = window.location.pathname.replace(/\/+$/, '') || '/_asterlyth-ops';
  return `${basePath}/api`;
}

const DEFAULT_ADMIN_TIMEOUT_MS = 15_000;

export async function adminApiFetch(path, options = {}) {
  const { timeoutMs = DEFAULT_ADMIN_TIMEOUT_MS, signal: callerSignal, headers, ...restOptions } = options;
  const timeoutSignal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(timeoutMs)
    : undefined;
  const signal = callerSignal && timeoutSignal && typeof AbortSignal.any === 'function'
    ? AbortSignal.any([callerSignal, timeoutSignal])
    : (callerSignal || timeoutSignal);

  const res = await fetch(`${getAdminApiBase()}${path}`, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {})
    },
    ...restOptions,
    ...(signal ? { signal } : {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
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
