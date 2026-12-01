import { REFERENCE } from "../db/schema";
import type { PostgrestClient } from "../db/client";
import type { BootstrapDTO, OrgDTO, AppUserDTO } from "../domain/dto";
import { initialsOf } from "../domain/map";
import { loadRawDataset, toDtos } from "../repositories/read";

const csv = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/**
 * Identité applicative : uniquement issue de la configuration de déploiement.
 * Aucun utilisateur n'est inventé. Si rien n'est configuré, les champs restent
 * vides et l'interface n'affiche pas de nom fictif.
 */
function appUser(): AppUserDTO {
  const name = (process.env.APP_USER_NAME ?? "").trim();
  return {
    name,
    role: (process.env.APP_USER_ROLE ?? "").trim(),
    email: (process.env.APP_USER_EMAIL ?? "").trim(),
    initials: initialsOf(name),
  };
}

/** Organisation : nom/site issus de la configuration et des données réelles. */
function org(site: string, headcount: number): OrgDTO {
  const since = Number(process.env.ORG_SINCE ?? "");
  return {
    name: (process.env.ORG_NAME ?? "").trim(),
    site,
    country: (process.env.ORG_COUNTRY ?? "").trim(),
    employees: headcount,
    since: Number.isFinite(since) && since > 0 ? since : null,
    certifications: csv(process.env.ORG_CERTIFICATIONS),
  };
}

export async function buildBootstrap(db: PostgrestClient): Promise<BootstrapDTO> {
  const raw = await loadRawDataset(db);
  const dtos = toDtos(raw);
  const site = dtos.teams.find((team) => team.site.trim().length > 0)?.site ?? "";

  return {
    ...dtos,
    reference: REFERENCE,
    org: org(site, dtos.employees.length),
    user: appUser(),
    meta: {
      generatedAt: new Date().toISOString(),
      source: "database",
      counts: {
        teams: dtos.teams.length,
        supervisors: dtos.supervisors.length,
        employees: dtos.employees.length,
        sors: dtos.sors.length,
        actions: dtos.actions.length,
        assessments: dtos.assessments.length,
        trainings: dtos.trainings.length,
      },
    },
  };
}
