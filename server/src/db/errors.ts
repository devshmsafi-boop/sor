export type DbErrorCode =
  | "DB_NOT_CONFIGURED"
  | "DB_UNAVAILABLE"
  | "DB_FORBIDDEN"
  | "DB_READ_ONLY"
  | "DB_SCHEMA_MISMATCH"
  | "DB_CONSTRAINT_VIOLATION"
  | "DB_UPSTREAM_ERROR";

/**
 * A database failure is never masked by demo data. The route layer turns this
 * into an explicit API error so the UI can state "data unavailable" instead of
 * pretending the dataset is empty.
 */
export class DbError extends Error {
  readonly code: DbErrorCode;
  readonly httpStatus: number;
  readonly details?: unknown;

  constructor(code: DbErrorCode, message: string, httpStatus: number, details?: unknown) {
    super(message);
    this.name = "DbError";
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

export function isDbError(err: unknown): err is DbError {
  return err instanceof DbError;
}

/** PostgREST / PostgreSQL error codes that mean "the schema is not what we expect". */
const SCHEMA_CODES = new Set([
  "42P01", // undefined_table
  "42703", // undefined_column
  "PGRST204", // column not found in schema cache
  "PGRST205", // table not found in schema cache
]);

export function mapPostgrestError(status: number, body: unknown): DbError {
  const payload = (body ?? {}) as { code?: string; message?: string; details?: string; hint?: string };
  const code = payload.code ?? "";
  const message = payload.message ?? `Erreur PostgREST (${status}).`;
  const details = { code, details: payload.details, hint: payload.hint };

  if (status === 401) {
    return new DbError("DB_FORBIDDEN", "Accès refusé par la base (authentification requise).", 401, details);
  }
  if (status === 403 || code === "42501") {
    return new DbError("DB_FORBIDDEN", "Accès refusé par les politiques RLS pour cet utilisateur.", 403, details);
  }
  if (SCHEMA_CODES.has(code)) {
    return new DbError(
      "DB_SCHEMA_MISMATCH",
      `Schéma incompatible : ${message}`,
      502,
      details
    );
  }
  if (code === "23505" || code === "23514" || code === "23503" || code === "23502") {
    return new DbError("DB_CONSTRAINT_VIOLATION", message, 422, details);
  }
  return new DbError("DB_UPSTREAM_ERROR", message, 502, details);
}
