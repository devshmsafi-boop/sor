# SOR-AB — Correspondance avec la base de données de référence

> **Statut : à valider.** Le seul schéma SQL fourni avec la demande est
> `supabase/migrations/0001_init.sql`. Aucun export de la base réellement
> exploitée en production (dump `pg_dump --schema-only`) ni le code des
> applications terrain / administration n'était présent dans l'archive
> transmise. La correspondance ci-dessous est donc établie **sur ce schéma**,
> et toutes les dépendances au schéma sont isolées dans deux fichiers pour
> être ajustées en quelques minutes si la base réelle diffère :
>
> - `server/src/db/schema.ts` — noms de tables, colonnes lues, listes issues des contraintes `CHECK`
> - `server/src/domain/map.ts` — conversion ligne SQL → objet exposé par l'API
>
> Pour finaliser la vérification, fournir :
>
> ```bash
> pg_dump --schema-only --no-owner --no-privileges "$DATABASE_URL" > schema-prod.sql
> ```
>
> ainsi que, si les applications existantes passent par des vues, fonctions ou
> une API intermédiaire : leur définition (`\df`, `\dv`, `pg_get_viewdef`) ou
> la spécification de l'API.

---

## 1. Principe

1. **Une seule source de vérité** : la base de référence. SOR-AB ne crée ni ne
   modifie aucune table, aucune colonne, aucune politique RLS.
2. **Aucune donnée métier dans le code** : ni employé, ni équipe, ni zone, ni
   observation, ni KPI, ni libellé d'organisation. Les valeurs neutres
   autorisées sont `0`, `""`, `[]`, `null`.
3. **Aucune migration exécutée** : `0001_init.sql` est conservé comme
   documentation du schéma attendu ; il n'est jamais appliqué automatiquement.
4. **Aucun repli silencieux** : une erreur base (non configurée, injoignable,
   RLS, schéma) produit une erreur API explicite ; l'interface affiche un
   bandeau d'erreur et des collections vides.

---

## 2. Accès à la base

| Élément | Choix retenu | Raison |
|---|---|---|
| Protocole | PostgREST (API REST Supabase) via `fetch`, sans dépendance supplémentaire | compatible avec l'écosystème Supabase déjà en place, aucun driver à ajouter |
| Authentification | JWT de l'utilisateur **transmis tel quel** (`DB_AUTH_MODE=forward`, défaut) | les politiques RLS existantes s'appliquent exactement comme pour les applications terrain et administration |
| Rôle service | désactivé par défaut ; nécessite `DB_AUTH_MODE=service` **et** `DB_ALLOW_SERVICE_ROLE=true` | ne jamais contourner RLS par accident |
| Secrets | uniquement côté serveur (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) | le navigateur ne parle qu'à `/api` |
| Schéma | `public` par défaut (`DB_SCHEMA`) | surchargable sans toucher au code |

---

## 3. Correspondance table par table

### `teams` → `TeamDTO`

| Colonne | Champ API | Remarque |
|---|---|---|
| `id` | `id` | |
| `code`, `name`, `department`, `site`, `zone`, `shift` | idem | |
| — | `supervisorId` | déduit de `supervisors.team_id` (premier superviseur de l'équipe), `null` sinon |

### `supervisors` → `SupervisorDTO`

| Colonne | Champ API | Remarque |
|---|---|---|
| `id`, `full_name` → `name`, `email`, `phone`, `hired_at`, `team_id` | idem | |
| — | `role` | **absent du schéma** → `""` |
| — | `leadership`, `organization`, `operationalFollowUp`, `hseManagement`, `communication`, `development` | **absents du schéma** → `null` (affiché « — », jamais une note inventée) |

### `employees` → `EmployeeDTO`

| Colonne | Champ API | Remarque |
|---|---|---|
| `full_name` | `name`, `firstName`, `lastName` | découpage sur le premier espace |
| `badge`, `job_title`, `team_id`, `supervisor_id`, `department`, `hired_at`, `status`, `evaluation_coverage` | idem | |
| `productivity`, `quality`, `behavior`, `hse`, `teamwork` | `scores.*` | `numeric` PostgREST → `number` |
| `trend` | `trend` | |
| — | `overall` | calculé : 30/25/20/15/10, identique à `public.employee_overall_score()` |
| — | `email`, `phone` | **absents du schéma** → `""` |
| — | `shift` | repris de `teams.shift` (information réelle, non dupliquée) |
| — | `history`, `goals`, `skills` | **aucune table correspondante** → `[]` ; les courbes d'historique sont donc vides |

### `sor_observations` → `SorDTO`

| Colonne | Champ API | Remarque |
|---|---|---|
| `id`, `ref`, `observer_id`, `employee_id`, `team_id`, `zone`, `category`, `type`, `risk_level`, `description`, `immediate_action`, `root_cause` → `rootCause`, `corrective_action` → `correctiveAction`, `status`, `validated_by` → `validatedBy` | idem | |
| `observed_at` | `observedAt`, `date`, `time` | date/heure locales du serveur, dérivées du timestamp |
| — | `department` | repris de `teams.department` |
| — | `attachments` | **aucune table de pièces jointes** → `[]` ; le formulaire n'accepte plus de fichiers et l'écran de détail l'indique explicitement |

### `action_plans` → `ActionDTO`

| Colonne | Champ API |
|---|---|
| `id`, `ref`, `title`, `description`, `sor_id` → `sorId`, `team_id`, `owner_id` → `ownerId`, `priority`, `created_at` → `createdAt`, `due_date` → `dueDate`, `status`, `progress` | idem |
| — | `history` : **aucune table d'historique** → `[]` |

### `assessments` + `assessment_scores` → `AssessmentDTO`

| Colonne | Champ API | Remarque |
|---|---|---|
| `assessments.*` | `id`, `ref`, `employeeId`, `evaluatorId`, `period`, `status`, `strengths`, `improvements`, `recommendedActions`, `employeeFeedback`, `justification`, `submittedAt`, `createdAt` | |
| `overall` | `overall` | valeur stockée si présente, sinon recalculée depuis les notes (0 si aucune note) |
| `assessment_scores.criterion_id` / `score` / `evidence` | `scores[criterion_id] = { criterionId, score, evidence }` | les critères proviennent du modèle de notation applicatif (22 critères), dont l'identifiant est stocké tel quel |

### `training_sessions` + `training_attendance` → `TrainingDTO`

| Colonne | Champ API | Remarque |
|---|---|---|
| `training_sessions.*` | `id`, `ref`, `title`, `category`, `trainer`, `date`, `durationHours`, `teamId`, `status`, `completionRate`, `skills`, `required` | |
| `training_attendance` (lignes de la session) | `participantIds` | `attended` distingue la présence effective, non exposée par l'écran actuel |
| — | `location`, `description` | **absents du schéma** → `""` |

### `contracts` → `ContractDTO`

| Colonne | Champ API | Remarque |
|---|---|---|
| `id`, `numero_contrat` → `numeroContrat`, `libelle`, `chef_de_projet` → `chefDeProjet`, `entreprise`, `duree_travaux` → `dureeTravaux`, `frequence_suivi` → `frequenceSuivi`, `created_at` → `createdAt` | idem | Bloc d'en-tête du Formulaire n°6 (Annexe S-HSE-27), chargé en lecture par la page publique via `GET /api/contracts/:id` |

### `form6_submissions` → `Form6SubmissionDTO`

| Colonne | Champ API | Remarque |
|---|---|---|
| `id`, `contract_id` → `contractId`, `nb_sor` → `nbSor`, `created_at` → `createdAt` | idem | |
| `periode_debut` → `periodeDebut`, `periode_fin` → `periodeFin` | `YYYY-MM-DD` | |
| `heures_travaillees` → `heuresTravaillees`, `accidents_avec_arret` → `accidentsAvecArret`, `accidents_sans_arret` → `accidentsSansArret` | idem | |
| `taux_actions_accident` → `tauxActionsAccident`, `nb_spa` → `nbSpa`, `taux_actions_sor` → `tauxActionsSor`, `taux_actions_evaluations` → `tauxActionsEvaluations` | `number \| null` | **nullable** : le PDF de référence porte « NA » sur certaines cases (ex. aucun accident sur la période) — `null` reste `null`, jamais recalculé en `0` |
| `observations` (jsonb) | `observations` | commentaire libre par indicateur, `{}` si absent |
| `signature_image_url` → `signatureImageUrl`, `pdf_url` → `pdfUrl` | idem | |

---

## 4. Valeurs autorisées (contraintes `CHECK`)

Ces listes sont lues depuis `server/src/db/schema.ts` et servies par l'API
(`reference`) : les formulaires ne peuvent pas proposer une valeur que la base
refuserait.

- `sor_observations.category` : 8 valeurs
- `sor_observations.type` : `Positive`, `Improvement`
- `sor_observations.risk_level` / `action_plans.priority` : `Low`, `Medium`, `High`, `Critical`
- `sor_observations.status` : `Open`, `In review`, `Action assigned`, `Closed`
- `action_plans.status` : `New`, `In progress`, `Pending verification`, `Completed`, `Overdue`
- `assessments.status` : `Draft`, `Pending validation`, `Validated`
- `training_sessions.category` / `status`
- `employees.status` : `active`, `training`, `on-leave`, `review`

Les **services** et les **zones** ne sont pas des tables de référence : ce sont
des colonnes texte. Aucune liste n'est codée en dur, elles sont déduites des
données réellement présentes (`departments()`, `zones()`).

---

## 5. Écritures

| Route | Table | Points de vigilance |
|---|---|---|
| `POST /api/sors` | `sor_observations` | `description ≥ 20`, `immediate_action` obligatoire, `corrective_action` obligatoire si `Improvement` + `High`/`Critical` (contrainte `high_risk_requires_action`), `team_id` vérifié |
| `PATCH /api/sors/:id` | `sor_observations` | `validated_at = now()` lors du passage à `Closed` |
| `POST /api/actions`, `PATCH /api/actions/:id` | `action_plans` | `title ≥ 5`, `due_date` au format `YYYY-MM-DD`, `progress` borné 0–100 |
| `POST/PATCH /api/assessments` | `assessments` + `assessment_scores` | `extreme_rating_requires_evidence` validée avant l'écriture ; upsert sur `(assessment_id, criterion_id)` |
| `POST /api/trainings`, `PATCH /api/trainings/:id` | `training_sessions` + `training_attendance` | participants insérés dans `training_attendance` |
| `POST /api/form6` | `form6_submissions` | **route publique, sans authentification** : `periode_fin ≥ periode_debut`, `contract_id` vérifié, taux bornés 0–100. Autorisée par la policy RLS `insert to anon` (voir `0002_formulaire6.sql`) ; refusée par le verrou `DB_READ_ONLY` global tant qu'il n'a pas été explicitement désactivé |

**Références (`ref`)** : `sor_observations.ref`, `action_plans.ref`,
`assessments.ref` et `training_sessions.ref` sont `NOT NULL UNIQUE` sans
valeur par défaut. Le serveur génère donc `PREFIX-ANNÉE-XXXXX` et réessaie en
cas de collision (`23505`). Si l'écosystème existant impose un format, fournir
la règle de numérotation : c'est le seul point où SOR-AB invente une valeur,
et uniquement pour satisfaire une contrainte `NOT NULL`.

Une écriture n'est annoncée comme réussie qu'après la réponse de la base
(`Prefer: return=representation`), puis un rechargement du dataset confirme
l'état réel.

---

## 6. Informations demandées par SOR-AB mais absentes du schéma

| Information | Impact | Décision |
|---|---|---|
| Historique mensuel de performance | courbes de tendance | vides (`history: []`), aucun historique simulé |
| Objectifs individuels | carte « goals » | vides |
| Compétences / radar | radar vide | vides |
| Notes de management des superviseurs | score superviseur | `null` → « — » |
| Historique des actions | journal d'action | vide |
| Pièces jointes SOR | upload | désactivé (message explicite) |
| E-mail / téléphone des employés | annuaire | `""` |
| Lieu / description de formation | fiche formation | `""` |
| Paramètres (pondérations, thème organisation) | écran Réglages | appliqués à la session seulement, non persistés |
| Utilisateur connecté | header | `APP_USER_*` (configuration) ou vide |

Si l'une de ces informations existe dans la base réelle (autre nom de table ou
de colonne, vue dédiée), indiquer laquelle : l'ajout se limite alors à
`server/src/db/schema.ts`, `server/src/domain/map.ts` et au repository
concerné.

---

## 7. Mode lecture seule et diagnostic du schéma réel

**Verrou d'écriture actif par défaut** : `DB_READ_ONLY`. Seule la valeur exacte
`false` (insensible à la casse, espaces ignorés) lève le verrou ; toute autre
valeur — absente, vide, `0`, `no`, `off`, `flase`… — maintient la lecture seule.

Deux barrières, dans cet ordre :

1. **Routeur Express** (premier middleware de `/api`) : toute méthode autre que
   `GET`/`HEAD`/`OPTIONS` est refusée **avant le handler**. Aucune lecture de
   contrôle n'est exécutée, aucune requête ne part.
2. **Client PostgREST** (`request()`) : défense en profondeur, couvre les appels
   qui ne passent pas par une route HTTP — `insert()` (POST, y compris en lot),
   `update()` (PATCH), `delete()` (DELETE), `upsert()` (POST
   `resolution=merge-duplicates`), `rpc()` (`POST /rest/v1/rpc/<fn>`).

Dans les deux cas : `403 DB_READ_ONLY`, aucune ligne créée ni modifiée. Aucun
`fetch` vers la base n'existe en dehors de `server/src/db/client.ts` (vérifié
automatiquement). Le passage à `DB_READ_ONLY=false` est une décision explicite,
à prendre après validation du diagnostic.

Deux outils de diagnostic, sans connexion ni écriture :

```bash
# 1. Export SQL complet (pg_dump)
pnpm inspect:schema schema-prod.sql
pnpm inspect:schema schema-prod.sql --table rapports_lf

# 2. Résultats des requêtes information_schema (colonnes + contraintes)
pnpm diagnose:schema resultats.txt
pnpm diagnose:schema resultats.txt --json
```

`diagnose:schema` produit la liste des tables/colonnes/contraintes, le graphe
des relations et une **matrice de capacité SOR-AB** : pour chaque information
dont l'application a besoin, la colonne réelle qui pourrait la porter
(`exploitable`), celle qui ne suffit pas (`insuffisant`), celle à reconstruire
par jointure (`à reconstruire`) ou l'absence totale (`NON DISPONIBLE`), avec la
raison. Les rapprochements sont des heuristiques de nommage, à confirmer sur les
données.

## 8. Vérifications automatisées

```bash
pnpm typecheck        # TypeScript strict (client + serveur)
pnpm build            # bundle web
pnpm build:server     # bundle API
pnpm verify:api       # 33 contrôles API contre un PostgREST simulé
pnpm verify:ui        # 39 rendus (base vide / remplie / erreur)
pnpm verify:no-mock   # aucun jeu de données de démonstration
```

`verify:readonly` couvre : table de vérité de `DB_READ_ONLY` (16 valeurs),
refus de `insert`/`update`/`delete`/`upsert`/`rpc` avec **zéro requête** reçue
par le faux PostgREST, contrôle négatif (verrou levé → la requête part), et
absence de `fetch` direct hors du client. `verify:api` couvre : base vide,
mapping complet, calcul du score pondéré, les 8 routes d'écriture refusées
sans requête réseau, aucune ligne insérée,
création d'observation, validation `description`/action corrective,
changement de statut, création d'action, preuve obligatoire sur note extrême,
base non configurée (`503 DB_NOT_CONFIGURED`), base injoignable
(`503 DB_UNAVAILABLE`), RLS (`403 DB_FORBIDDEN`), table manquante
(`502 DB_SCHEMA_MISMATCH`).

Aucun test n'a été exécuté contre la base réelle : les variables
d'environnement et l'accès réseau à l'instance Supabase ne sont pas disponibles
dans cet environnement. La connexion réelle reste donc **à valider par
l'exploitant**.
