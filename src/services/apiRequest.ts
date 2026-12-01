interface ErrorResponse {
  code?: string;
  error?: string;
  message?: string;
  login_url?: string;
  subscribe_url?: string;
  upgrade_url?: string;
}

let navigating = false;
let pointsNotice: { upgradeUrl: string | null } | null = null;
const noticeListeners = new Set<() => void>();

export function subscribePointsNotice(listener: () => void) {
  noticeListeners.add(listener);
  return () => { noticeListeners.delete(listener); };
}

export function getPointsNotice() {
  return pointsNotice;
}

export function dismissPointsNotice() {
  pointsNotice = null;
  noticeListeners.forEach((listener) => listener());
}

function navigationUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, window.location.origin);
    const allowed = url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === window.location.origin);
    return allowed && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(url, { ...init, headers });
  const data = await response.json().catch(() => null);
  if (response.ok) return data as T;

  const error = data as ErrorResponse | null;
  const code = error?.code;
  const destination = (response.status === 401 && code === 'LOGIN_REQUIRED')
    ? navigationUrl(error?.login_url)
    : (response.status === 403 && code === 'SUBSCRIPTION_REQUIRED')
      ? navigationUrl(error?.subscribe_url)
      : null;
  if (destination && !navigating && destination !== window.location.href) {
    navigating = true;
    window.location.assign(destination);
  }

  if (response.status === 402 && code === 'INSUFFICIENT_POINTS') {
    pointsNotice = { upgradeUrl: navigationUrl(error?.upgrade_url) };
    noticeListeners.forEach((listener) => listener());
    throw new Error('點數不足');
  }

  throw new Error(error?.error || error?.message || `服務暫時無法處理請求（HTTP ${response.status}），請稍後再試。`);
}
