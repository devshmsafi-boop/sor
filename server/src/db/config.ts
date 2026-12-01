/**
 * Database configuration — server-side only.
 *
 * The frontend never receives any of these values: the browser only talks to
 * `/api`. See `docs/DATABASE-MAPPING.md` for the deployment contract.
 */
const trim = (v: string | undefined) => (v ?? "").trim();

export type DbAuthMode = "forward" | "service";

function parseAuthMode(value: string): DbAuthMode {
  return value === "service" ? "service" : "forward";
}

export const dbConfig = {
  /** Supabase project URL, e.g. https://abcdefgh.supabase.co */
  url: trim(process.env.SUPABASE_URL).replace(/\/+$/, ""),
  /** Public anon key — safe for the server, never sent to the client. */
  anonKey: trim(process.env.SUPABASE_ANON_KEY),
  /**
   * Service role key. Only used when DB_AUTH_MODE=service AND
   * DB_ALLOW_SERVICE_ROLE=true, i.e. when the deployment explicitly decides
   * to bypass RLS. RLS stays active by default.
   */
  serviceRoleKey: trim(process.env.SUPABASE_SERVICE_ROLE_KEY),
  authMode: parseAuthMode(trim(process.env.DB_AUTH_MODE) || "forward"),
  allowServiceRole: trim(process.env.DB_ALLOW_SERVICE_ROLE) === "true",
  schema: trim(process.env.DB_SCHEMA) || "public",
  timeoutMs: Number(trim(process.env.DB_TIMEOUT_MS) || 8000),
  /**
   * Verrou d'écriture. `true` par défaut : aucune requête POST/PATCH ne peut
   * atteindre la base tant que la compatibilité du schéma n'a pas été validée.
   * Passer à `false` uniquement après diagnostic et accord explicite.
   */
  readOnly: parseReadOnly(process.env.DB_READ_ONLY),
  /** PostgREST path prefix (Supabase default). */
  restPath: trim(process.env.DB_REST_PATH) || "/rest/v1",
};

/**
 * Verrou d'écriture — fail-safe.
 *
 * Seule la valeur exacte `false` (insensible à la casse et aux espaces) lève le
 * verrou. Toute autre valeur — absente, vide, `0`, `no`, `off`, `flase`,
 * `oui`… — laisse SOR-AB en lecture seule. Un déploiement mal configuré ne
 * peut donc pas écrire par accident dans la base.
 */
export function parseReadOnly(value: string | undefined | null): boolean {
  return (value ?? "").trim().toLowerCase() !== "false";
}

export function isDbConfigured(): boolean {
  if (!dbConfig.url) return false;
  if (dbConfig.authMode === "service") return Boolean(dbConfig.serviceRoleKey) && dbConfig.allowServiceRole;
  return Boolean(dbConfig.anonKey);
}

/** Key used for the `apikey` header (always anon — the JWT decides the role). */
export function apiKey(): string {
  return dbConfig.anonKey || dbConfig.serviceRoleKey;
}

/** Bearer token for a request: forwarded end-user JWT, or explicit service role. */
export function bearerFor(userToken?: string | null): string {
  if (dbConfig.authMode === "service") return dbConfig.serviceRoleKey || apiKey();
  return userToken && userToken.length > 0 ? userToken : dbConfig.anonKey || dbConfig.serviceRoleKey;
}
