import { randomUUID } from "node:crypto";
import { z } from "zod";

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

const uploadSchema = z.object({
  periodeDebut: z.string().date(),
  pdfBase64: z.string().max(7_000_000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});
const uploadWindows = new Map<string, { count: number; resetAt: number }>();

function response(statusCode: number, data: unknown): NetlifyResponse {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(statusCode < 400 ? { data } : { error: data }),
  };
}

function allowUpload(ip: string): boolean {
  const now = Date.now();
  const current = uploadWindows.get(ip);
  if (current && current.resetAt > now) {
    if (current.count >= 10) return false;
    current.count += 1;
  } else {
    uploadWindows.set(ip, { count: 1, resetAt: now + 60 * 60 * 1000 });
  }
  return true;
}

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  if (event.httpMethod !== "POST") return response(405, { code: "METHOD_NOT_ALLOWED", message: "Méthode non autorisée." });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return response(503, { code: "STORAGE_NOT_CONFIGURED", message: "Supabase Storage n'est pas configuré." });
  }

  let body: unknown;
  try {
    body = JSON.parse(event.body ?? "");
  } catch {
    return response(400, { code: "INVALID_JSON", message: "Requête invalide." });
  }

  const parsed = uploadSchema.safeParse(body);
  if (!parsed.success) return response(422, { code: "INVALID_PDF", message: "Fichier PDF invalide." });

  const pdf = Buffer.from(parsed.data.pdfBase64, "base64");
  if (
    pdf.length > 5 * 1024 * 1024 ||
    pdf.toString("base64") !== parsed.data.pdfBase64 ||
    pdf.subarray(0, 5).toString() !== "%PDF-"
  ) {
    return response(422, { code: "INVALID_PDF", message: "Le fichier doit être un PDF de 5 Mo maximum." });
  }

  const ip = event.headers["x-nf-client-connection-ip"] ?? "unknown";
  if (!allowUpload(ip)) return response(429, { code: "UPLOAD_RATE_LIMIT", message: "Limite d'archivage atteinte." });

  const projectUrl = process.env.SUPABASE_URL.replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const objectPath = `formulaire-n6/${parsed.data.periodeDebut}-${randomUUID()}.pdf`;
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");

  try {
    const upload = await fetch(`${projectUrl}/storage/v1/object/PDF/${encodedPath}`, {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/pdf",
        "x-upsert": "false",
      },
      body: Uint8Array.from(pdf).buffer as ArrayBuffer,
      signal: AbortSignal.timeout(15000),
    });
    if (!upload.ok) return response(502, { code: "PDF_STORAGE_ERROR", message: `Supabase Storage a refusé le PDF (HTTP ${upload.status}).` });
    return response(201, { objectPath });
  } catch {
    return response(502, { code: "PDF_STORAGE_ERROR", message: "Impossible de joindre Supabase Storage." });
  }
}
