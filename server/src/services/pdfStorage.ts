import { randomUUID } from "node:crypto";

const STORAGE_BUCKET = "PDF";

export async function createSignedReportPdfUrl(objectPath: string): Promise<string> {
  const projectUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectUrl || !serviceRoleKey) throw new Error("Supabase Storage n’est pas configuré côté serveur.");
  if (!objectPath.startsWith("formulaire-n6/") && !objectPath.startsWith("rapport-journalier/") && !objectPath.startsWith("sor/")) throw new Error("Chemin PDF invalide.");

  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${projectUrl}/storage/v1/object/sign/${STORAGE_BUCKET}/${encodedPath}`, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ expiresIn: 3600 }),
    signal: AbortSignal.timeout(10000),
  });
  const payload = await response.json().catch(() => null) as { signedURL?: string } | null;
  if (!response.ok || !payload?.signedURL) throw new Error(`Supabase Storage n’a pas fourni de lien PDF (HTTP ${response.status}).`);
  if (/^https?:\/\//i.test(payload.signedURL)) return payload.signedURL;
  const path = payload.signedURL.startsWith("/") ? payload.signedURL : `/${payload.signedURL}`;
  return `${projectUrl}/storage/v1${path.startsWith("/storage/v1/") ? path.slice("/storage/v1".length) : path}`;
}

export async function uploadSorPdf(pdf: Buffer, reportDate: string): Promise<string> {
  const projectUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectUrl || !serviceRoleKey) throw new Error("Supabase Storage n’est pas configuré côté serveur.");

  const objectPath = `sor/${reportDate}-${randomUUID()}.pdf`;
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

  if (!response.ok) throw new Error(`Supabase Storage a refusé le PDF SOR (HTTP ${response.status}).`);
  return objectPath;
}

export async function uploadForm6Pdf(pdf: Buffer, periodStart: string): Promise<string> {
  const projectUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectUrl || !serviceRoleKey) throw new Error("Supabase Storage n’est pas configuré côté serveur.");

  const objectPath = `rapport-journalier/${periodStart}-${randomUUID()}.pdf`;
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
