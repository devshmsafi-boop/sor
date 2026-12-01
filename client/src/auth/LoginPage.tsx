import React, { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Hexagon, Lock, Mail } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { Button, Field, Input } from "../components/ui/primitives";

export default function LoginPage() {
  const { status, authError, signIn } = useAuth();
  const location = useLocation() as { state?: { from?: Location } };
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (status === "authenticated") {
    const redirectTo = location.state?.from?.pathname ?? "/admin";
    return <Navigate to={redirectTo} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (!email.trim() || !password) {
      setLocalError("Adresse e-mail et mot de passe requis.");
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } finally {
      setSubmitting(false);
    }
  }

  const errorMessage = localError ?? authError;

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex flex-col items-center gap-2.5 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-[11px] bg-[#12784f] ring-1 ring-inset ring-white/20 shadow-[0_2px_8px_rgba(0,0,0,0.25)]">
            <Hexagon className="h-6 w-6 text-[#f7d574]" strokeWidth={2.3} />
          </span>
          <div>
            <p className="text-[15px] font-semibold text-ink">SOR-AB — Back-office</p>
            <p className="text-[12.5px] text-ink2">Connexion réservée aux administrateurs</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-3.5 px-5 py-5">
          {status === "not_configured" && (
            <div className="rounded-[10px] border border-bad/40 bg-bad/10 px-3 py-2 text-[12px] text-bad">
              Authentification non configurée sur ce déploiement (VITE_SUPABASE_URL /
              VITE_SUPABASE_ANON_KEY manquantes).
            </div>
          )}

          <Field label="Adresse e-mail" required>
            <Input
              type="email"
              autoComplete="username"
              icon={<Mail className="h-4 w-4" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="prenom.nom@shm-ecos.ma"
              disabled={status === "not_configured" || submitting}
            />
          </Field>

          <Field label="Mot de passe" required>
            <Input
              type="password"
              autoComplete="current-password"
              icon={<Lock className="h-4 w-4" />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={status === "not_configured" || submitting}
            />
          </Field>

          {errorMessage && (
            <p className="text-[12px] leading-4 text-bad" role="alert">
              {errorMessage}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={status === "not_configured" || submitting}
          >
            {submitting ? "Connexion…" : "Se connecter"}
          </Button>
        </form>

        <p className="mt-4 text-center text-[11.5px] text-ink3">
          Accès réservé aux comptes créés par un administrateur. Aucun compte de démonstration.
        </p>
      </div>
    </div>
  );
}
