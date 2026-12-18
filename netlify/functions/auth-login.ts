interface NetlifyEvent {
  httpMethod: string;
  body: string | null;
  headers: Record<string, string | undefined>;
}

interface NetlifyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

// Verrou simple (pas une mesure de sécurité) : code fixe connu des seuls admins du dashboard.
const DASHBOARD_PIN = "101025";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8h
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGINS = 5;
const failures = new Map<string, { count: number; resetAt: number }>();

function response(statusCode: number, data: unknown): NetlifyResponse {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(statusCode < 400 ? { data } : { error: data }),
  };
}

// Jeton simple : horodatage d'expiration encodé, vérifiable sans base de données ni état partagé.
function issueToken(): string {
  const payload = JSON.stringify({ exp: Date.now() + SESSION_TTL_MS });
  return Buffer.from(payload).toString("base64url");
}

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  if (event.httpMethod !== "POST") {
    return response(405, { code: "METHOD_NOT_ALLOWED", message: "Méthode non autorisée." });
  }

  let body: unknown;
  try {
    body = JSON.parse(event.body ?? "");
  } catch {
    return response(400, { code: "INVALID_JSON", message: "Requête invalide." });
  }

  const pin = (body as { pin?: unknown })?.pin;
  if (typeof pin !== "string" || !/^\d{6}$/.test(pin)) {
    return response(422, { code: "VALIDATION_ERROR", message: "Le code PIN doit contenir 6 chiffres." });
  }

  const ip = event.headers["x-nf-client-connection-ip"] ?? "unknown";
  const now = Date.now();
  const failed = failures.get(ip);
  if (failed && failed.resetAt > now && failed.count >= MAX_FAILED_LOGINS) {
    return response(401, { code: "INVALID_PIN", message: "Code PIN invalide ou trop de tentatives." });
  }

  if (pin !== DASHBOARD_PIN) {
    const next = failed && failed.resetAt > now ? failed : { count: 0, resetAt: now + LOGIN_WINDOW_MS };
    failures.set(ip, { ...next, count: next.count + 1 });
    return response(401, { code: "INVALID_PIN", message: "Code PIN invalide ou trop de tentatives." });
  }

  failures.delete(ip);
  return response(200, { token: issueToken() });
}
