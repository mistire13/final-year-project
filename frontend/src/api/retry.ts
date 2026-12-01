import type { AxiosInstance } from 'axios';

const WAKEUP_STATUSES = new Set([502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(['get', 'head', 'options']);

export interface WakeupRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
}

export function isRetryableWakeupError(error: any): boolean {
  const config = error?.config;
  if (!config) return false;
  if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') return false;

  const status = error?.response?.status;
  if (typeof status === 'number') {
    return WAKEUP_STATUSES.has(status);
  }

  // Network/timeout failure without a response: retry only idempotent requests.
  const method = String(config.method || 'get').toLowerCase();
  if (IDEMPOTENT_METHODS.has(method)) return true;
  const url = String(config.url || '');
  return url.endsWith('/auth/me') || url.endsWith('/health') || url.endsWith('/healthz');
}

export function installWakeupRetry(
  client: AxiosInstance,
  options: WakeupRetryOptions = {},
): number {
  const maxRetries = options.maxRetries ?? 5;
  const baseDelayMs = options.baseDelayMs ?? 1500;

  return client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const config = error?.config as any;
      if (!config || !isRetryableWakeupError(error)) {
        return Promise.reject(error);
      }
      const attempt = Number(config._wakeupRetryCount || 0);
      if (attempt >= maxRetries) {
        return Promise.reject(error);
      }
      config._wakeupRetryCount = attempt + 1;
      const delay = baseDelayMs > 0 ? baseDelayMs + attempt * 1000 : 0;
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
      return client(config);
    },
  );
}

