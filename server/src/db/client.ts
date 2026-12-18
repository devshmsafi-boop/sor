import { apiKey, bearerFor, dbConfig, isDbConfigured } from "./config";
import { DbError, mapPostgrestError } from "./errors";
import { assertWritesAllowed } from "./guard";

/**
 * Minimal PostgREST client (no additional dependency).
 *
 * - `authMode = forward` (default): the caller's JWT (when present) is
 *   forwarded, so RLS applies exactly as for the field/admin apps. Without a
 *   JWT the anon key is used: RLS still applies, the caller just has fewer
 *   rights.
 * - `authMode = service`: only when explicitly enabled — RLS is bypassed by
 *   the service role. Never enabled by default.
 *
 * No secret ever leaves the server: the browser only sees `/api` responses.
 */

export type FilterOp = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "is";

export type Filters = Record<string, { op: FilterOp; value: string | number | boolean | null | (string | number)[] }>;

export interface SelectOptions {
  select: string;
  filters?: Filters;
  order?: string;
  limit?: number;
  single?: boolean;
}

const enc = encodeURIComponent;



function buildQuery(opts: SelectOptions): string {
  const params = new URLSearchParams();
  params.set("select", opts.select);
  for (const [column, filter] of Object.entries(opts.filters ?? {})) {
    let value: string;
    if (filter.op === "in") {
      value = `in.(${(filter.value as (string | number)[]).map((v) => `${v}`).join(",")})`;
    } else if (filter.op === "is") {
      value = `is.${filter.value === null ? "null" : filter.value}`;
    } else {
      value = `${filter.op}.${filter.value}`;
    }
    params.set(column, value);
  }
  if (opts.order) params.set("order", opts.order);
  if (typeof opts.limit === "number") params.set("limit", String(opts.limit));
  return params.toString();
}

export class PostgrestClient {
  constructor(
    private readonly userToken?: string | null,
    private readonly adminAuthenticated = false,
    private readonly allowPublicForm6Insert = false,
    private readonly allowPublicSorInsert = false
  ) {}

  private async request<T>(
    table: string,
    method: "GET" | "POST" | "PATCH" | "DELETE",
    query: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const isAllowedPublicInsert =
      method === "POST" &&
      ((this.allowPublicForm6Insert && table === "form6_submissions") ||
        (this.allowPublicSorInsert && table === "sor_observations"));
    if (!isAllowedPublicInsert) assertWritesAllowed(method);
    if (!isDbConfigured()) {
      throw new DbError(
        "DB_NOT_CONFIGURED",
        "Base de données non configurée : SUPABASE_URL et la clé d'API sont absentes.",
        503
      );
    }
    const url = `${dbConfig.url}${dbConfig.restPath}/${table}${query ? `?${query}` : ""}`;
    const useServiceRole = this.adminAuthenticated && dbConfig.authMode === "service" && dbConfig.allowServiceRole;
    const headers: Record<string, string> = {
      apikey: useServiceRole ? dbConfig.serviceRoleKey : apiKey(),
      Authorization: `Bearer ${useServiceRole ? dbConfig.serviceRoleKey : bearerFor(this.userToken)}`,
      Accept: "application/json",
      "Accept-Profile": dbConfig.schema,
      ...extraHeaders,
    };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method === "POST" || method === "PATCH") headers["Content-Profile"] = dbConfig.schema;

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(dbConfig.timeoutMs),
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new DbError("DB_UNAVAILABLE", `Base de données injoignable : ${reason}`, 503);
    }

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!response.ok) throw mapPostgrestError(response.status, parsed);
    return parsed as T;
  }

  async select<T>(table: string, opts: SelectOptions): Promise<T[]> {
    const rows = await this.request<T[] | T>(table, "GET", buildQuery(opts));
    if (opts.single) {
      const single = Array.isArray(rows) ? rows[0] : rows;
      if (!single) throw new DbError("DB_UPSTREAM_ERROR", `Aucune ligne retournée pour ${table}.`, 502);
      return [single];
    }
    return Array.isArray(rows) ? rows : [];
  }

  async insert<T>(table: string, rows: Record<string, unknown> | Record<string, unknown>[]): Promise<T[]> {
    const result = await this.request<T[]>(table, "POST", "", rows, {
      Prefer: "return=representation",
    });
    return Array.isArray(result) ? result : [];
  }

  async insertMinimal(table: string, row: Record<string, unknown>): Promise<void> {
    await this.request<null>(table, "POST", "", row, { Prefer: "return=minimal" });
  }

  async update<T>(table: string, filters: Filters, patch: Record<string, unknown>): Promise<T[]> {
    const result = await this.request<T[]>(table, "PATCH", buildQuery({ select: "*", filters }), patch, {
      Prefer: "return=representation",
    });
    return Array.isArray(result) ? result : [];
  }

  /** DELETE — non utilisé par SOR-AB aujourd'hui, mais gardé par le verrou. */
  async delete<T>(table: string, filters: Filters): Promise<T[]> {
    const result = await this.request<T[]>(table, "DELETE", buildQuery({ select: "*", filters }), undefined, {
      Prefer: "return=representation",
    });
    return Array.isArray(result) ? result : [];
  }

  /**
   * Appel RPC PostgREST (`POST /rest/v1/rpc/<fn>`). Aucune fonction n'est
   * appelée par SOR-AB aujourd'hui : la méthode existe pour que le seul chemin
   * RPC soit couvert par le verrou, sans fetch artisanal ailleurs.
   */
  async rpc<T>(fnName: string, args: Record<string, unknown> = {}): Promise<T> {
    return this.request<T>(`rpc/${fnName}`, "POST", "", args);
  }

  /** Upsert used for `assessment_scores` (unique assessment_id + criterion_id). */
  async upsert<T>(table: string, rows: Record<string, unknown>[], onConflict?: string): Promise<T[]> {
    if (rows.length === 0) return [];
    const query = onConflict ? `on_conflict=${enc(onConflict)}` : "";
    const result = await this.request<T[]>(table, "POST", query, rows, {
      Prefer: "return=representation,resolution=merge-duplicates",
    });
    return Array.isArray(result) ? result : [];
  }
}

export function dbFor(
  userToken?: string | null,
  adminAuthenticated = false,
  allowPublicForm6Insert = false,
  allowPublicSorInsert = false
): PostgrestClient {
  return new PostgrestClient(userToken, adminAuthenticated, allowPublicForm6Insert, allowPublicSorInsert);
}

/** Bearer token of the incoming request, if any (forwarded to PostgREST). */
export function userTokenFrom(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}
