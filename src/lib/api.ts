type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;
  readonly serverMessage?: string;

  constructor(status: number, data: unknown) {
    const error = (data as { error?: unknown } | null | undefined)?.error;
    const serverMessage = typeof error === 'string' ? error : undefined;
    super(serverMessage ?? `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.serverMessage = serverMessage;
  }
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.serverMessage
    ? error.serverMessage
    : fallback;
}

async function request<T>(
  method: Method,
  url: string,
  body?: unknown,
  { timeoutMs, signal }: RequestOptions = {}
): Promise<T> {
  const isForm = body instanceof FormData;
  const timeoutSignal = timeoutMs && Number.isFinite(timeoutMs) && timeoutMs > 0 ? AbortSignal.timeout(timeoutMs) : undefined;
  const signals = [signal, timeoutSignal]
    .filter((s): s is AbortSignal => !!s);
  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    signal: signals.length ? AbortSignal.any(signals) : undefined
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data: unknown = !text ? undefined : isJson ? JSON.parse(text) : text;
  if (!response.ok) throw new ApiError(response.status, data);
  return data as T;
}

// Default T = any mirrors axios' untyped responses; pass a type where one exists
type Any = any;

export const api = {
  get: <T = Any>(url: string, options?: RequestOptions) =>
    request<T>('GET', url, undefined, options),
  post: <T = Any>(url: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', url, body, options),
  put: <T = Any>(url: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PUT', url, body, options),
  patch: <T = Any>(url: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', url, body, options),
  delete: <T = Any>(url: string, body?: unknown, options?: RequestOptions) =>
    request<T>('DELETE', url, body, options)
};
