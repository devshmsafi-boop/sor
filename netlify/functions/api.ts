import express from "express";
import cors from "cors";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { apiErrorHandler, apiRouter } from "../../server/src/routes";

interface NetlifyEvent {
  httpMethod: string;
  path: string;
  rawQuery?: string;
  queryStringParameters?: Record<string, string | undefined> | null;
  body: string | null;
  isBase64Encoded?: boolean;
  headers: Record<string, string | undefined>;
}

let serverPromise: Promise<number> | null = null;

function start(): Promise<number> {
  serverPromise ??= new Promise<number>((resolve, reject) => {
    const app = express();
    app.disable("x-powered-by");
    app.use(cors({ origin: process.env.CORS_ORIGIN ?? "*" }));
    app.use(express.json({ limit: "8mb" }));
    app.use("/api", apiRouter);
    app.use(apiErrorHandler);
    const server: Server = app.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port));
    server.on("error", reject);
  });
  return serverPromise;
}

const SKIP_HEADERS = new Set(["host", "content-length", "connection", "accept-encoding"]);

export async function handler(event: NetlifyEvent) {
  const port = await start();
  const sub = event.path.replace(/^\/(\.netlify\/functions\/api|api)/, "");
  const query =
    event.rawQuery ?? new URLSearchParams(event.queryStringParameters as Record<string, string> | undefined).toString();
  const url = `http://127.0.0.1:${port}/api${sub}${query ? `?${query}` : ""}`;

  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(event.headers)) if (v && !SKIP_HEADERS.has(k.toLowerCase())) headers[k] = v;

  const hasBody = event.body != null && !["GET", "HEAD"].includes(event.httpMethod);
  const upstream = await fetch(url, {
    method: event.httpMethod,
    headers,
    body: hasBody ? (event.isBase64Encoded ? Buffer.from(event.body!, "base64") : event.body!) : undefined,
  });

  return {
    statusCode: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
    body: await upstream.text(),
  };
}
