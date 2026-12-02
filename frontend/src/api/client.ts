import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getApiBaseUrl } from '../utils/host';
import { getActiveLocale } from '../i18n';
import type { UserProfileMe } from '../types';
import { installWakeupRetry } from './retry';

const TOKEN_KEY = 'ankelba_auth_token';
const USER_KEY = 'ankelba_auth_user';
const sessionExpiredListeners = new Set<() => void>();
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => { sessionExpiredListeners.delete(listener); };
}

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

function compactUserSnapshot(user: UserProfileMe): UserProfileMe {
  return {
    ...user,
    daycare_logo_url:
      typeof user.daycare_logo_url === 'string' &&
      user.daycare_logo_url.startsWith('data:') &&
      user.daycare_logo_url.length > 1500
        ? undefined
        : user.daycare_logo_url,
    linked_children: Array.isArray(user.linked_children)
      ? user.linked_children.map((child) => ({
          ...child,
          photo_url: typeof child.photo_url === 'string' && child.photo_url.startsWith('data:') ? undefined : child.photo_url,
        }))
      : user.linked_children,
  };
}

const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/saas/application-status',
];

function normalizedPath(url?: string): string {
  return String(url || '').split(/[?#]/)[0].replace(/\/+$/, '');
}

export function isPublicAuthPath(url?: string): boolean {
  const path = normalizedPath(url);
  return PUBLIC_AUTH_PATHS.some((entry) => path === entry || path.endsWith(entry));
}

export function isCredentialCheck401(error: any): boolean {
  const url = error?.config?.url;
  if (isPublicAuthPath(url)) return true;
  const path = normalizedPath(url);
  if (path === '/auth/change-password' || path.endsWith('/auth/change-password')) {
    const serverMsg = String(error?.response?.data?.error || error?.response?.data?.message || '').toLowerCase();
    return serverMsg.includes('current password');
  }
  return false;
}

// Native SecureStore reads bridge to Android Keystore asynchronously; keep an
// epoch-guarded in-memory cache so parallel API calls do not re-decrypt the
// token on every request while preserving web localStorage reactivity.
let memoryToken: string | null | undefined;
let memoryUser: UserProfileMe | null | undefined;
let tokenEpoch = 0;
let userEpoch = 0;
let inflightTokenRead: Promise<string | null> | null = null;
let inflightUserRead: Promise<UserProfileMe | null> | null = null;

// Secure Token Management
export const tokenStorage = {
  async getToken(): Promise<string | null> {
    try {
      if (Platform.OS === 'web') {
        return localStorage.getItem(TOKEN_KEY);
      }
      if (memoryToken !== undefined) {
        return memoryToken;
      }
      if (!inflightTokenRead) {
        const readEpoch = tokenEpoch;
        inflightTokenRead = SecureStore.getItemAsync(TOKEN_KEY)
          .then((stored) => {
            if (tokenEpoch === readEpoch) {
              memoryToken = stored ?? null;
            }
            return memoryToken ?? null;
          })
          .catch(() => (tokenEpoch === readEpoch ? (memoryToken = null) : (memoryToken ?? null)))
          .finally(() => {
            inflightTokenRead = null;
          });
      }
      return await inflightTokenRead;
    } catch {
      return null;
    }
  },

  async setToken(token: string): Promise<void> {
    try {
      tokenEpoch++;
      if (Platform.OS === 'web') {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        memoryToken = token;
        await SecureStore.setItemAsync(TOKEN_KEY, token);
      }
    } catch (e) {
      console.error('Failed to persist auth token', e);
    }
  },

  async getUser(): Promise<UserProfileMe | null> {
    try {
      if (Platform.OS === 'web') {
        const raw = localStorage.getItem(USER_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && typeof parsed.id === 'number' ? parsed as UserProfileMe : null;
      }
      if (memoryUser !== undefined) {
        return memoryUser;
      }
      if (!inflightUserRead) {
        const readEpoch = userEpoch;
        inflightUserRead = SecureStore.getItemAsync(USER_KEY)
          .then((raw) => {
            let parsedUser: UserProfileMe | null = null;
            if (raw) {
              try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && typeof parsed.id === 'number') {
                  parsedUser = parsed as UserProfileMe;
                }
              } catch {
                parsedUser = null;
              }
            }
            if (userEpoch === readEpoch) {
              memoryUser = parsedUser;
            }
            return memoryUser ?? null;
          })
          .catch(() => (userEpoch === readEpoch ? (memoryUser = null) : (memoryUser ?? null)))
          .finally(() => {
            inflightUserRead = null;
          });
      }
      return await inflightUserRead;
    } catch {
      return null;
    }
  },

  async setUser(user: UserProfileMe): Promise<void> {
    try {
      userEpoch++;
      const snapshot = compactUserSnapshot(user);
      const serialized = JSON.stringify(snapshot);
      if (Platform.OS === 'web') {
        localStorage.setItem(USER_KEY, serialized);
      } else {
        memoryUser = snapshot;
        await SecureStore.setItemAsync(USER_KEY, serialized);
      }
    } catch {
      // Cache persistence is best-effort; tokenStorage remains authoritative.
    }
  },

  async clearToken(): Promise<void> {
    try {
      tokenEpoch++;
      userEpoch++;
      if (Platform.OS === 'web') {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      } else {
        memoryToken = null;
        memoryUser = null;
        await Promise.all([
          SecureStore.deleteItemAsync(TOKEN_KEY),
          SecureStore.deleteItemAsync(USER_KEY).catch(() => {}),
        ]);
      }
    } catch (e) {
      console.error('Failed to clear auth token', e);
    }
  },
};

// Request Interceptor: Attach Bearer Token & Active Locale
apiClient.interceptors.request.use(
  async (config) => {
    if (!isPublicAuthPath(config.url)) {
      const token = await tokenStorage.getToken();
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    if (config.headers) {
      config.headers['Accept-Language'] = getActiveLocale();
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Retry cold-start 502/503/504 and transient GET network failures before auth handling.
installWakeupRetry(apiClient);

// Response Interceptor: Graceful Error Handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !(error.config as any)?.skipSessionExpiry && !isCredentialCheck401(error) && error.config?.headers?.Authorization) {
      const currentToken = await tokenStorage.getToken();
      if (error.config.headers.Authorization !== `Bearer ${currentToken}`) return Promise.reject(error);
      // Clear token on 401 Unauthorized
      await tokenStorage.clearToken();
      sessionExpiredListeners.forEach(listener => listener());
    }
    return Promise.reject(error);
  }
);
