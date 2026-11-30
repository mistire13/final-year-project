import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getApiBaseUrl } from '../utils/host';
import { getActiveLocale } from '../i18n';
import type { UserProfileMe } from '../types';

const TOKEN_KEY = 'ankelba_auth_token';
const USER_KEY = 'ankelba_auth_user';
const sessionExpiredListeners = new Set<() => void>();
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => { sessionExpiredListeners.delete(listener); };
}

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
});

function compactUserSnapshot(user: UserProfileMe): UserProfileMe {
  return {
    ...user,
    linked_children: Array.isArray(user.linked_children)
      ? user.linked_children.map((child) => ({
          ...child,
          photo_url: typeof child.photo_url === 'string' && child.photo_url.startsWith('data:') ? undefined : child.photo_url,
        }))
      : user.linked_children,
  };
}

// Secure Token Management
export const tokenStorage = {
  async getToken(): Promise<string | null> {
    try {
      if (Platform.OS === 'web') {
        return localStorage.getItem(TOKEN_KEY);
      }
      return await SecureStore.getItemAsync(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async setToken(token: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        await SecureStore.setItemAsync(TOKEN_KEY, token);
      }
    } catch (e) {
      console.error('Failed to persist auth token', e);
    }
  },

  async getUser(): Promise<UserProfileMe | null> {
    try {
      const raw = Platform.OS === 'web'
        ? localStorage.getItem(USER_KEY)
        : await SecureStore.getItemAsync(USER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && typeof parsed.id === 'number' ? parsed as UserProfileMe : null;
    } catch {
      return null;
    }
  },

  async setUser(user: UserProfileMe): Promise<void> {
    try {
      const serialized = JSON.stringify(compactUserSnapshot(user));
      if (Platform.OS === 'web') {
        localStorage.setItem(USER_KEY, serialized);
      } else {
        await SecureStore.setItemAsync(USER_KEY, serialized);
      }
    } catch {
      // Cache persistence is best-effort; tokenStorage remains authoritative.
    }
  },

  async clearToken(): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      } else {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
        await SecureStore.deleteItemAsync(USER_KEY).catch(() => {});
      }
    } catch (e) {
      console.error('Failed to clear auth token', e);
    }
  },
};

// Request Interceptor: Attach Bearer Token & Active Locale
apiClient.interceptors.request.use(
  async (config) => {
    const token = await tokenStorage.getToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.headers) {
      config.headers['Accept-Language'] = getActiveLocale();
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Graceful Error Handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      const currentToken = await tokenStorage.getToken();
      if (error.config.headers.Authorization !== `Bearer ${currentToken}`) return Promise.reject(error);
      // Clear token on 401 Unauthorized
      await tokenStorage.clearToken();
      sessionExpiredListeners.forEach(listener => listener());
    }
    return Promise.reject(error);
  }
);
