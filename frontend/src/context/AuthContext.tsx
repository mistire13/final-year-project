import {PackageFeaturesProvider} from './PackageFeaturesContext';
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { AppState, Platform } from "react-native";
import { apiClient, tokenStorage, onSessionExpired } from "../api/client";
import { User, AuthResponse, UserProfileMe, WorkspaceSummary } from "../types";
import { requestNotificationPermissionsOnLaunch, setupNotifications, unregisterNotifications } from '../notifications/notificationService';
import { DICTIONARIES, getActiveLocale, translateApiError } from "../i18n";
import { hydrateLocaleIfUnset } from "./LanguageContext";

interface AuthContextType {
  user: UserProfileMe | null;
  workspaces: WorkspaceSummary[];
  token: string | null;
  isLoading: boolean;
  authNotice: string;
  clearAuthNotice: () => void;
  login: (
    email: string,
    password: string,
  ) => Promise<{ success: boolean; error?: string; role?: string; profileComplete?: boolean }>;
  switchDaycare: (
    daycareId: number,
    password?: string,
  ) => Promise<{ success: boolean; error?: string; passwordRequired?: boolean }>;
  logout: (notice?: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  enablePreview: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to extract detailed error messages from backend response
const extractErrorMessage = (err: any): string => {
  if (err.response?.data?.fields && Array.isArray(err.response.data.fields) && err.response.data.fields.length > 0) {
    return err.response.data.fields.map((f: any) => f.message).join(". ");
  }
  return translateApiError(err, DICTIONARIES[getActiveLocale()] || DICTIONARIES.en);
};

// Default mock parent for development preview matching Figma ("Hana Tesfaye")
export const DEFAULT_PREVIEW_USER: UserProfileMe = {
  id: 24,
  name: "Hana Tesfaye",
  email: "hana.tesfaye@example.com",
  phone: "+251 91 123 4567",
  role: "parent",
  role_id: 3,
  status: "active",
  created_at: "2026-08-15T08:30:00.000Z",
  linked_children: [
    {
      id: 1,
      full_name: "Liya Hana",
      dob: "2022-05-12",
      gender: "female",
      enrollment_status: "active",
      relationship: "Mother",
      group_name: "Sunflower Group",
    },
  ],
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<UserProfileMe | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authNotice, setAuthNotice] = useState<string>("");
  const generation = useRef(0);
  const signingIn = useRef(false);
  const clearAuthNotice = () => setAuthNotice("");

  useEffect(() => {
    if (Platform.OS !== 'web') {
      void requestNotificationPermissionsOnLaunch();
    }
  }, []);

  useEffect(() => {
    if (!token || !user?.daycare_id || !user.id) return;
    const identity=`${user.daycare_id}:${user.id}:${token}`;
    void setupNotifications(true,identity);
    const listener=AppState.addEventListener('change',state=>{if(state==='active') void setupNotifications(false,identity);});
    return ()=>listener.remove();
  }, [token, user?.id, user?.daycare_id]);

  useEffect(() => onSessionExpired(() => {
    void unregisterNotifications();
    if (!signingIn.current) {
      generation.current++;
    }
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }), []);

  const refreshUser = async () => {
    const requestGeneration = generation.current;
    try {
      const response = await apiClient.get<{ user: UserProfileMe }>("/auth/me");
      if (requestGeneration !== generation.current) return;
      if (response.data?.user) {
        setUser(response.data.user);
        await tokenStorage.setUser(response.data.user);
      }
    } catch (error) {
      if (requestGeneration !== generation.current) return;
      // The response interceptor invalidates an authenticated session on 401.
      // A network failure or server error must not silently sign the user out.
      throw error;
    }
  };

  useEffect(() => {
    const initializeAuth = async () => {
      const requestGeneration = generation.current;
      let hydratedFromCache = false;
      try {
        const [savedToken, cachedUser] = await Promise.all([
          tokenStorage.getToken(),
          tokenStorage.getUser(),
        ]);
        if (requestGeneration !== generation.current) return;
        if (savedToken) {
          setToken(savedToken);
          if (cachedUser && cachedUser.role === "parent") {
            hydratedFromCache = true;
            void hydrateLocaleIfUnset(cachedUser.preferred_language);
            setUser(cachedUser);
            setIsLoading(false);
          }
          const response = await apiClient.get<{ user: UserProfileMe }>("/auth/me");
          if (requestGeneration !== generation.current) return;
          if (response.data?.user) {
            const fetchedUser = response.data.user;
            if (fetchedUser.role === "super_admin") {
              if (Platform.OS === "web" && typeof window !== "undefined") {
                if (!window.localStorage.getItem("ankelba_operator_token")) {
                  window.localStorage.setItem("ankelba_operator_token", savedToken);
                }
              }
              await tokenStorage.clearToken();
              setToken(null);
              setUser(null);
            } else if (fetchedUser.role !== "parent" && Platform.OS === "web") {
              if (typeof window !== "undefined") {
                if (!window.localStorage.getItem("ankelba_portal_token")) {
                  window.localStorage.setItem("ankelba_portal_token", savedToken);
                }
              }
              await tokenStorage.clearToken();
              setToken(null);
              setUser(null);
            } else {
              void hydrateLocaleIfUnset((fetchedUser as UserProfileMe).preferred_language);
              await tokenStorage.setUser(fetchedUser);
              setUser(fetchedUser);
            }
          } else {
            setUser(null);
          }
        } else {
          setUser(null);
        }
      } catch (err: any) {
        if (requestGeneration !== generation.current) return;
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          await tokenStorage.clearToken();
          setToken(null);
          setUser(null);
        } else {
          // Transient offline/timeout/server wake-up errors must not wipe saved mobile credentials.
          console.warn("Auth initialization deferred due to network/server error", err);
        }
      } finally {
        if (requestGeneration === generation.current && !hydratedFromCache) {
          setIsLoading(false);
        }
      }
    };

    initializeAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const requestGeneration = ++generation.current;
    signingIn.current = true;
    setAuthNotice("");
    try {
      const response = await apiClient.post<AuthResponse>("/auth/login", {
        email,
        password,
      });
      const { token: receivedToken, user: receivedUser } = response.data;
      if (requestGeneration !== generation.current) return { success: false, error: "Sign-in was cancelled." };

      if (receivedUser.role === "super_admin") {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.localStorage.setItem("ankelba_operator_token", receivedToken);
        }
        await tokenStorage.clearToken();
        setIsLoading(false);
        return {
          success: true,
          role: receivedUser.role,
          profileComplete: (receivedUser as UserProfileMe).profile_complete,
        };
      }

      if (Platform.OS === "web" && (receivedUser.role === "admin" || receivedUser.role === "caregiver")) {
        if (typeof window !== "undefined") {
          window.localStorage.setItem("ankelba_portal_token", receivedToken);
        }
        await tokenStorage.clearToken();
        setIsLoading(false);
        return {
          success: true,
          role: receivedUser.role,
          profileComplete: (receivedUser as UserProfileMe).profile_complete,
        };
      }

      await Promise.all([
        tokenStorage.setToken(receivedToken),
        tokenStorage.setUser(receivedUser as UserProfileMe),
      ]);
      if (requestGeneration !== generation.current) return { success: false, error: "Sign-in was cancelled." };
      void hydrateLocaleIfUnset(receivedUser.preferred_language);
      setToken(receivedToken);
      setUser(receivedUser as UserProfileMe);
      setIsLoading(false);
      return {
        success: true,
        role: receivedUser.role,
        profileComplete: (receivedUser as UserProfileMe).profile_complete,
      };
    } catch (err: any) {
      if (requestGeneration !== generation.current) return { success: false, error: "Sign-in was cancelled." };
      const errorMsg = extractErrorMessage(err);
      return { success: false, error: errorMsg };
    } finally {
      if (requestGeneration === generation.current) {
        signingIn.current = false;
      }
    }
  };

  const logout = async (notice?: string) => {
    const requestGeneration = ++generation.current;
    setIsLoading(true);
    try {
      await unregisterNotifications();
      await apiClient.post("/auth/logout").catch(() => {});
    } finally {
      if (requestGeneration !== generation.current) return;
      await tokenStorage.clearToken();
      setToken(null);
      setUser(null);
      if (typeof notice === "string" && notice) {
        setAuthNotice(notice);
      }
      setIsLoading(false);
    }
  };

  const switchDaycare = async (daycareId: number, password?: string) => {
    const requestGeneration = ++generation.current;
    setAuthNotice("");
    try {
      const response = await apiClient.post<AuthResponse>("/auth/switch-daycare", {
        daycare_id: daycareId,
        ...(password ? { password } : {}),
      });
      const { token: receivedToken, user: receivedUser } = response.data;
      if (requestGeneration !== generation.current) {
        return { success: false, error: "Workspace switch was cancelled." };
      }
      await Promise.all([
        tokenStorage.setToken(receivedToken),
        tokenStorage.setUser(receivedUser as UserProfileMe),
      ]);
      if (requestGeneration !== generation.current) {
        return { success: false, error: "Workspace switch was cancelled." };
      }
      void hydrateLocaleIfUnset(receivedUser.preferred_language);
      setToken(receivedToken);
      setUser(receivedUser as UserProfileMe);
      return { success: true };
    } catch (err: any) {
      if (requestGeneration !== generation.current) {
        return { success: false, error: "Workspace switch was cancelled." };
      }
      const code = err?.response?.data?.code;
      const passwordRequired = err?.response?.status === 409 && code === "PASSWORD_CONFIRMATION_REQUIRED";
      return {
        success: false,
        passwordRequired,
        error: extractErrorMessage(err),
      };
    }
  };

  const enablePreview = () => {
    if (!__DEV__) return;
    generation.current++;
    setUser(DEFAULT_PREVIEW_USER);
  };

  const workspaces: WorkspaceSummary[] = Array.isArray(user?.workspaces)
    ? user.workspaces
    : user?.daycare_id && user?.daycare_name
      ? [{
          user_id: user.id,
          daycare_id: user.daycare_id,
          daycare_name: user.daycare_name,
          daycare_logo_url: user.daycare_logo_url || null,
          current: true,
        }]
      : [];

  return (
    <AuthContext.Provider
      value={{ user, workspaces, token, isLoading, authNotice, clearAuthNotice, login, switchDaycare, logout, refreshUser, enablePreview }}
    >
      <React.Fragment key={user ? `${user.id}:${user.daycare_id}:${user.role}` : "signed-out"}>
        <PackageFeaturesProvider enabled={!!token&&!!user?.daycare_id} actorKey={user?`${user.id}:${user.daycare_id}:${user.role}`:"signed-out"}>{children}</PackageFeaturesProvider>
      </React.Fragment>
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
