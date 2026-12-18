create or replace function public.prevent_audit_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'audit_logs is append-only; updates and deletes are forbidden.';
end;
$$;

drop trigger if exists trg_audit_logs_no_update on public.audit_logs;
create trigger trg_audit_logs_no_update before update on public.audit_logs for each row execute function public.prevent_audit_mutation();

drop trigger if exists trg_audit_logs_no_delete on public.audit_logs;
create trigger trg_audit_logs_no_delete before delete on public.audit_logs for each row execute function public.prevent_audit_mutation();

create or replace function public.guard_profile_role_change()
returns trigger language plpgsql security definer as $$
declare
  caller_role text;
begin
  if new.role is distinct from old.role then
    select role into caller_role from public.profiles where id = auth.uid();
    if caller_role is distinct from 'admin' then
      raise exception 'Only an administrator can change user roles.';
    end if;
    if old.role = 'admin' and caller_role is distinct from 'admin' then
      raise exception 'Cannot modify an administrator role.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_role_guard on public.profiles;
create trigger trg_profiles_role_guard before update on public.profiles for each row execute function public.guard_profile_role_change();

create or replace function public.upsert_batched_notification(
  p_recipient_id uuid,
  p_actor_id uuid,
  p_event_type text,
  p_entity_type text,
  p_batch_key text,
  p_title text,
  p_message text,
  p_link text default null,
  p_window_minutes int default 10
)
returns uuid language plpgsql security definer as $$
declare
  existing_id uuid;
begin
  if p_batch_key is not null then
    select id into existing_id
    from public.notifications
    where recipient_id = p_recipient_id
      and batch_key = p_batch_key
      and is_read = false
      and created_at >= now() - make_interval(mins => p_window_minutes)
    order by created_at desc
    limit 1;

    if existing_id is not null then
      update public.notifications
      set title = p_title,
          message = p_message,
          link = coalesce(p_link, link),
          created_at = now()
      where id = existing_id;
      return existing_id;
    end if;
  end if;

  insert into public.notifications (recipient_id, actor_id, event_type, entity_type, batch_key, title, message, link)
  values (p_recipient_id, p_actor_id, p_event_type, p_entity_type, p_batch_key, p_title, p_message, p_link)
  returning id into existing_id;

  return existing_id;
end;
$$;
