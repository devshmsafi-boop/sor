import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Client Supabase Auth côté navigateur.
 *
 * Même règle que le reste du projet : aucune valeur par défaut. Si
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY ne sont pas renseignées, on ne
 * fabrique pas de client factice — on expose explicitement `null` et
 * `isSupabaseConfigured = false`, et l'UI (LoginPage, AuthProvider) affiche
 * un état d'erreur clair plutôt qu'un plantage silencieux ou un mode démo.
 */

const SUPABASE_URL = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim();
const SUPABASE_ANON_KEY = (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL as string, SUPABASE_ANON_KEY as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

if (!isSupabaseConfigured && (import.meta.env?.DEV as boolean | undefined)) {
  // Avertissement dev uniquement — jamais une donnée affichée à l'utilisateur.
  // eslint-disable-next-line no-console
  console.warn(
    "[sor-ab] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY absentes : l'authentification admin est désactivée."
  );
}
