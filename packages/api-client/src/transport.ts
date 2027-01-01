type Config = {baseUrl: string; getToken: () => Promise<string | null>};
let config: Config | undefined;
export function configureApi(value: Config) {
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(value.baseUrl);
  if (!value.baseUrl.startsWith('https://') && !local) throw new Error('API must use HTTPS (or localhost for development).');
  config = {...value, baseUrl: value.baseUrl.replace(/\/$/, '')};
}
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function apiFetch<T>(options: {url: string; method?: string; data?: unknown; params?: Record<string, unknown>; headers?: Record<string, string>; signal?: AbortSignal}): Promise<T> {
  if (!config) throw new Error('Configure the API URL before continuing.');
  const token = await config.getToken();
  if (!token) throw new ApiError(401, 'Please sign in.');
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(options.params ?? {})) if (value !== undefined) query.set(key, String(value));
  const suffix = query.size ? `?${query.toString()}` : '';
  const controller = new AbortController();
  const abort = () => controller.abort();
  options.signal?.addEventListener('abort', abort, {once: true});
  if (options.signal?.aborted) controller.abort();
  const timer = setTimeout(abort, options.url==='/documents/analyse'?120_000:30_000);
  try {
    const response = await fetch(`${config.baseUrl}${options.url}${suffix}`, {
      method: options.method ?? 'GET', redirect:'error', cache:'no-store', signal: controller.signal,
      headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
      body: options.data === undefined ? undefined : JSON.stringify(options.data),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null) as {message?: unknown} | null;
      throw new ApiError(response.status, typeof body?.message === 'string' ? body.message : 'The request could not be completed.');
    }
    return await response.json() as T;
  } finally { clearTimeout(timer); options.signal?.removeEventListener('abort', abort); }
}
export default apiFetch;
