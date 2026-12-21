import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";

/**
 * Protège les routes `/admin/*`.
 *
 * - `loading`       : écran d'attente neutre, pas de contenu admin affiché.
 * - `anonymous`      : redirection vers /admin/login (on mémorise la page visée).
 * - `authenticated`   : on affiche les enfants (ici l'AppShell + AppProvider admin).
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-[13px] text-ink3">
        Vérification de la session…
      </div>
    );
  }

  if (status === "anonymous") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}
