#!/usr/bin/env node
/**
 * Inspecteur d'export SQL PostgreSQL (pg_dump / psql) — SOR-AB
 *
 * Lit un export SQL réel et restitue, sans rien inventer :
 *   - les tables, leurs colonnes, types, NOT NULL, valeurs par défaut ;
 *   - les clés primaires, clés étrangères et contraintes CHECK/UNIQUE ;
 *   - les vues et fonctions ;
 *   - une analyse d'écart avec les entités dont SOR-AB a besoin.
 *
 * Aucune connexion à une base, aucune écriture : lecture d'un fichier texte.
 *
 * Usage :
 *   node scripts/inspect-sql-schema.mjs schema-prod.sql
 *   node scripts/inspect-sql-schema.mjs schema-prod.sql --json
 *   node scripts/inspect-sql-schema.mjs schema-prod.sql --table rapports_lf
 */
import { readFileSync } from "node:fs";

/* ------------------------------------------------------------------ */
/* 1. Nettoyage                                                        */
/* ------------------------------------------------------------------ */
function stripComments(sql) {
  let out = "";
  let i = 0;
  let quote = null;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (quote) {
      out += ch;
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < sql.length && !(sql[i] === "*" && sql[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/** Découpe sur les virgules de premier niveau (hors parenthèses / quotes). */
function splitTopLevel(body) {
  const parts = [];
  let depth = 0;
  let current = "";
  let quote = null;
  for (const ch of body) {
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/** Récupère le contenu de la parenthèse ouvrante équilibrée. */
function readParens(sql, startIndex) {
  let depth = 0;
  let quote = null;
  for (let i = startIndex; i < sql.length; i++) {
    const ch = sql[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) return { body: sql.slice(startIndex + 1, i), end: i };
    }
  }
  return { body: sql.slice(startIndex + 1), end: sql.length };
}

const unquote = (name) => name.trim().replace(/^"|"$/g, "");
const normalizeTable = (name) => {
  const clean = unquote(name);
  const dot = clean.lastIndexOf(".");
  return (dot >= 0 ? clean.slice(dot + 1) : clean).toLowerCase();
};

/* ------------------------------------------------------------------ */
/* 2. Analyse                                                          */
/* ------------------------------------------------------------------ */
const TABLE_CONSTRAINT = /^(constraint\s+\S+\s+)?(primary\s+key|foreign\s+key|unique|check|exclude|like)\b/i;

function parseColumn(definition) {
  const raw = definition.trim();
  if (!raw || TABLE_CONSTRAINT.test(raw)) return null;
  const match = /^("[^"]+"|[a-zA-Z_][\w$]*)\s+([\s\S]+)$/.exec(raw);
  if (!match) return null;
  const name = match[1];
  const afterName = match[2];

  // Le type s'arrête au premier mot-clé de contrainte (les types peuvent
  // contenir des espaces : "timestamp with time zone", "character varying(20)").
  const constraintRe = /\b(default|not\s+null|null|primary\s+key|unique|check|references|collate|generated|constraint)\b/i;
  const cut = constraintRe.exec(afterName);
  const type = (cut ? afterName.slice(0, cut.index) : afterName).trim();
  const constraints = cut ? afterName.slice(cut.index) : "";
  if (!type) return null;
  const defaultValue = /default\s+(.+?)(?=\s+(?:not\s+null|null|check|references|primary\s+key|unique|collate|generated)\b|$)/is.exec(
    constraints
  );
  const references = /references\s+([\w".]+)\s*(\(([^)]+)\))?/i.exec(constraints);
  return {
    name: unquote(name),
    type: type.trim().replace(/\s+/g, " "),
    notNull: /\bnot\s+null\b/i.test(constraints),
    default: defaultValue ? defaultValue[1].trim() : null,
    inlinePrimaryKey: /\bprimary\s+key\b/i.test(constraints),
    inlineUnique: /\bunique\b/i.test(constraints),
    inlineReferences: references
      ? { table: normalizeTable(references[1]), column: references[3] ? unquote(references[3]) : null }
      : null,
    check: /check\s*\(/i.test(constraints),
  };
}

function analyze(sql) {
  const cleaned = stripComments(sql);
  const tables = new Map();
  const views = [];
  const functions = [];
  const relations = [];

  /* CREATE TABLE */
  const tableRe = /create\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?([\w".]+)\s*\(/gi;
  let m;
  while ((m = tableRe.exec(cleaned))) {
    const name = normalizeTable(m[1]);
    const open = cleaned.indexOf("(", m.index + m[0].length - 1);
    const { body } = readParens(cleaned, open);
    const columns = [];
    const constraints = [];
    for (const part of splitTopLevel(body)) {
      if (TABLE_CONSTRAINT.test(part)) {
        constraints.push(part.replace(/\s+/g, " ").trim());
        continue;
      }
      const column = parseColumn(part);
      if (column) columns.push(column);
    }
    tables.set(name, { name, columns, constraints, primaryKey: [], foreignKeys: [] });
  }

  /* ALTER TABLE ADD CONSTRAINT / ADD COLUMN */
  const alterRe = /alter\s+table\s+(?:only\s+)?([\w".]+)\s+([\s\S]*?);/gi;
  while ((m = alterRe.exec(cleaned))) {
    const table = tables.get(normalizeTable(m[1]));
    if (!table) continue;
    const body = m[2];

    const fkRe = /add\s+constraint\s+("[^"]+"|\S+)\s+foreign\s+key\s*\(([^)]+)\)\s*references\s+([\w".]+)\s*\(([^)]*)\)([^;]*)/gi;
    let fk;
    while ((fk = fkRe.exec(body))) {
      const meta = fk[5] || "";
      relations.push({
        from: table.name,
        columns: fk[2].split(",").map((c) => unquote(c.trim())),
        to: normalizeTable(fk[3]),
        toColumns: fk[4].split(",").map((c) => unquote(c.trim())),
        onDelete: /on\s+delete\s+([a-z ]+?)(?=\s+on\s+update|\s+deferrable|$)/i.exec(meta)?.[1]?.trim() ?? null,
        name: unquote(fk[1]),
      });
    }

    const pkRe = /add\s+(?:constraint\s+("[^"]+"|\S+)\s+)?primary\s+key\s*\(([^)]+)\)/gi;
    let pk;
    while ((pk = pkRe.exec(body))) {
      table.primaryKey = pk[2].split(",").map((c) => unquote(c.trim()));
    }

    if (/add\s+constraint/i.test(body)) table.constraints.push(body.replace(/\s+/g, " ").trim());
    if (/add\s+column/i.test(body)) {
      const addCol = /add\s+column\s+(?:if\s+not\s+exists\s+)?([\s\S]+)$/i.exec(body);
      if (addCol) {
        const column = parseColumn(addCol[1]);
        if (column) table.columns.push(column);
      }
    }
  }

  /* Clés primaires / références déclarées dans CREATE TABLE */
  for (const table of tables.values()) {
    for (const constraint of table.constraints) {
      const pk = /primary\s+key\s*\(([^)]+)\)/i.exec(constraint);
      if (pk) table.primaryKey = pk[1].split(",").map((c) => unquote(c.trim()));
    }
    for (const column of table.columns) {
      if (column.inlinePrimaryKey && table.primaryKey.length === 0) table.primaryKey = [column.name];
      if (column.inlineReferences) {
        relations.push({
          from: table.name,
          columns: [column.name],
          to: column.inlineReferences.table,
          toColumns: column.inlineReferences.column ? [column.inlineReferences.column] : [],
          onDelete: null,
          name: null,
        });
      }
    }
  }

  for (const relation of relations) {
    tables.get(relation.from)?.foreignKeys.push(relation);
  }

  /* Vues & fonctions */
  const viewRe = /create\s+(?:or\s+replace\s+)?(?:materialized\s+)?view\s+([\w".]+)/gi;
  while ((m = viewRe.exec(cleaned))) views.push(normalizeTable(m[1]));

  const fnRe = /create\s+(?:or\s+replace\s+)?function\s+([\w".]+)\s*\(/gi;
  while ((m = fnRe.exec(cleaned))) functions.push(normalizeTable(m[1]));

  /* RLS */
  const rlsTables = [];
  const rlsRe = /alter\s+table\s+(?:only\s+)?([\w".]+)\s+enable\s+row\s+level\s+security/gi;
  while ((m = rlsRe.exec(cleaned))) rlsTables.push(normalizeTable(m[1]));

  return {
    tables: [...tables.values()].sort((a, b) => a.name.localeCompare(b.name)),
    relations,
    views: [...new Set(views)],
    functions: [...new Set(functions)],
    rlsTables: [...new Set(rlsTables)],
  };
}

/* ------------------------------------------------------------------ */
/* 3. Écart avec les besoins de SOR-AB                                 */
/* ------------------------------------------------------------------ */
const NEEDS = [
  { entity: "Équipes / services", candidates: ["teams", "equipes", "services", "team"], purpose: "regroupement, filtres, département, zone, poste" },
  { entity: "Superviseurs", candidates: ["supervisors", "superviseurs", "chefs_equipe", "responsables"], purpose: "responsable d'équipe, évaluateur" },
  { entity: "Employés", candidates: ["employees", "employes", "agents", "personnel", "operateurs"], purpose: "annuaire, scores, statut" },
  { entity: "Observations SOR", candidates: ["sor_observations", "observations", "sor", "rapports", "rapports_lf", "rapports_nissan", "rapports_st"], purpose: "registre HSE, catégories, risque, statut" },
  { entity: "Plans d'action", candidates: ["action_plans", "actions", "actions_correctives", "plans_action"], purpose: "suivi des actions correctives" },
  { entity: "Évaluations comportementales", candidates: ["assessments", "evaluations", "evaluations_comportementales"], purpose: "notation 22 critères, validation" },
  { entity: "Scores d'évaluation", candidates: ["assessment_scores", "evaluation_scores", "notes_evaluation"], purpose: "détail par critère + preuve" },
  { entity: "Sessions de formation", candidates: ["training_sessions", "formations", "sessions_formation"], purpose: "planning, taux de complétion" },
  { entity: "Présences formation", candidates: ["training_attendance", "presences", "participants_formation"], purpose: "participants, assiduité" },
];

function gapReport(schema) {
  const names = new Set(schema.tables.map((t) => t.name));
  return NEEDS.map((need) => {
    const found = need.candidates.find((candidate) => names.has(candidate)) ?? null;
    return { ...need, found };
  });
}

/* ------------------------------------------------------------------ */
/* 4. Sortie                                                           */
/* ------------------------------------------------------------------ */
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const asJson = args.includes("--json");
const onlyTable = args.indexOf("--table") >= 0 ? args[args.indexOf("--table") + 1] : null;

if (!file) {
  console.error("Usage : node scripts/inspect-sql-schema.mjs <export.sql> [--json] [--table nom]");
  process.exit(1);
}

const schema = analyze(readFileSync(file, "utf8"));

if (asJson) {
  console.log(JSON.stringify({ ...schema, gap: gapReport(schema) }, null, 2));
  process.exit(0);
}

const pad = (v, n) => String(v ?? "").padEnd(n);

console.log(`\nExport analysé : ${file}`);
console.log(`Tables : ${schema.tables.length} · vues : ${schema.views.length} · fonctions : ${schema.functions.length} · relations FK : ${schema.relations.length}\n`);

if (onlyTable) {
  const table = schema.tables.find((t) => t.name === onlyTable.toLowerCase());
  if (!table) {
    console.error(`Table "${onlyTable}" absente de l'export.`);
    process.exit(1);
  }
  console.log(`TABLE ${table.name}`);
  console.log(`  PK : ${table.primaryKey.join(", ") || "—"}`);
  for (const c of table.columns) {
    console.log(
      `  ${pad(c.name, 28)} ${pad(c.type, 24)} ${c.notNull ? "NOT NULL" : "NULL    "} ${c.default ? `DEFAULT ${c.default}` : ""}`
    );
  }
  if (table.foreignKeys.length) {
    console.log("  FK :");
    table.foreignKeys.forEach((fk) => console.log(`    (${fk.columns.join(",")}) → ${fk.to}(${fk.toColumns.join(",")})`));
  }
  process.exit(0);
}

console.log("TABLES");
for (const table of schema.tables) {
  console.log(
    `  ${pad(table.name, 28)} ${String(table.columns.length).padStart(3)} colonnes   PK: ${table.primaryKey.join(",") || "—"}`
  );
}

if (schema.views.length) console.log(`\nVUES\n  ${schema.views.join(", ")}`);
if (schema.functions.length) console.log(`\nFONCTIONS\n  ${schema.functions.join(", ")}`);
if (schema.rlsTables.length) console.log(`\nRLS ACTIVÉE\n  ${schema.rlsTables.join(", ")}`);

console.log("\nRELATIONS (clés étrangères)");
if (schema.relations.length === 0) console.log("  aucune");
for (const relation of schema.relations) {
  console.log(`  ${relation.from}(${relation.columns.join(",")}) → ${relation.to}(${relation.toColumns.join(",") || "?"})`);
}

console.log("\nÉCART AVEC LES BESOINS DE SOR-AB");
const gap = gapReport(schema);
for (const item of gap) {
  const status = item.found ? `trouvée : ${item.found}` : "ABSENTE";
  console.log(`  ${pad(item.entity, 34)} ${status}`);
}

const missing = gap.filter((g) => !g.found);
console.log(
  `\n${gap.length - missing.length}/${gap.length} entités couvertes par une table existante.` +
    (missing.length ? `\nEntités sans table correspondante : ${missing.map((m) => m.entity).join(", ")}.` : "")
);
