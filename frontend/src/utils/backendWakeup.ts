import { AppState, Platform } from 'react-native';
import { getApiBaseUrl } from './host';

let wakeupInterval: ReturnType<typeof setInterval> | null = null;
let lastPingTime = 0;
let activeListeners = 0;
const KEEPALIVE_MS = 4 * 60 * 1000;
const MIN_COOLDOWN_MS = 5000;

function resolveHealthUrl(): string {
  const apiUrl = getApiBaseUrl();
  return apiUrl.replace(/\/api\/?$/, '') + '/healthz';
}

export function pingBackendWakeup(force = false): void {
  const now = Date.now();
  if (!force && now - lastPingTime < MIN_COOLDOWN_MS) return;
  try {
    const url = resolveHealthUrl();
    lastPingTime = now;
    fetch(url, {
      method: 'GET',
      ...(Platform.OS === 'web' ? { mode: 'cors' as RequestMode, credentials: 'omit' as RequestCredentials } : {}),
    }).catch(() => {
      // Best-effort keepalive; request retry layer handles active API calls.
    });
  } catch {
    // Ignore
  }
}

export function initFrontendBackendWakeup(): () => void {
  activeListeners++;
  if (activeListeners === 1) {
    pingBackendWakeup(true);
    if (!wakeupInterval) {
      wakeupInterval = setInterval(() => pingBackendWakeup(true), KEEPALIVE_MS);
    }
  }

  let webCleanup: (() => void) | null = null;
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastPingTime >= KEEPALIVE_MS) {
        pingBackendWakeup();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    webCleanup = () => document.removeEventListener('visibilitychange', handleVisibility);
  }

  const appSub = Platform.OS !== 'web'
    ? AppState.addEventListener('change', (state) => {
        if (state === 'active' && Date.now() - lastPingTime >= KEEPALIVE_MS) {
          pingBackendWakeup();
        }
      })
    : null;

  return () => {
    webCleanup?.();
    appSub?.remove();
    activeListeners = Math.max(0, activeListeners - 1);
    if (activeListeners === 0 && wakeupInterval) {
      clearInterval(wakeupInterval);
      wakeupInterval = null;
    }
  };
}
