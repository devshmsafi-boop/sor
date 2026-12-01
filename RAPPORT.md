# SOR-AB — Compte rendu de l'adaptation à la base de référence

Date : 2026-11-27 · Projet : `sor-ab-fullstack`

---

## 1. Constat préalable (important)

La demande indique que « le schéma de référence est celui de la base de données existante
que je viens de fournir ». Or **l'archive transmise ne contient aucun export de cette base** :

- aucun `pg_dump`, aucun fichier `schema.sql` de production ;
- aucun code source des applications terrain et administration ;
- aucune définition de vues, fonctions ou API intermédiaires existantes ;
- le seul fichier SQL présent est `supabase/migrations/0001_init.sql`, c'est-à-dire la
  migration **du projet SOR-AB lui-même**.

Je n'ai donc pas pu comparer le schéma réellement exploité avec la migration SOR-AB, ni
vérifier les mécanismes d'accès réellement utilisés par les applications déployées. Toute
affirmation contraire serait invérifiable.

**Ce qui a été fait malgré cela** : toute la dépendance au schéma a été isolée dans deux
fichiers, l'application a été rendue strictement dépendante de la base (plus aucune donnée
locale), et l'accès a été aligné sur le mécanisme standard de l'écosystème Supabase
(PostgREST + JWT + RLS). Si la base réelle diffère, l'ajustement se limite à ces deux
fichiers (voir § 8).

---

## 2. Principe retenu

| Avant | Après |
|---|---|
| Dataset de démonstration généré (`client/src/data/mock.ts`, 972 lignes) + jeu de données serveur (`server/src/data/*`, `server/src/store/sorStore.ts`) | Dataset client vide, rempli uniquement par `GET /api/bootstrap` depuis la base |
| Backend Express servant des tableaux codés en dur | Backend lisant les 9 tables du schéma de référence via PostgREST |
| Mutations locales + toast de succès systématique | Mutations `POST`/`PATCH` confirmées par la base (`return=representation`) puis rechargement |
| Fonction Netlify qui fabriquait une référence SOR et répondait `201` sans rien enregistrer | Supprimée : le déploiement statique pointe vers l'API Express |
| `supabase/seed.sql` avec employés/observations fictifs | Supprimé |
| Valeurs par défaut inventées (`teams[0]`, `Math.random()`, noms d'organisation) | `0` / `""` / `[]` / `null`, ou configuration de déploiement explicite |

---

## 3. Architecture de données mise en place

```
client/src/api/client.ts        → fetch typé, ApiError, aucun repli
client/src/data/dataset.ts      → store runtime (vide), sélecteurs, notifications & activité dérivées
client/src/data/reference.ts    → pondérations + modèle de notation (méthodologie, pas de données)
client/src/hooks/useApp.tsx     → chargement, erreurs, mutations confirmées, filtres
server/src/db/config.ts         → SUPABASE_URL, clé, mode d'auth, schéma
server/src/db/client.ts         → client PostgREST (filtres eq/in/is, insert, patch, upsert)
server/src/db/schema.ts         → ⚠️ tables, colonnes, contraintes CHECK (point unique)
server/src/domain/map.ts        → ⚠️ ligne SQL → DTO, valeurs neutres si absent
server/src/repositories/*.ts    → lectures / écritures
server/src/services/bootstrap.ts→ assemblage du dataset + org/user depuis la configuration
server/src/routes/*.ts          → API REST + gestion d'erreurs typées
```

### Sécurité

- Aucune clé dans le bundle : le navigateur ne connaît que `/api`.
- `DB_AUTH_MODE=forward` par défaut : le JWT de l'utilisateur reçu par l'API est transmis à
  PostgREST, donc **les politiques RLS existantes s'appliquent** comme pour les applications
  déjà déployées.
- `service_role` **désactivé par défaut** : il faut explicitement `DB_AUTH_MODE=service`
  **et** `DB_ALLOW_SERVICE_ROLE=true`. Aucune politique RLS n'est modifiée ni contournée.
- Aucune authentification fictive : `APP_USER_*` est une configuration d'affichage, vide par
  défaut (l'écran affiche alors des champs vides, pas un utilisateur inventé).

---

## 4. Incompatibilités identifiées et corrigées

| # | Incompatibilité | Correction |
|---|---|---|
| 1 | L'interface utilisait 5 dimensions et 6 services figés (`DepartmentName` en union) alors que `department` est du texte libre | `DepartmentName = string`, liste des services déduite des données (`departments()`) |
| 2 | Zones codées en dur (`ZONES`, 7 valeurs) alors que `zone` est du texte libre | champ libre + suggestions issues des zones réellement présentes (`zones()`) |
| 3 | Catégories/statuts/priorités dupliqués entre client et serveur | servis par l'API depuis les contraintes `CHECK` (`reference`), utilisés par les formulaires |
| 4 | `selectedTeam = teams[0]` / `supervisors[0]` : plantage si base vide | valeurs initiales vides + options « aucune équipe disponible » |
| 5 | `Math.random()` pour générer `ref` d'évaluation côté client | référence générée par le serveur avec réessai sur collision `23505` |
| 6 | Champs absents du schéma présentés comme renseignés (notes superviseur, e-mail employé, historique, objectifs, compétences, pièces jointes, lieu de formation) | `null` / `""` / `[]`, affichage « — », messages explicites |
| 7 | Statut SOR modifié localement lors de la création d'une action | `PATCH /api/sors/:id` réel, échec signalé séparément |
| 8 | Création de formation : simple toast, rien n'était enregistré | `POST /api/trainings` + `training_attendance`, succès seulement après confirmation |
| 9 | `PUT` implicite des évaluations (id local `asm-new-…`, `BA-9xxx`) | `POST` si nouvelle, `PATCH` sinon, `ref` générée par la base |
| 10 | Fonction Netlify qui répondait `201` en fabriquant une référence | supprimée ; `netlify.toml` ne redirige plus `/api` |
| 11 | Historique de performance synthétique (`history` généré) | courbe vide si aucun historique réel (`ChartEmpty`) |
| 12 | Graphiques avec tableau vide : division par zéro / `NaN` | `ChartEmpty` sur tous les graphiques + garde sur les ratios |
| 13 | Textes mensongers (« mock dataset », « PDF generation simulated », « Atlas Industries », utilisateur fictif) | remplacés par l'état réel ou un message d'indisponibilité |
| 14 | `supabase/seed.sql` / `scripts/seed.mjs` réinjectaient des données fictives | supprimés (script `pnpm seed` retiré) |
| 15 | CI testait `/api/kpis` en s'attendant à un `200` avec données | CI vérifie désormais `503 DB_NOT_CONFIGURED` sans base + `verify:api` |

Contraintes SQL désormais validées côté API avant écriture : `description ≥ 20`,
`immediate_action` obligatoire, `high_risk_requires_action`,
`extreme_rating_requires_evidence`, `progress ∈ [0,100]`, formats de dates.

---

## 5. Fichiers

### Créés (23)

`server/src/db/{config,client,errors,schema}.ts` ·
`server/src/domain/{dto,map}.ts` ·
`server/src/repositories/{read,write}.ts` ·
`server/src/services/bootstrap.ts` ·
`server/src/routes/{_db,bootstrap,actions,assessments,trainings}.ts` ·
`client/src/api/client.ts` · `client/src/data/{dataset,reference}.ts` ·
`docs/DATABASE-MAPPING.md` · `scripts/{verify-api.mjs,verify-ui.tsx,verify-no-mock.mjs,README.md}` ·
`RAPPORT.md`

### Modifiés (principaux)

`server/src/index.ts` · `server/src/routes/{index,health,employees,kpis,sors}.ts` ·
`server/src/lib/{env,score}.ts` · `client/src/hooks/useApp.tsx` ·
`client/src/types/index.ts` · `client/src/data/analytics.ts` · `client/src/charts/index.tsx` ·
`client/src/components/{domain/FiltersBar,layout/AppShell,layout/Header,layout/CommandPalette}.tsx` ·
`client/src/modals/{SorModal,ActionModal,AssessmentModal,TrainingModal}.tsx` ·
`client/src/pages/*` (13 écrans) · `package.json` · `.env.example` · `netlify.toml` ·
`README.md` · `.github/workflows/ci.yml`

### Supprimés (8)

`client/src/data/mock.ts` · `server/src/data/teams.ts` · `server/src/data/employees.ts` ·
`server/src/store/sorStore.ts` · `supabase/seed.sql` · `scripts/seed.mjs` ·
`netlify/functions/{sor,health}.ts`

`supabase/migrations/0001_init.sql` est **inchangé** : aucune migration n'a été écrite ni
exécutée sur quelque base que ce soit.

---

## 6. Tests réellement effectués

| Commande | Résultat |
|---|---|
| `pnpm typecheck` (`tsc --noEmit`, client + serveur) | ✅ 0 erreur |
| `pnpm build` (bundle web) | ✅ `dist/index.html` généré |
| `pnpm build:server` (bundle API) | ✅ `dist-server/index.js` généré |
| `pnpm verify:api` | ✅ **33/33** vérifications |
| `pnpm verify:ui` (SSR des 13 écrans × 3 états) | ✅ **39/39** rendus |
| `pnpm verify:no-mock` | ✅ 44 fichiers client analysés, aucun jeu de démonstration |

### Ce que `verify:api` couvre réellement

PostgREST simulé en mémoire (aucune connexion Supabase) + API compilée lancée en process réel :

- base vide → `200`, toutes collections `[]`, KPI à `0`, `topPerformers []` ;
- mapping complet (équipe, superviseur, employé, SOR, action, évaluation, formation) ;
- score global pondéré calculé = `75` pour `90/80/70/60/50` (30/25/20/15/10) ;
- date/heure SOR dérivées de `observed_at`, département repris de l'équipe ;
- `POST /api/sors` → `201` + ligne réellement présente dans la table simulée ;
- description < 20 → `422` ; risque élevé sans action corrective → `422 CORRECTIVE_ACTION_REQUIRED` ;
- `PATCH /api/sors/:id` → statut confirmé par la base ;
- `POST /api/actions` → `201` + persistance ;
- note extrême sans preuve → `422 EVIDENCE_REQUIRED` ;
- base non configurée → `503 DB_NOT_CONFIGURED` **sans aucune donnée** ;
- base injoignable → `503 DB_UNAVAILABLE` ;
- RLS → `403 DB_FORBIDDEN` ;
- table absente → `502 DB_SCHEMA_MISMATCH`.

### Ce que `verify:ui` couvre réellement

Rendu React (`renderToString`) des 13 écrans dans trois états : dataset vide, dataset rempli
(données réelles), et erreur de connexion. Aucun `NaN`, aucun `undefined` affiché, aucun
plantage. En état « vide » et « erreur », aucune donnée n'apparaît ; en état « rempli »,
l'employé et l'équipe réels sont bien rendus.

### Ce qui n'a PAS été testé (et ne peut pas l'être ici)

- **Aucune connexion à la base réelle** : `SUPABASE_URL` / clés absentes et instance non
  accessible depuis cet environnement. Le mapping est validé contre le schéma fourni, pas
  contre la production.
- Aucun test manuel dans un navigateur (pas de navigateur dans l'environnement) ; les
  interactions (ouverture de modales, saisie) ne sont couvertes que par le typage et la
  lecture de code.
- Aucune vérification des politiques RLS réelles (seul le cas `403` est simulé).
- Aucun build Android (SDK absent).
- Non vérifié : compatibilité exacte avec les applications terrain/admin (code non fourni).

---

## 7. Ce qui reste volontairement à `null` / `""` / `[]`

Historique de performance · objectifs individuels · compétences · notes de management des
superviseurs · historique des actions · pièces jointes SOR · e-mail/téléphone des employés ·
lieu et description de formation · paramètres de pondération (appliqués à la session
seulement) · utilisateur connecté (configuration).

Détail et options de résolution : `docs/DATABASE-MAPPING.md` § 6.

---

## 8. Pour finaliser la compatibilité (à fournir)

1. **Le schéma réel** : `pg_dump --schema-only --no-owner --no-privileges "$DATABASE_URL" > schema-prod.sql`.
2. **Les objets annexes** utilisés par les applications existantes : vues, fonctions RPC,
   triggers, éventuelle API intermédiaire (`\dv`, `\df`, `pg_get_viewdef`).
3. **La règle de numérotation des `ref`** (SOR, actions, évaluations, formations) si elle est
   imposée, pour ne pas générer un format inattendu côté écosystème.
4. **Les tables/colonnes** contenant, le cas échéant, l'historique de performance, les
   objectifs, les pièces jointes ou les notes de management — aujourd'hui absentes du schéma
   fourni.

Avec ces éléments, l'ajustement se limite à `server/src/db/schema.ts` (noms de tables et de
colonnes), `server/src/domain/map.ts` (conversion) et, si de nouvelles relations existent,
au repository concerné. Aucune autre couche ne connaît les noms de colonnes.

---

## 9. Notes d'exploitation

- Variables indispensables : `SUPABASE_URL`, `SUPABASE_ANON_KEY` (serveur uniquement).
- `DB_AUTH_MODE=forward` : les droits réels sont ceux du JWT transmis par le client. Si
  l'application est utilisée sans JWT, la clé anonyme s'applique et RLS limite les lectures.
  C'est un choix volontaire : SOR-AB ne contourne pas la sécurité existante.
- Le déploiement statique (Netlify/Pages) n'embarque plus de fonction API : définir
  `VITE_API_URL` vers l'API Express.
- `pnpm verify:api` et `pnpm verify:ui` sont exécutables hors ligne dans la CI.

---

## 10. Addendum — verrouillage lecture seule et outils de diagnostic

Ajouts de cette itération, avant toute modification du mapping :

- **Verrou d'écriture `DB_READ_ONLY`, actif par défaut** (`server/src/db/config.ts`,
  `server/src/db/client.ts`) : toute requête `POST`/`PATCH` est refusée
  (`403 DB_READ_ONLY`) **avant** d'atteindre la base. Vérifié : aucune ligne insérée.
- **`scripts/inspect-sql-schema.mjs`** : analyse d'un export `pg_dump` (tables, colonnes,
  types, PK, FK avec `ON DELETE`, vues, fonctions, RLS) + écart avec les 9 entités SOR-AB.
  Validé sur `0001_init.sql` (9 tables, 15 FK) et sur une syntaxe `pg_dump` avec
  `ALTER TABLE ONLY ... ADD CONSTRAINT`.
- **`scripts/inspect-schema-results.mjs`** : analyse des résultats `information_schema`
  (TSV/CSV/pipe) et production d'une **matrice de capacité SOR-AB** distinguant
  `exploitable`, `à reconstruire`, `insuffisant` et `NON DISPONIBLE`, avec la raison.
- `verify:api` étendu à 36 contrôles (dont le verrou lecture seule).

**Le mapping n'a pas été modifié** : les résultats `information_schema` de la base réelle
n'ont pas été reçus, et aucune colonne n'est supposée exister.

### 10.1 Verrou lecture seule — couverture complète des voies d'écriture

Une première version ne bloquait qu'au niveau du client PostgREST. Le test a montré que
deux routes (`POST /api/sors`, `POST /api/actions`) exécutaient d'abord une **lecture de
contrôle** (`teamExists`) : l'écriture était bien refusée, mais une requête partait quand
même. Correction :

- `server/src/db/guard.ts` — point de refus unique `assertWritesAllowed(method)` :
  seuls `GET`/`HEAD`/`OPTIONS` passent. Tout autre verbe, y compris inconnu, est refusé.
- `server/src/routes/index.ts` — ce garde est le **premier middleware** de `/api` : refus
  avant le handler, donc avant toute lecture de contrôle.
- `server/src/db/client.ts` — second appel du garde dans `request()`, avant la
  configuration, l'URL et `fetch` ; ajout de `delete()` et `rpc()` pour que ces deux
  chemins soient couverts au lieu d'être improvisés ailleurs.
- `parseReadOnly()` : seule la valeur exacte `false` lève le verrou ; `0`, `no`, `off`,
  `flase`, une valeur vide ou absente laissent la lecture seule active.

Preuves : `verify:readonly` (37 contrôles) et `verify:api` (53 contrôles) montrent
0 requête émise pour `POST` (insert simple et en lot), `PATCH`, `DELETE`, `upsert`
(`merge-duplicates`) et `rpc()`, sur les 8 routes d'écriture et directement sur le client.
