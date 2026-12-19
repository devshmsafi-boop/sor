alter table public.sor_observations alter column team_id drop not null;

alter table public.sor_observations
  add column if not exists observer_name text,
  add column if not exists cause_classification text,
  add column if not exists report_details jsonb not null default '{}'::jsonb,
  add column if not exists pdf_url text;

grant insert (
  ref,
  observed_at,
  observer_name,
  team_id,
  observer_id,
  employee_id,
  zone,
  category,
  type,
  risk_level,
  description,
  immediate_action,
  root_cause,
  corrective_action,
  status,
  cause_classification,
  report_details,
  pdf_url
) on public.sor_observations to anon;

drop policy if exists "insert public sor" on public.sor_observations;
create policy "insert public sor" on public.sor_observations
  for insert to anon
  with check (
    status = 'Open'
    and team_id is null
    and observer_id is null
    and employee_id is null
    and validated_by is null
    and validated_at is null
  );

notify pgrst, 'reload schema';
