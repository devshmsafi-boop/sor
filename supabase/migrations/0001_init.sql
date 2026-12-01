-- ═══════════════════════════════════════════════════════════════
-- SOR-AB — schéma initial
-- Workforce Performance & HSE Intelligence
-- ═══════════════════════════════════════════════════════════════
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ── Référentiels ────────────────────────────────────────────────
create table if not exists public.teams (
  id           uuid primary key default uuid_generate_v4(),
  code         text not null unique,
  name         text not null,
  department   text not null,
  site         text not null default 'Jorf Lasfar',
  zone         text not null,
  shift        text not null,
  created_at   timestamptz not null default now()
);

create table if not exists public.supervisors (
  id           uuid primary key default uuid_generate_v4(),
  team_id      uuid not null references public.teams(id) on delete restrict,
  full_name    text not null,
  email        text not null unique,
  phone        text,
  hired_at     date,
  created_at   timestamptz not null default now()
);

create table if not exists public.employees (
  id                      uuid primary key default uuid_generate_v4(),
  badge                   text not null unique,
  full_name               text not null,
  job_title               text not null,
  team_id                 uuid not null references public.teams(id) on delete restrict,
  supervisor_id           uuid references public.supervisors(id) on delete set null,
  department              text not null,
  hired_at                date,
  status                  text not null default 'active'
                          check (status in ('active', 'training', 'on-leave', 'review')),
  productivity            numeric(5,2) not null default 0,
  quality                 numeric(5,2) not null default 0,
  behavior                numeric(5,2) not null default 0,
  hse                     numeric(5,2) not null default 0,
  teamwork                numeric(5,2) not null default 0,
  trend                   numeric(5,2) not null default 0,
  evaluation_coverage     boolean not null default false,
  created_at              timestamptz not null default now()
);
create index if not exists employees_team_idx on public.employees(team_id);
create index if not exists employees_department_idx on public.employees(department);

-- Score global pondéré (30/25/20/15/10)
create or replace function public.employee_overall_score(e public.employees)
returns numeric language sql immutable as $$
  select round((e.productivity * 0.30 + e.quality * 0.25 + e.behavior * 0.20 + e.hse * 0.15 + e.teamwork * 0.10)::numeric, 1);
$$;

-- ── SOR (Safety Observation Reports) ────────────────────────────
create table if not exists public.sor_observations (
  id               uuid primary key default uuid_generate_v4(),
  ref              text not null unique,
  observed_at      timestamptz not null default now(),
  observer_id      uuid references public.employees(id) on delete set null,
  employee_id      uuid references public.employees(id) on delete set null,
  team_id          uuid not null references public.teams(id) on delete restrict,
  zone             text not null,
  category         text not null check (category in (
                     'Safe behavior','At-risk behavior','Environment','Equipment',
                     'Work procedure','PPE','Organization','Other')),
  type             text not null check (type in ('Positive','Improvement')),
  risk_level       text not null check (risk_level in ('Low','Medium','High','Critical')),
  description      text not null check (char_length(description) >= 20),
  immediate_action text not null,
  root_cause       text,
  corrective_action text,
  status           text not null default 'Open'
                   check (status in ('Open','In review','Action assigned','Closed')),
  validated_by     text,
  validated_at     timestamptz,
  created_at       timestamptz not null default now(),
  constraint high_risk_requires_action
    check (type <> 'Improvement' or risk_level not in ('High','Critical') or corrective_action is not null)
);
create index if not exists sor_team_idx on public.sor_observations(team_id);
create index if not exists sor_status_idx on public.sor_observations(status);

-- ── Plans d'action ──────────────────────────────────────────────
create table if not exists public.action_plans (
  id           uuid primary key default uuid_generate_v4(),
  ref          text not null unique,
  title        text not null,
  description  text,
  sor_id       uuid references public.sor_observations(id) on delete set null,
  team_id      uuid not null references public.teams(id) on delete restrict,
  owner_id     uuid references public.employees(id) on delete set null,
  priority     text not null default 'Medium' check (priority in ('Low','Medium','High','Critical')),
  created_at   timestamptz not null default now(),
  due_date     date not null,
  status       text not null default 'New'
               check (status in ('New','In progress','Pending verification','Completed','Overdue')),
  progress     smallint not null default 0 check (progress between 0 and 100)
);
create index if not exists actions_status_idx on public.action_plans(status);
create index if not exists actions_owner_idx on public.action_plans(owner_id);

-- ── Évaluations comportementales ────────────────────────────────
create table if not exists public.assessments (
  id                  uuid primary key default uuid_generate_v4(),
  ref                 text not null unique,
  employee_id         uuid not null references public.employees(id) on delete cascade,
  evaluator_id        uuid references public.supervisors(id) on delete set null,
  period              text not null,
  status              text not null default 'Draft'
                      check (status in ('Draft','Pending validation','Validated')),
  overall             numeric(5,2),
  strengths           text,
  improvements        text,
  recommended_actions text,
  employee_feedback   text,
  justification       text,
  submitted_at        timestamptz,
  created_at          timestamptz not null default now()
);

create table if not exists public.assessment_scores (
  id            uuid primary key default uuid_generate_v4(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  criterion_id  text not null,
  score         smallint check (score between 1 and 5),
  evidence      text,
  -- une note 1, 2 ou 5 exige une justification factuelle
  constraint extreme_rating_requires_evidence
    check (score is null or score = 3 or score = 4 or char_length(coalesce(evidence,'')) >= 10),
  unique (assessment_id, criterion_id)
);

-- ── Formation ───────────────────────────────────────────────────
create table if not exists public.training_sessions (
  id             uuid primary key default uuid_generate_v4(),
  ref            text not null unique,
  title          text not null,
  category       text not null check (category in ('HSE','Technical','Behavioral','Operational','Leadership')),
  trainer        text not null,
  session_date   date not null,
  duration_hours smallint not null default 4,
  team_id        uuid references public.teams(id) on delete set null,
  status         text not null default 'Scheduled'
                 check (status in ('Completed','In progress','Scheduled','Expired','Cancelled')),
  completion_rate smallint not null default 0 check (completion_rate between 0 and 100),
  skills         text[] not null default '{}',
  required       boolean not null default false
);

create table if not exists public.training_attendance (
  session_id  uuid not null references public.training_sessions(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  attended    boolean not null default false,
  primary key (session_id, employee_id)
);

-- ── RLS ─────────────────────────────────────────────────────────
alter table public.teams                enable row level security;
alter table public.supervisors          enable row level security;
alter table public.employees            enable row level security;
alter table public.sor_observations     enable row level security;
alter table public.action_plans         enable row level security;
alter table public.assessments          enable row level security;
alter table public.assessment_scores    enable row level security;
alter table public.training_sessions    enable row level security;
alter table public.training_attendance  enable row level security;

-- Lecture pour tout utilisateur authentifié
create policy "read authenticated" on public.teams               for select to authenticated using (true);
create policy "read authenticated" on public.supervisors         for select to authenticated using (true);
create policy "read authenticated" on public.employees           for select to authenticated using (true);
create policy "read authenticated" on public.sor_observations    for select to authenticated using (true);
create policy "read authenticated" on public.action_plans         for select to authenticated using (true);
create policy "read authenticated" on public.assessments          for select to authenticated using (true);
create policy "read authenticated" on public.assessment_scores    for select to authenticated using (true);
create policy "read authenticated" on public.training_sessions    for select to authenticated using (true);
create policy "read authenticated" on public.training_attendance  for select to authenticated using (true);

-- Écriture des observations et actions par les utilisateurs authentifiés
create policy "write authenticated" on public.sor_observations   for insert to authenticated with check (true);
create policy "update authenticated" on public.sor_observations  for update to authenticated using (true);
create policy "write authenticated" on public.action_plans        for insert to authenticated with check (true);
create policy "update authenticated" on public.action_plans       for update to authenticated using (true);
create policy "write authenticated" on public.assessments         for all    to authenticated using (true) with check (true);
create policy "write authenticated" on public.assessment_scores   for all    to authenticated using (true) with check (true);

-- ── Vues analytiques ────────────────────────────────────────────
create or replace view public.v_team_performance as
select
  t.id                                            as team_id,
  t.code,
  t.name,
  t.department,
  count(e.id)                                     as headcount,
  coalesce(round(avg(public.employee_overall_score(e)), 1), 0) as overall,
  coalesce(round(avg(e.productivity), 1), 0)      as productivity,
  coalesce(round(avg(e.quality), 1), 0)           as quality,
  coalesce(round(avg(e.hse), 1), 0)               as hse
from public.teams t
left join public.employees e on e.team_id = t.id
group by t.id, t.code, t.name, t.department;

create or replace view public.v_hse_summary as
select
  count(*) filter (where type = 'Positive')    as positives,
  count(*) filter (where type = 'Improvement') as improvements,
  count(*) filter (where status <> 'Closed')   as open_observations,
  count(*) filter (where risk_level in ('High','Critical')) as high_risk,
  round(100.0 * count(*) filter (where status = 'Closed') / greatest(count(*), 1), 1) as closure_rate
from public.sor_observations;
