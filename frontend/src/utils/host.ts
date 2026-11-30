import { NativeModules, Platform } from 'react-native';
import Constants from 'expo-constants';

// Default production backend host
const PRODUCTION_ORIGIN = 'https://ankelba.ethiodeploy.app';

/**
 * Resolves the host IP or domain of the dev server / host machine.
 * 1. Web: Uses window.location.hostname (works on desktop and mobile browser)
 * 2. Expo Go (Mobile): Uses Constants.expoConfig.hostUri or manifest debuggerHost
 * 3. React Native NativeModules: Uses SourceCode.scriptURL
 * 4. Fallback: Uses active LAN IP
 */
export const getDevServerHost = (): string => {
  if (Platform.OS === 'web') {
    return 'localhost';
  }

  // An installed APK has no Metro host. Set this when building for a LAN.
  if (process.env.EXPO_PUBLIC_LAN_HOST) {
    return process.env.EXPO_PUBLIC_LAN_HOST;
  }

  // 1. In modern Expo Go, hostUri contains the exact IP Metro runs on
  const hostUri = Constants?.expoConfig?.hostUri 
    || (Constants as any)?.manifest2?.extra?.expoGo?.debuggerHost 
    || (Constants as any)?.manifest?.debuggerHost;

  if (hostUri && typeof hostUri === 'string') {
    const host = hostUri.replace(/^[a-z]+:\/\//i, '').split('/')[0].split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return host;
    }
  }

  // 2. Try NativeModules scriptURL
  const scriptURL = NativeModules?.SourceCode?.scriptURL as string | undefined;
  if (scriptURL) {
    try {
      const parts = scriptURL.split('://');
      if (parts.length > 1) {
        const hostWithPort = parts[1].split('/')[0];
        const host = hostWithPort.split(':')[0];
        if (host && host !== 'localhost' && host !== '127.0.0.1') {
          return host;
        }
      }
    } catch {
      // Fallback
    }
  }

  return 'localhost';
};

/**
 * Resolves the backend API base URL dynamically.
 */
export const getApiBaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS === 'web' && envUrl && typeof window !== 'undefined') {
    return new URL(envUrl, window.location.origin).toString().replace(/\/$/, '');
  }
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location?.hostname) {
      const host = window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1') {
        return 'http://localhost:5000/api';
      }
      if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
        return `${window.location.protocol}//${host}:5000/api`;
      }
    }
  }
  if (envUrl) {
    if (Platform.OS !== 'web' && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(envUrl)) {
      const host = getDevServerHost();
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return envUrl.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)/i, `$1${host}`);
      }
    }
    return envUrl;
  }
  const host = getDevServerHost();
  if ((host === 'localhost' || host === '127.0.0.1') && typeof __DEV__ !== 'undefined' && !__DEV__) {
    return `${PRODUCTION_ORIGIN}/api`;
  }
  return `http://${host}:5000/api`;
};

/**
 * Resolves a web portal destination URL dynamically.
 */
export const getWebPortalUrl = (path: string): string => {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (Platform.OS === 'web') {
    return cleanPath;
  }
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return `${envUrl.replace(/\/api\/?$/, '').replace(/\/+$/, '')}${cleanPath}`;
  }
  const host = getDevServerHost();
  if ((host === 'localhost' || host === '127.0.0.1') && typeof __DEV__ !== 'undefined' && !__DEV__) {
    return `${PRODUCTION_ORIGIN}${cleanPath}`;
  }
  return `http://${host}:8081${cleanPath}`;
};
