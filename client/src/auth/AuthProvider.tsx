import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ADMIN_SESSION_STORAGE_KEY, api, ApiError } from "../api/client";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  status: AuthStatus;
  authError: string | null;
  signIn: (pin: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const token = sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!token) {
      setStatus("anonymous");
      return;
    }
    let active = true;
    api.adminSession().then(
      () => active && setStatus("authenticated"),
      () => {
        sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
        if (active) setStatus("anonymous");
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (pin: string) => {
    setAuthError(null);
    try {
      const { token } = await api.adminLogin(pin);
      sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, token);
      setStatus("authenticated");
      return true;
    } catch (error) {
      setAuthError(error instanceof ApiError ? error.userMessage : "Connexion impossible.");
      return false;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.adminLogout();
    } finally {
      sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      setStatus("anonymous");
    }
  }, []);

  const value = useMemo(() => ({ status, authError, signIn, signOut }), [status, authError, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé à l'intérieur d'un <AuthProvider>.");
  return ctx;
}
