-- ═══════════════════════════════════════════════════════════════
-- SOR-AB — Formulaire n°6 (Annexe S-HSE-27)
-- Contrats de sous-traitance + soumissions publiques du reporting HSE
-- ═══════════════════════════════════════════════════════════════
--
-- Comme `0001_init.sql`, ce fichier est une DOCUMENTATION du schéma attendu.
-- Il n'est jamais exécuté automatiquement par l'application : à appliquer
-- manuellement (ou via la migration Supabase du projet) après relecture,
-- en particulier des policies RLS de `form6_submissions`, qui autorisent
-- une écriture anonyme — un choix délibéré (formulaire public sans
-- connexion) qui doit être validé explicitement avant mise en production.

-- ── Contrats de sous-traitance ──────────────────────────────────
-- Bloc d'en-tête du Formulaire n°6 : Contrat N° / Libellé / Chef de projet /
-- Entreprise / Durée des travaux / Fréquence de suivi. Chargé en lecture
-- seule par la page publique (aucun champ de ce bloc n'y est saisissable).
create table if not exists public.contracts (
  id               uuid primary key default uuid_generate_v4(),
  numero_contrat   text not null unique,
  libelle          text not null,
  chef_de_projet   text not null,
  entreprise       text not null,
  duree_travaux    text not null,
  frequence_suivi  text not null
                   check (frequence_suivi in ('Hebdomadaire', 'Mensuelle')),
  created_at       timestamptz not null default now()
);

-- ── Soumissions du Formulaire n°6 ───────────────────────────────
-- Une ligne = un formulaire rempli et imprimé en PDF pour une période
-- donnée. Les colonnes reprennent une à une les 8 indicateurs du tableau
-- de l'Annexe S-HSE-27 (voir Formulaire_N_6_SVN_MP1_11_2026.pdf) :
--   heures travaillées, accidents avec/sans arrêt, taux actions accident,
--   nombre de SPA, nombre de SOR, taux actions SOR, taux actions évaluations
-- `taux_actions_accident` et `nb_spa` sont nullables : le PDF de référence
-- porte "NA" sur ces deux cases lorsque la donnée ne s'applique pas
-- (ex. aucun accident sur la période) — l'application ne doit jamais
-- remplacer "NA" par 0.
create table if not exists public.form6_submissions (
  id                          uuid primary key default uuid_generate_v4(),
  contract_id                 uuid not null references public.contracts(id) on delete restrict,
  periode_debut               date not null,
  periode_fin                 date not null check (periode_fin >= periode_debut),
  heures_travaillees          numeric(9,2) not null default 0 check (heures_travaillees >= 0),
  accidents_avec_arret        smallint not null default 0 check (accidents_avec_arret >= 0),
  accidents_sans_arret        smallint not null default 0 check (accidents_sans_arret >= 0),
  taux_actions_accident       numeric(5,2) check (taux_actions_accident between 0 and 100),
  nb_spa                      smallint check (nb_spa >= 0),
  nb_sor                      smallint not null default 0 check (nb_sor >= 0),
  taux_actions_sor            numeric(5,2) check (taux_actions_sor between 0 and 100),
  taux_actions_evaluations    numeric(5,2) check (taux_actions_evaluations between 0 and 100),
  -- Commentaire libre par indicateur : { "heuresTravaillees": "...", ... }.
  observations                jsonb not null default '{}'::jsonb,
  -- Image de la signature capturée sur le formulaire (data URL ou URL de
  -- stockage Supabase — au choix de l'implémentation finale du composant
  -- de signature).
  signature_image_url         text,
  -- URL du PDF généré, si le PDF est conservé côté stockage plutôt que
  -- régénéré à la volée depuis les colonnes ci-dessus.
  pdf_url                     text,
  created_at                  timestamptz not null default now()
);
create index if not exists form6_submissions_contract_idx on public.form6_submissions(contract_id);
create index if not exists form6_submissions_periode_idx on public.form6_submissions(periode_debut, periode_fin);

-- ── RLS ─────────────────────────────────────────────────────────
alter table public.contracts          enable row level security;
alter table public.form6_submissions  enable row level security;

-- `contracts` : lecture nécessaire à la page PUBLIQUE pour afficher le bloc
-- contrat en lecture seule, donc ouverte à `anon` en plus de `authenticated`
-- (contrairement aux autres tables du schéma, toutes réservées aux comptes
-- admin). Aucune écriture anonyme : la création/modification d'un contrat
-- reste une opération admin.
create policy "read anon"          on public.contracts for select to anon          using (true);
create policy "read authenticated" on public.contracts for select to authenticated using (true);
create policy "write authenticated" on public.contracts for insert to authenticated with check (true);
create policy "update authenticated" on public.contracts for update to authenticated using (true);

-- `form6_submissions` : la page publique peut UNIQUEMENT insérer — jamais
-- lire, modifier ou lister les soumissions d'autrui. La consultation
-- (historique, export Excel) reste réservée au back-office authentifié.
create policy "insert anon"        on public.form6_submissions for insert to anon          with check (true);
create policy "insert authenticated" on public.form6_submissions for insert to authenticated with check (true);
create policy "read authenticated" on public.form6_submissions for select to authenticated using (true);
