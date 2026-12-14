export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly errors?: Array<{ field: string; message: string }>;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    errors?: Array<{ field: string; message: string }>,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.details = details;
  }
}

type TokenGetter = () => string | null;
type TokenRefresher = () => Promise<string | null>;

let getTokenFn: TokenGetter = () => null;
let refreshTokenFn: TokenRefresher = async () => null;

export function bindApiAuthHandlers(getter: TokenGetter, refresher: TokenRefresher) {
  getTokenFn = getter;
  refreshTokenFn = refresher;
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
export const IS_STATIC_PREVIEW =
  import.meta.env.VITE_STATIC_PREVIEW === 'true' && API_BASE.trim().length === 0;

async function parseJsonSafe(res: Response) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  if (IS_STATIC_PREVIEW) {
    const { handleStaticPreviewRequest } = await import('./staticPreviewApi');
    return handleStaticPreviewRequest<T>(path, (options.method ?? 'GET').toUpperCase(), options.body);
  }

  const { skipAuthRefresh, headers: customHeaders, ...rest } = options;

  const doFetch = async (token: string | null) => {
    const headers = new Headers(customHeaders);
    if (!headers.has('Content-Type') && rest.body && !(rest.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return fetch(`${API_BASE}${path}`, {
      ...rest,
      headers,
      credentials: 'include',
    });
  };

  let res = await doFetch(getTokenFn());

  if (res.status === 401 && !skipAuthRefresh && !path.startsWith('/api/auth/')) {
    const newToken = await refreshTokenFn();
    if (newToken) {
      res = await doFetch(newToken);
    }
  }

  const payload = await parseJsonSafe(res);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      payload?.code ?? 'API_ERROR',
      payload?.detail ?? payload?.message ?? `Request failed (${res.status})`,
      payload?.errors,
      payload?.details,
    );
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string) => apiRequest<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown, skipAuthRefresh?: boolean) =>
    apiRequest<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      skipAuthRefresh,
    }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),

  async downloadCsv(path: string, filename: string): Promise<void> {
    if (IS_STATIC_PREVIEW) {
      const { buildStaticPreviewCsv } = await import('./staticPreviewApi');
      const report = new URL(path, 'https://preview.local').searchParams.get('report') ?? 'workforce';
      const csv = buildStaticPreviewCsv(report);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }

    const token = getTokenFn();
    const res = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) throw new ApiError(res.status, 'EXPORT_FAILED', 'Failed to export report CSV.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
