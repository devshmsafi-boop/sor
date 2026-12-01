#!/usr/bin/env node
/**
 * Garde-fou : l'application ne doit contenir aucune donnée métier prédéfinie.
 *
 * Vérifie l'absence :
 *  - du dataset de démonstration (`client/src/data/mock.ts`, `supabase/seed.sql`) ;
 *  - des générateurs de données aléatoires côté client ;
 *  - des noms d'organisation / personnes codés en dur qui figuraient dans la démo.
 *
 * Usage : node scripts/verify-no-mock.mjs
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

const forbiddenFiles = [
  "client/src/data/mock.ts",
  "client/src/data/seed.ts",
  "supabase/seed.sql",
  "scripts/seed.mjs",
  "netlify/functions/sor.ts",
];
for (const file of forbiddenFiles) {
  if (existsSync(path.join(root, file))) failures.push(`fichier de démonstration présent : ${file}`);
}

const forbiddenPatterns = [
  { re: /mulberry32/, why: "générateur pseudo-aléatoire de données" },
  { re: /TEAM_SEEDS|EMPLOYEES_PER_TEAM|GOAL_TEMPLATES|EVIDENCE_LOW/, why: "jeu de données de démonstration" },
  { re: /Atlas Industries|Jorf Lasfar|Hind El Mansouri/, why: "donnée métier codée en dur" },
  { re: /Math\.random\(\)/, why: "valeur aléatoire présentée comme une donnée" },
  { re: /Bonjour|Karim Berrada|Sara El Amrani|Youssef Ouazzani|Nadia Cherkaoui/, why: "personne fictive codée en dur" },
];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const files = walk(path.join(root, "client/src"));
for (const file of files) {
  const content = readFileSync(file, "utf8");
  for (const { re, why } of forbiddenPatterns) {
    if (re.test(content)) failures.push(`${path.relative(root, file)} : ${why} (${re})`);
  }
}

if (failures.length) {
  console.error("Données prédéfinies détectées :");
  failures.forEach((f) => console.error(` - ${f}`));
  process.exit(1);
}

console.log(`OK — aucun jeu de données de démonstration (${files.length} fichiers client analysés).`);
