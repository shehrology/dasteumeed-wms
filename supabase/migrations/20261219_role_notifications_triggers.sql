-- Role-based fan-out helper & triggers for delete and approval notifications
create or replace function public.notify_roles(
  p_roles text[],
  p_actor_id uuid,
  p_event_type text,
  p_entity_type text,
  p_title text,
  p_description text,
  p_link text default null,
  p_metadata jsonb default '{}'::jsonb
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recipient record;
  v_count integer := 0;
  v_has_description boolean;
  v_has_message boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'notifications' and column_name = 'description'
  ) into v_has_description;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'notifications' and column_name = 'message'
  ) into v_has_message;

  for v_recipient in
    select id
    from public.profiles
    where lower(coalesce(role, '')) = any (
      select lower(x) from unnest(p_roles) as x
    )
      and (p_actor_id is null or id <> p_actor_id)
  loop
    if v_has_description and v_has_message then
      insert into public.notifications (
        recipient_id, actor_id, event_type, entity_type, title, description, message, link, metadata, is_read
      ) values (
        v_recipient.id, p_actor_id, p_event_type, p_entity_type, p_title, p_description, p_description, p_link, p_metadata, false
      );
    elsif v_has_description then
      insert into public.notifications (
        recipient_id, actor_id, event_type, entity_type, title, description, link, metadata, is_read
      ) values (
        v_recipient.id, p_actor_id, p_event_type, p_entity_type, p_title, p_description, p_link, p_metadata, false
      );
    else
      insert into public.notifications (
        recipient_id, actor_id, event_type, entity_type, title, message, link, metadata, is_read
      ) values (
        v_recipient.id, p_actor_id, p_event_type, p_entity_type, p_title, p_description, p_link, p_metadata, false
      );
    end if;
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.notify_roles(text[], uuid, text, text, text, text, text, jsonb) from public;
grant execute on function public.notify_roles(text[], uuid, text, text, text, text, text, jsonb) to authenticated;

create or replace function public.trg_notify_record_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid;
  v_entity text := tg_table_name;
  v_record_id text;
begin
  if tg_op = 'DELETE' then
    v_actor := coalesce(auth.uid(), old.deleted_by);
    v_record_id := coalesce(old.id::text, '');
    perform public.notify_roles(
      array['finance', 'president'],
      v_actor,
      'record_deleted',
      v_entity,
      'Record Deleted',
      format('A %s record was deleted.', replace(v_entity, '_', ' ')),
      case when v_entity = 'statements' then '/finance/statements' else null end,
      jsonb_build_object('record_id', v_record_id, 'op', 'DELETE')
    );
    return old;
  elsif tg_op = 'UPDATE' then
    -- Soft delete notification
    if (new.deleted_at is not null and old.deleted_at is null) then
      v_actor := coalesce(auth.uid(), new.deleted_by);
      v_record_id := coalesce(new.id::text, '');
      perform public.notify_roles(
        array['finance', 'president'],
        v_actor,
        'record_deleted',
        v_entity,
        'Record Deleted',
        format('A %s record was deleted.', replace(v_entity, '_', ' ')),
        case when v_entity = 'statements' then '/finance/statements' else null end,
        jsonb_build_object('record_id', v_record_id, 'op', 'SOFT_DELETE')
      );
    end if;

    -- Approval notification
    if (new.status = 'approved' and coalesce(old.status, '') <> 'approved') then
      v_actor := coalesce(auth.uid(), new.approved_by);
      v_record_id := coalesce(new.id::text, '');
      perform public.notify_roles(
        array['admin', 'finance'],
        v_actor,
        'record_approved',
        v_entity,
        'Record Approved',
        format('A %s record was approved.', replace(v_entity, '_', ' ')),
        case when v_entity = 'statements' then '/admin/statements' else null end,
        jsonb_build_object('record_id', v_record_id, 'op', 'APPROVE')
      );
    end if;
    return new;
  end if;
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['donations', 'welfare_aid', 'statements'] loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('drop trigger if exists trg_%I_notify_events on public.%I;', t, t);
      execute format(
        'create trigger trg_%I_notify_events after update or delete on public.%I for each row execute function public.trg_notify_record_events();',
        t, t
      );
    end if;
  end loop;
end;
$$;
