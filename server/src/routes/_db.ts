import type { Request } from "express";
import { dbFor, userTokenFrom } from "../db/client";

/**
 * Client PostgREST lié à la requête entrante : le JWT de l'utilisateur est
 * transmis tel quel, donc les politiques RLS s'appliquent exactement comme
 * pour les applications terrain et administration.
 */
export function dbFrom(req: Request) {
  const adminAuthenticated = Boolean((req as Request & { adminAuthenticated?: boolean }).adminAuthenticated);
  return dbFor(userTokenFrom(req.headers.authorization), adminAuthenticated);
}

export function dbPublicFrom(allowForm6Insert = false) {
  return dbFor(null, false, allowForm6Insert);
}

export function dbPublicSorWriter() {
  return dbFor(null, false, false, true);
}
