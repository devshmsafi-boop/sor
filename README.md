# SOR-AB — Workforce Performance & HSE Intelligence

Application de pilotage de la performance opérationnelle, humaine et sécurité en environnement
industriel. Monorepo **React + Vite + TypeScript · API Express · base de référence Supabase/PostgreSQL ·
Capacitor (Android / iOS) · GitHub Actions · pnpm**.

> **Aucune donnée métier n'est codée en dur.** Toutes les collections (équipes, superviseurs,
> employés, observations SOR, plans d'action, évaluations, formations) proviennent de la base
> de référence via l'API. Sans base configurée, l'application affiche `0`, `""`, `[]` et un
> bandeau d'erreur explicite — jamais de jeu de démonstration.

---

## 1. Architecture

```
sor-ab/
├── client/src/
│   ├── api/client.ts          client HTTP (aucun repli local)
│   ├── auth/                  AuthProvider (Supabase Auth), RequireAuth, LoginPage, supabaseClient
│   ├── public/                zone publique sans authentification
│   │   ├── Formulaire6Page.tsx   formulaire HSE Annexe S-HSE-27 (contrat en lecture seule, 8 indicateurs, signature)
│   │   ├── components/SignaturePad.tsx   capture de signature (canvas natif, sans dépendance)
│   │   └── pdf/generateFormulaire6Pdf.ts génération PDF fidèle au modèle OCP (jsPDF)
│   ├── utils/excelExport.ts   export Excel (SheetJS) — feuilles « Base SOR » et « Synthèse mensuelle »
│   ├── data/dataset.ts        dataset runtime (vide au démarrage) + sélecteurs
│   ├── data/reference.ts      configuration applicative : pondérations, modèle de notation
│   ├── data/analytics.ts      agrégations calculées à partir des données réelles
│   ├── hooks/useApp.tsx       chargement /api/bootstrap, mutations confirmées, états
│   └── pages · components · charts · modals · tables  (montées sous /admin/*, protégées par RequireAuth)
├── server/src/
│   ├── db/config.ts           configuration base (serveur uniquement)
│   ├── db/client.ts           client PostgREST (fetch, JWT propagé, erreurs typées)
│   ├── db/schema.ts           ⚠️ point unique de vérité du schéma (tables, colonnes, CHECK)
│   ├── domain/dto.ts          contrat exposé à l'interface
│   ├── domain/map.ts          ⚠️ conversion ligne SQL → DTO (valeurs neutres si absent)
│   ├── repositories/read.ts   lectures (dataset complet + lectures ciblées)
│   ├── repositories/write.ts  écritures validées + références uniques
│   ├── services/bootstrap.ts  assemblage /api/bootstrap
│   ├── routes/                health · bootstrap · employees · kpis · sors · actions · assessments · trainings · contracts · form6
│   └── index.ts               Express 5
├── supabase/migrations/
│   ├── 0001_init.sql                  schéma de référence initial (documentation, jamais exécuté)
│   └── 0002_formulaire6.sql           tables `contracts` + `form6_submissions`, RLS incluant l'écriture anonyme (documentation, jamais exécuté)
├── scripts/                   dev · verify-api · verify-ui · verify-no-mock · build-android · sync-version
├── docs/DATABASE-MAPPING.md   correspondance détaillée + informations manquantes
├── RAPPORT.md                 compte rendu de l'adaptation
├── android/                   projet natif Capacitor
└── Dockerfile · .env.example · netlify.toml · vite configs
```

Alias : `@/*` et `@client/*` → `client/src`, `@server/*` → `server/src`.

**Deux zones distinctes** :

- **Publique** (`/`, `/formulaire-n6`) — aucune authentification, aucun `AppProvider`. Le
  Formulaire n°6 y est saisi, signé et envoyé ; le PDF se télécharge immédiatement après envoi.
- **Admin** (`/admin/*`) — tout ce qui existait avant (Overview, HSE, Behavioral, etc.) vit
  désormais sous ce préfixe, protégé par `RequireAuth` (session Supabase) puis par
  l'`AppShell`/`AppProvider` existants, inchangés. `/admin/login` affiche `LoginPage`.

---

## 2. Démarrage

```bash
pnpm install
cp .env.example .env         # renseigner SUPABASE_URL + SUPABASE_ANON_KEY
                              # + VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY pour l'auth admin
pnpm dev                     # client :5173 + API :8787 (proxy /api)
```

Sans configuration de base, l'API démarre en mode dégradé : `/api/health` indique
`database.configured = false` et toutes les routes de données répondent
`503 DB_NOT_CONFIGURED`.

Sans `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, la zone `/admin/*` affiche un état
« Authentification non configurée » explicite plutôt qu'un mode démo : aucun accès admin
n'est possible tant que ces deux variables ne sont pas renseignées (même projet Supabase
que `SUPABASE_URL` côté serveur ; la clé anon reste distincte de la service role key, qui
ne doit jamais quitter le serveur).

| Commande | Rôle |
|---|---|
| `pnpm dev` | Vite + Express en parallèle |
| `pnpm build` | build web → `dist/index.html` (fichier unique) |
| `pnpm build:server` | build API → `dist-server/index.js` |
| `pnpm start` | API + serveur statique du build |
| `pnpm typecheck` | TypeScript strict, sans émission |
| `pnpm inspect:schema` / `pnpm diagnose:schema` | diagnostic d'un export SQL / des résultats `information_schema` |
| `pnpm verify:readonly` | verrou lecture seule : toutes les voies d'écriture refusées sans requête réseau |
| `pnpm verify:api` | contrôles API contre un PostgREST simulé |
| `pnpm verify:ui` | rendu des 13 écrans (base vide / remplie / erreur) |
| `pnpm verify:no-mock` | garde-fou : aucune donnée prédéfinie |
| `pnpm version:sync` | propage la version vers Android / iOS |
| `pnpm android:debug` / `android:release` | APK signé |

---

## 3. API (Express)

| Méthode | Route | Description |
|---|---|---|
| GET | `/api/health` | statut, version, configuration base (sans secret) |
| GET | `/api/bootstrap` | dataset complet + `reference` + `org` + `user` |
| GET | `/api/kpis` | KPI exécutifs calculés sur les données réelles |
| GET | `/api/kpis/teams` | classement des équipes |
| GET | `/api/employees` | liste filtrable (`teamId`, `department`, `search`, `band`) |
| GET | `/api/employees/:id` | fiche employé + équipe + bande de score |
| GET | `/api/employees/team/:teamId` | équipe + membres |
| GET | `/api/sors` | registre SOR (`type`, `status`, `teamId`) |
| POST | `/api/sors` | création validée (Zod + contraintes SQL) |
| PATCH | `/api/sors/:id` | statut / validation |
| GET / POST | `/api/actions` | plans d'action |
| PATCH | `/api/actions/:id` | progression, statut, responsable, échéance |
| GET / POST | `/api/assessments` | évaluations comportementales |
| PATCH | `/api/assessments/:id` | enregistrement, soumission, validation |
| GET / POST | `/api/trainings` | sessions de formation |
| PATCH | `/api/trainings/:id` | statut de session |
| GET / POST | `/api/contracts` | contrats de sous-traitance (bloc d'en-tête du Formulaire n°6) — réservé admin |
| GET | `/api/contracts/:id` | un contrat |
| GET | `/api/form6` | historique des soumissions du Formulaire n°6 — réservé admin |
| GET | `/api/form6/:id` | une soumission |
| **POST** | **`/api/form6`** | **soumission depuis la page PUBLIQUE, sans authentification** — voir ci-dessous |

Réponses normalisées `{ data, meta }` / `{ error: { code, message, details } }`.

**`POST /api/form6` est la seule route non protégée par une session.** Elle est appelée
depuis `/formulaire-n6` (zone publique) sans JWT : c'est la policy RLS `insert to anon`
de `form6_submissions` qui autorise l'écriture (voir `supabase/migrations/0002_formulaire6.sql`),
pas un privilège élevé côté serveur. Elle reste soumise au verrou lecture seule ci-dessous,
comme toute autre écriture.

**Verrou lecture seule** : `DB_READ_ONLY=true` par défaut (toute valeur autre que `false`).
Toute méthode d'écriture (`POST`, `PATCH`, `DELETE`, upsert, RPC) est refusée par le routeur
**avant** le handler, puis une seconde fois par le client PostgREST : `403 DB_READ_ONLY`,
sans aucune requête réseau.

**Codes d'erreur base** : `DB_NOT_CONFIGURED` (503), `DB_UNAVAILABLE` (503),
`DB_FORBIDDEN` (403, RLS), `DB_SCHEMA_MISMATCH` (502), `DB_CONSTRAINT_VIOLATION` (422),
`DB_UPSTREAM_ERROR` (502). Aucun de ces cas ne déclenche l'affichage de données fictives.

---

## 4. Base de données

- Schéma de référence : `supabase/migrations/0001_init.sql` (`teams`, `supervisors`,
  `employees`, `sor_observations`, `action_plans`, `assessments`, `assessment_scores`,
  `training_sessions`, `training_attendance`, index, fonction `employee_overall_score()`,
  vues `v_team_performance` / `v_hse_summary`, RLS).
- **Aucune migration n'est appliquée par l'application.** Le fichier est conservé comme
  documentation ; il ne doit pas être rejoué sur la base de production.
- L'API lit la base via PostgREST en propageant le JWT de l'utilisateur : les politiques RLS
  existantes s'appliquent. Le rôle `service_role` est désactivé par défaut.
- Correspondance complète, champs manquants et points à confirmer :
  **[docs/DATABASE-MAPPING.md](docs/DATABASE-MAPPING.md)**.

```bash
# uniquement sur une base de développement locale, jamais en production
supabase start && supabase db reset
```

---

## 5. Règles de données

| Situation | Valeur affichée |
|---|---|
| Compteur sans donnée | `0` |
| Texte absent | `""` |
| Liste absente | `[]` |
| Note non mesurée (superviseur) | `null` → « — » |
| Erreur de connexion | bandeau d'erreur + valeurs neutres, aucun repli |

Une création/modification n'est annoncée comme réussie qu'après confirmation de la base
(`return=representation`), puis un rechargement du dataset vérifie l'état réel.

---

## 6. Mobile — Capacitor

| Clé | Valeur |
|---|---|
| `appId` | `com.sorab.workforce` |
| `appName` | `SOR-AB` |
| `webDir` | `dist` |
| minSdk / targetSdk | 24 / 36 |
| Gradle / AGP | 8.14.3 / 8.13.0 · Java 21 |

Le bundle web est un `index.html` unique (hash routing). L'application mobile doit pointer
vers une API accessible (`VITE_API_URL` au build) : elle ne contient aucune donnée locale.

---

## 7. CI/CD

| Workflow | Contenu |
|---|---|
| `ci.yml` | typecheck → build web → build API → `verify:api` → `verify:no-mock` → contrôle « API sans base = 503, aucune donnée » |
| `android-apk.yml` | JDK 21 + SDK 36 → build web → `cap sync` → Gradle → APK/AAB + release |
| `deploy-web.yml` | build → GitHub Pages / Netlify (API Express à héberger séparément) |

---

## 8. Design system — blanc / vert / jaune

| Rôle | Couleur |
|---|---|
| Fond | `#F6F8F5` |
| Surfaces | `#FFFFFF` |
| Primaire (vert) | `#12784F` — sidebar `#0A3B2B` |
| Accent (jaune) | `#F2B233` |
| Succès / Alerte / Critique | `#1F9D63` / `#E8B52C` / `#D2544E` |
| Texte | `#14201A` / `#64756C` |
| Bordures | `#E4EBE5` |

Thème sombre complet, bascule persistée. Scores : `≥85` vert, `75–84` vert moyen, `60–74` jaune, `<60` rouge.

---

## 9. Écrans

Overview exécutif · Employee Performance · Profil employé (6 onglets) · Employee Directory ·
Supervisors · Teams + détail · Behavioural Assessments (22 critères) · HSE & SOR · Action Plans
(tableau + Kanban) · Training (calendrier) · Reports (8 rapports) · Settings.
Palette de commandes `⌘K`, période globale, filtres, exports CSV.

---

## 10. Docker

```bash
docker build -t sor-ab .
docker run -p 8787:8787 -e CORS_ORIGIN='*' \
  -e SUPABASE_URL='https://<ref>.supabase.co' -e SUPABASE_ANON_KEY='<anon>' \
  -e APP_USER_NAME='...' -e ORG_NAME='...' sor-ab
# http://localhost:8787 → app + /api
```
