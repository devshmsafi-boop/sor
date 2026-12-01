import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";

/**
 * Protège les routes `/admin/*`.
 *
 * - `loading`       : écran d'attente neutre, pas de contenu admin affiché.
 * - `anonymous`      : redirection vers /admin/login (on mémorise la page visée).
 * - `not_configured` : l'auth Supabase n'est pas branchée côté serveur/env ;
 *                       on le dit explicitement plutôt que de laisser passer.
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

  if (status === "not_configured") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-4 text-center">
        <div className="max-w-md rounded-xl border border-bad/40 bg-bad/10 p-6 text-[13px] text-bad">
          <p className="font-semibold">Authentification non configurée</p>
          <p className="mt-1.5 text-ink2">
            VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY doivent être renseignées pour accéder au back-office.
          </p>
        </div>
      </div>
    );
  }

  if (status === "anonymous") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}
