create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
drop policy if exists "audit_logs_insert_auth" on public.audit_logs;
create policy "audit_logs_insert_auth" on public.audit_logs for insert with check (auth.uid() is not null);
drop policy if exists "audit_logs_select_admin_pres" on public.audit_logs;
create policy "audit_logs_select_admin_pres" on public.audit_logs for select using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'president'))
);

create table if not exists public.backup_runs (
  id uuid primary key default gen_random_uuid(),
  target text not null,
  status text not null,
  summary text,
  created_at timestamptz not null default now()
);
alter table public.backup_runs enable row level security;
drop policy if exists "backup_runs_select_admin" on public.backup_runs;
create policy "backup_runs_select_admin" on public.backup_runs for select using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

create or replace function public.enforce_approval_rules()
returns trigger language plpgsql security definer as $$
declare
  caller_role text;
begin
  if new.status is distinct from old.status and new.status in ('approved', 'rejected', 'correction_requested') then
    select role into caller_role from public.profiles where id = auth.uid();
    if caller_role is distinct from 'president' then
      raise exception 'Only the President can approve, reject, or request corrections.';
    end if;
    if old.created_by is not null and old.created_by = auth.uid() then
      raise exception 'Self-approval is forbidden.';
    end if;
  end if;
  if old.status = 'approved' and (new.amount is distinct from old.amount or new.status is distinct from old.status) then
    raise exception 'Approved records cannot be altered directly.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_donations_approval on public.donations;
create trigger trg_donations_approval before update on public.donations for each row execute function public.enforce_approval_rules();

drop trigger if exists trg_welfare_aid_approval on public.welfare_aid;
create trigger trg_welfare_aid_approval before update on public.welfare_aid for each row execute function public.enforce_approval_rules();
