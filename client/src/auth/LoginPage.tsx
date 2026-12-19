import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Hexagon, Lock } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { Button, Field, Input } from "../components/ui/primitives";

export default function LoginPage() {
  const { status, authError, signIn } = useAuth();
  const location = useLocation();
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (status === "authenticated") {
    const redirectTo = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/admin";
    return <Navigate to={redirectTo} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await signIn(pin);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex flex-col items-center gap-2.5 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-[11px] bg-[#12784f] ring-1 ring-inset ring-white/20 shadow-[0_2px_8px_rgba(0,0,0,0.25)]">
            <Hexagon className="h-6 w-6 text-[#f7d574]" strokeWidth={2.3} />
          </span>
          <div>
            <p className="text-[15px] font-semibold text-ink">SOR-AB — Back-office</p>
            <p className="text-[12.5px] text-ink2">Accès administrateur par code PIN</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-3.5 px-5 py-5">
          <Field label="Code PIN" required>
            <Input
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              pattern="[0-9]{6}"
              maxLength={6}
              icon={<Lock className="h-4 w-4" />}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
              disabled={submitting || status === "loading"}
              required
            />
          </Field>

          {authError && (
            <p className="text-[12px] leading-4 text-bad" role="alert">
              {authError}
            </p>
          )}

          <Button type="submit" variant="primary" className="w-full" disabled={submitting || status === "loading" || pin.length !== 6}>
            {submitting ? "Connexion…" : "Se connecter"}
          </Button>
        </form>

        <p className="mt-4 text-center text-[11.5px] text-ink3">Accès réservé aux administrateurs.</p>
      </div>
    </div>
  );
}
