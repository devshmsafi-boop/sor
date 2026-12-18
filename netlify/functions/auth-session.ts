import { isStatelessTokenValid } from "../../server/src/lib/statelessToken";
interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
}

interface NetlifyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

function response(statusCode: number, data: unknown): NetlifyResponse {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(statusCode < 400 ? { data } : { error: data }),
  };
}

function bearerToken(header: string | undefined): string | null {
  const match = /^Bearer\s+(.+)$/i.exec(header ?? "");
  return match?.[1]?.trim() ?? null;
}

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  const token = bearerToken(event.headers.authorization);
  return isStatelessTokenValid(token)
    ? response(200, { authenticated: true })
    : response(401, { code: "ADMIN_AUTH_REQUIRED", message: "Session expirée." });
}
