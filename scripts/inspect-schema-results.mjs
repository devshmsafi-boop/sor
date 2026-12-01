#!/usr/bin/env node
/**
 * Diagnostic de compatibilité — SOR-AB vs schéma existant
 *
 * Entrée : le résultat des deux requêtes `information_schema` (colonnes, puis
 * contraintes), collé dans un fichier texte, en TSV / CSV / pipe.
 * Aucune connexion, aucune écriture : lecture d'un fichier.
 *
 * Sortie :
 *   1. tables, colonnes, types, nullabilité, valeurs par défaut ;
 *   2. clés primaires, étrangères et uniques ;
 *   3. relations entre tables ;
 *   4. matrice de capacité SOR — quelles informations de SOR-AB peuvent être
 *      alimentées, lesquelles ne le peuvent pas, avec la raison exacte.
 *
 * Les rapprochements de colonnes proposés sont des HEURISTIQUES nommées,
 * explicitement marquées « à confirmer » : le script ne décide pas de la
 * sémantique métier à la place de l'exploitant.
 *
 * Usage :
 *   node scripts/inspect-schema-results.mjs schema-colonnes.txt
 *   node scripts/inspect-schema-results.mjs resultats.txt --json
 *   node scripts/inspect-schema-results.mjs resultats.txt --tables rapporteurs,rapports_lf,rapports_nissan,rapports_st
 */
import { readFileSync } from "node:fs";

/* ------------------------------------------------------------------ */
/* Parsing générique TSV / CSV / pipe                                  */
/* ------------------------------------------------------------------ */
function detectDelimiter(line) {
  const candidates = ["\t", ",", ";", "|"];
  let best = "\t";
  let bestCount = 0;
  for (const delimiter of candidates) {
    const count = line.split(delimiter).length - 1;
    if (count > bestCount) {
      best = delimiter;
      bestCount = count;
    }
  }
  return bestCount === 0 ? null : best;
}

function parseLine(line, delimiter) {
  const cells = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i++;
      } else quoted = !quoted;
      continue;
    }
    if (ch === delimiter && !quoted) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

/** Un « bloc » = en-tête + lignes, séparés par une ligne vide ou un nouvel en-tête. */
function parseBlocks(text) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let current = null;
  for (const line of lines) {
    if (!line.trim()) {
      current = null;
      continue;
    }
    const delimiter = detectDelimiter(line);
    if (!delimiter) continue;
    const cells = parseLine(line, delimiter);
    const startsHeader =
      !current ||
      cells.some((c) => /^(table_name|column_name|constraint_type|constraint_name)$/i.test(c));
    if (startsHeader) {
      current = { headers: cells.map((c) => c.toLowerCase()), rows: [] };
      blocks.push(current);
      continue;
    }
    if (current) current.rows.push(cells);
  }
  return blocks;
}

function toObjects(block) {
  return block.rows.map((row) => {
    const object = {};
    block.headers.forEach((header, index) => {
      object[header] = row[index] ?? "";
    });
    return object;
  });
}

const norm = (value) => String(value ?? "").trim().toLowerCase();
const unq = (value) => String(value ?? "").replace(/^"|"$/g, "").trim();

/* ------------------------------------------------------------------ */
/* Extraction                                                          */
/* ------------------------------------------------------------------ */
function extract(blocks) {
  const columns = [];
  const constraints = [];

  for (const block of blocks) {
    const headers = block.headers;
    const rows = toObjects(block);

    if (headers.includes("column_name") && headers.includes("data_type") && headers.includes("table_name")) {
      for (const row of rows) {
        columns.push({
          table: norm(row.table_name),
          name: unq(row.column_name),
          type: (row.data_type || row.udt_name || "").trim(),
          nullable: norm(row.is_nullable) === "yes" || norm(row.is_nullable) === "true",
          default: norm(row.column_default) === "null" ? null : row.column_default || null,
        });
      }
      continue;
    }

    if (headers.includes("constraint_type")) {
      for (const row of rows) {
        constraints.push({
          table: norm(row.table_name),
          name: unq(row.constraint_name),
          type: norm(row.constraint_type).toUpperCase(),
          column: unq(row.column_name),
          foreignTable: norm(row.foreign_table),
          foreignColumn: unq(row.foreign_column),
        });
      }
    }
  }

  const tables = new Map();
  for (const column of columns) {
    if (!tables.has(column.table)) tables.set(column.table, { name: column.table, columns: [], primaryKey: [], foreignKeys: [], uniques: [] });
    tables.get(column.table).columns.push(column);
  }
  for (const constraint of constraints) {
    const table = tables.get(constraint.table);
    if (!table) continue;
    if (constraint.type === "PRIMARY KEY") table.primaryKey.push(constraint.column);
    if (constraint.type === "UNIQUE") table.uniques.push(constraint.column);
    if (constraint.type === "FOREIGN KEY") {
      const existing = table.foreignKeys.find(
        (fk) => fk.name === constraint.name && fk.to === constraint.foreignTable && fk.toColumn === constraint.foreignColumn
      );
      if (existing) existing.column = `${existing.column},${constraint.column}`;
      else
        table.foreignKeys.push({
          name: constraint.name,
          column: constraint.column,
          to: constraint.foreignTable,
          toColumn: constraint.foreignColumn,
        });
    }
  }

  return { tables: [...tables.values()], columns, constraints };
}

/* ------------------------------------------------------------------ */
/* Matrice de capacité SOR                                             */
/* ------------------------------------------------------------------ */
/**
 * Chaque besoin de SOR-AB est relié à des familles de noms de colonnes.
 * `level` :
 *   "direct"    — le besoin existe sous une forme exploitable
 *   "derive"    — reconstructible par jointure/calcul à partir de colonnes existantes
 *   "absent"    — aucune colonne plausible : la fonctionnalité ne peut pas être alimentée
 * Les correspondances restent des heuristiques à confirmer sur les données.
 */
const CAPABILITIES = [
  { field: "Identifiant du rapport", level: "direct", patterns: [/^id$/, /uuid/, /reference/, /numero/, /^ref$/], note: "clé technique" },
  { field: "Date de l'observation", level: "direct", patterns: [/date/, /created_at/, /timestamp/, /heure/, /^jour$/] },
  { field: "Rapporteur / observateur", level: "direct", patterns: [/rapporteur/, /observateur/, /auteur/, /agent/, /user/] },
  { field: "Ligne de production (LF / Nissan / ST)", level: "direct", patterns: [/ligne/, /site/, /atelier/, /^st$/, /^lf$/], note: "une table par ligne dans le schéma fourni" },
  { field: "Zone / emplacement", level: "direct", patterns: [/zone/, /emplacement/, /localisation/, /lieu/, /poste/] },
  { field: "Description de l'observation", level: "direct", patterns: [/description/, /observation/, /constat/, /commentaire/, /detail/, /texte/, /message/] },
  { field: "Catégorie SOR", level: "direct", patterns: [/categorie/, /category/, /type/, /nature/, /famille/], note: "les 8 valeurs SOR devront être vérifiées dans les données" },
  { field: "Niveau de risque / gravité", level: "direct", patterns: [/gravite/, /risque/, /severite/, /danger/, /niveau/, /criticite/] },
  { field: "Action immédiate", level: "direct", patterns: [/action_immediate/, /immediate/, /mesure/, /action/] },
  { field: "Action corrective / plan d'action", level: "direct", patterns: [/corrective/, /action/, /plan/, /mesure/, /traitement/] },
  { field: "Cause racine", level: "direct", patterns: [/cause/, /racine/, /origine/] },
  { field: "Statut / clôture", level: "direct", patterns: [/statut/, /status/, /etat/, /cloture/, /closed/, /resolu/] },
  { field: "Validateur", level: "direct", patterns: [/valide/, /validateur/, /verifi/, /controle/, /signature/] },
  { field: "Type Positive / Improvement", level: "direct", patterns: [/type/, /nature/, /categorie/, /sens/], note: "deux valeurs seulement : à confirmer dans les données" },
  { field: "Équipe / service", level: "absent", patterns: [/equipe/, /team/, /service/, /departement/], note: "aucune table d'équipes connue — à confirmer" },
  { field: "Employé évalué", level: "absent", patterns: [/employe/, /employee/, /matricule/, /badge/], note: "aucune table employés connue — à confirmer" },
  { field: "Scores de performance 30/25/20/15/10", level: "absent", patterns: [/productiv/, /quality/, /qualite/, /behavior/, /comportement/, /teamwork/, /hse.*score/], note: "aucune colonne de notation connue" },
  { field: "Évaluations comportementales (22 critères)", level: "absent", patterns: [/critere/, /criterion/, /evaluation/, /note/, /score/], note: "aucune table d'évaluations connue" },
  { field: "Plans d'action avec échéance et avancement", level: "absent", patterns: [/echeance/, /due_date/, /progress/, /avancement/, /responsable/], note: "à confirmer : une simple colonne texte ne suffit pas à un plan d'action suivi" },
  { field: "Formations et présence", level: "absent", patterns: [/formation/, /training/, /session/, /presence/, /attendance/], note: "aucune table de formation connue" },
  { field: "Pièces jointes", level: "absent", patterns: [/photo/, /fichier/, /attachment/, /piece/, /document/, /image/], note: "aucune table de fichiers connue" },
];

function capabilityMatrix(schema) {
  const allColumns = schema.columns.map((c) => c.name.toLowerCase());
  const tableNames = schema.tables.map((t) => t.name);
  return CAPABILITIES.map((capability) => {
    // Cas particulier : la ligne de production est portée par le NOM de la
    // table (rapports_lf / rapports_nissan / rapports_st), pas par une colonne.
    if (/Ligne de production/.test(capability.field)) {
      const lines = tableNames.filter((n) => /rapports?_(lf|nissan|st)$/.test(n));
      if (lines.length) {
        return {
          field: capability.field,
          level: "derive",
          columns: lines,
          note: "déduite du nom de la table (une table par ligne)",
        };
      }
    }
    const matches = allColumns.filter((name) => capability.patterns.some((pattern) => pattern.test(name)));
    const unique = [...new Set(matches)];
    // Une colonne existe mais ne suffit pas à porter le besoin (ex. un simple
    // matricule ne constitue pas une table d'employés).
    const level = unique.length === 0 ? "absent" : capability.level === "absent" ? "partial" : capability.level;
    return { field: capability.field, level, columns: unique.slice(0, 6), note: capability.note ?? null };
  });
}

/* ------------------------------------------------------------------ */
/* Sortie                                                              */
/* ------------------------------------------------------------------ */
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const asJson = args.includes("--json");
const tableFilter =
  args.indexOf("--tables") >= 0
    ? args[args.indexOf("--tables") + 1].split(",").map((t) => t.trim().toLowerCase()).filter(Boolean)
    : null;

if (!file) {
  console.error("Usage : node scripts/inspect-schema-results.mjs <resultats.txt> [--json] [--tables a,b,c]");
  process.exit(1);
}

const blocks = parseBlocks(readFileSync(file, "utf8"));
const schema = extract(blocks);

if (schema.columns.length === 0) {
  console.error(
    "Aucune colonne reconnue. Le fichier doit contenir l'en-tête de la requête information_schema\n" +
      "(table_name, column_name, data_type, is_nullable, column_default)."
  );
  process.exit(2);
}

const tables = tableFilter ? schema.tables.filter((t) => tableFilter.includes(t.name)) : schema.tables;
const matrix = capabilityMatrix(schema);

if (asJson) {
  console.log(JSON.stringify({ tables, capabilities: matrix, constraints: schema.constraints }, null, 2));
  process.exit(0);
}

console.log(`\nSchéma analysé : ${file}`);
console.log(`Tables : ${tables.length} · colonnes : ${schema.columns.length} · contraintes : ${schema.constraints.length}\n`);

for (const table of tables) {
  console.log(`TABLE ${table.name}`);
  console.log(`  PK : ${table.primaryKey.join(", ") || "—"}`);
  for (const column of table.columns) {
    console.log(
      `  ${column.name.padEnd(28)} ${column.type.padEnd(28)} ${column.nullable ? "NULL" : "NOT NULL"}${
        column.default ? `  DEFAULT ${column.default}` : ""
      }`
    );
  }
  if (table.foreignKeys.length) {
    console.log("  FK :");
    for (const fk of table.foreignKeys) console.log(`    (${fk.column}) → ${fk.to}(${fk.toColumn})`);
  }
  if (table.uniques.length) console.log(`  UNIQUE : ${table.uniques.join(", ")}`);
  console.log("");
}

console.log("MATRICE DE CAPACITÉ SOR-AB");
const label = {
  direct: "exploitable      ",
  derive: "à reconstruire   ",
  partial: "insuffisant      ",
  absent: "NON DISPONIBLE   ",
};
for (const item of matrix) {
  const prefix = item.level === "partial" ? "colonne isolée :" : "→";
  const columns = item.columns.length ? `${prefix} ${item.columns.join(", ")}` : "";
  console.log(`  ${label[item.level]} ${item.field.padEnd(48)} ${columns}`);
  if (item.note) console.log(`  ${" ".repeat(19)}  note : ${item.note}`);
}

const absent = matrix.filter((m) => m.level === "absent" || m.level === "partial");
console.log(
  `\n${matrix.length - absent.length}/${matrix.length} besoins couverts par une colonne existante.` +
    (absent.length ? `\nNon couverts : ${absent.map((a) => a.field).join(", ")}.` : "")
);
console.log("\nRappel : les rapprochements ci-dessus sont des heuristiques de nommage, à confirmer sur les données réelles.");
