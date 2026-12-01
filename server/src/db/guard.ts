import { dbConfig } from "./config";
import { DbError } from "./errors";

/**
 * Verbes sans effet d'écriture. Tout le reste est refusé en lecture seule.
 */
const READ_SAFE_VERBS = new Set(["GET", "HEAD", "OPTIONS"]);

export function isReadOnly(): boolean {
  return dbConfig.readOnly;
}

/**
 * Point de refus unique. Appelé :
 *  - par le routeur Express, avant tout handler (donc avant toute lecture de
 *    contrôle ou écriture) ;
 *  - par le client PostgREST, en défense en profondeur (services, RPC, upsert,
 *    DELETE, appels hors HTTP).
 *
 * Lève sans aucune requête réseau.
 */
export function assertWritesAllowed(method: string): void {
  if (!dbConfig.readOnly) return;
  if (READ_SAFE_VERBS.has(method.toUpperCase())) return;
  throw new DbError(
    "DB_READ_ONLY",
    `Écriture refusée (${method.toUpperCase()}) : SOR-AB est en mode lecture seule (DB_READ_ONLY). Aucune requête n'a été envoyée à la base.`,
    403
  );
}
