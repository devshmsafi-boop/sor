import { randomUUID } from "node:crypto";

const STORAGE_BUCKET = "PDF";

export async function uploadForm6Pdf(pdf: Buffer, periodStart: string): Promise<string> {
  const projectUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectUrl || !serviceRoleKey) throw new Error("Supabase Storage n’est pas configuré côté serveur.");

  const objectPath = `formulaire-n6/${periodStart}-${randomUUID()}.pdf`;
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${projectUrl}/storage/v1/object/${STORAGE_BUCKET}/${encodedPath}`, {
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

  if (!response.ok) throw new Error(`Supabase Storage a refusé le PDF (HTTP ${response.status}).`);
  return objectPath;
}
