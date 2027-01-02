BEGIN;

-- 1. Rename enum value (automatically updates profiles, pdf_studio_signatures,
--    audit_logs, CHECK constraints, indexes, and all 22 enum-typed RLS policies)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'user_role' AND e.enumlabel = 'finance'
  ) THEN
    ALTER TYPE public.user_role RENAME VALUE 'finance' TO 'finance_officer';
  END IF;
END $$;

-- 2. Update the 7 text-based RLS policies that PostgreSQL does not auto-update
DROP POLICY IF EXISTS "vq_update_status" ON public.verification_queries;
CREATE POLICY "vq_update_status" ON public.verification_queries
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role)::text = ANY (ARRAY['admin'::text, 'president'::text, 'finance_officer'::text, 'verification'::text])
    )
  );

DROP POLICY IF EXISTS "vq_verification_select" ON public.verification_queries;
CREATE POLICY "vq_verification_select" ON public.verification_queries
  FOR SELECT TO authenticated
  USING (
    (created_by = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role)::text = ANY (ARRAY['admin'::text, 'president'::text, 'finance_officer'::text, 'verification'::text])
    )
  );

DROP POLICY IF EXISTS "vqr_insert_staff" ON public.verification_query_responses;
CREATE POLICY "vqr_insert_staff" ON public.verification_query_responses
  FOR INSERT TO authenticated
  WITH CHECK (
    (author_id = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role)::text = ANY (ARRAY['admin'::text, 'president'::text, 'finance_officer'::text])
    )
  );

DROP POLICY IF EXISTS "vqr_select" ON public.verification_query_responses;
CREATE POLICY "vqr_select" ON public.verification_query_responses
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role)::text = ANY (ARRAY['admin'::text, 'president'::text, 'finance_officer'::text, 'verification'::text])
    )
  );

DROP POLICY IF EXISTS "Allow delete for admin and finance" ON public.welfare_aid_members;
CREATE POLICY "Allow delete for admin and finance" ON public.welfare_aid_members
  FOR DELETE TO authenticated
  USING (get_my_role() = ANY (ARRAY['admin'::text, 'finance_officer'::text]));

DROP POLICY IF EXISTS "Allow insert for finance and admin" ON public.welfare_aid_members;
CREATE POLICY "Allow insert for finance and admin" ON public.welfare_aid_members
  FOR INSERT TO authenticated
  WITH CHECK (get_my_role() = ANY (ARRAY['admin'::text, 'finance_officer'::text, 'president'::text]));

DROP POLICY IF EXISTS "Allow update for finance and admin" ON public.welfare_aid_members;
CREATE POLICY "Allow update for finance and admin" ON public.welfare_aid_members
  FOR UPDATE TO authenticated
  USING (get_my_role() = ANY (ARRAY['admin'::text, 'finance_officer'::text, 'president'::text]))
  WITH CHECK (get_my_role() = ANY (ARRAY['admin'::text, 'finance_officer'::text, 'president'::text]));

-- 3. Update all 14 live PL/pgSQL functions referencing 'finance'
CREATE OR REPLACE FUNCTION public.create_status_notification()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
    v_title TEXT;
    v_description TEXT;
    v_type TEXT;
    v_recipients UUID[];
    v_recipient_id UUID;
    v_entity_number TEXT;
    v_creator_id UUID;
    v_existing_id BIGINT;
    v_existing_count INT;
    v_batch_title TEXT;
    v_batch_numbers TEXT;
BEGIN
    IF TG_TABLE_NAME = 'donations' THEN
        v_entity_number := NEW.donation_number;
        v_creator_id := NEW.created_by;
        v_batch_title := 'New Donation Records Awaiting Your Review';
        IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
            v_type := 'submission';
        ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
            IF NEW.status = 'approved' THEN
                v_title := 'Donation Approved';
                v_description := 'Donation ' || COALESCE(v_entity_number, '') || ' has been approved by the President';
                v_type := 'approval';
            ELSIF NEW.status = 'rejected' THEN
                v_title := 'Donation Rejected';
                v_description := 'Donation ' || COALESCE(v_entity_number, '') || ' was rejected: ' || COALESCE(NEW.rejection_reason, 'No reason provided');
                v_type := 'rejection';
            ELSIF NEW.status = 'correction_requested' THEN
                v_title := 'Correction Requested';
                v_description := 'Correction requested for donation ' || COALESCE(v_entity_number, '') || ': ' || COALESCE(NEW.rejection_reason, 'No reason provided');
                v_type := 'correction';
            END IF;
        END IF;
    ELSIF TG_TABLE_NAME = 'welfare_aid' THEN
        v_entity_number := NEW.aid_number;
        v_creator_id := NEW.created_by;
        v_batch_title := 'New Welfare Aid Records Awaiting Your Review';
        IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
            v_type := 'submission';
        ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
            IF NEW.status = 'approved' THEN
                v_title := 'Welfare Aid Approved';
                v_description := 'Aid entry ' || COALESCE(v_entity_number, '') || ' has been approved by the President';
                v_type := 'approval';
            ELSIF NEW.status = 'rejected' THEN
                v_title := 'Welfare Aid Rejected';
                v_description := 'Aid entry ' || COALESCE(v_entity_number, '') || ' was rejected: ' || COALESCE(NEW.rejection_reason, 'No reason provided');
                v_type := 'rejection';
            ELSIF NEW.status = 'correction_requested' THEN
                v_title := 'Correction Requested';
                v_description := 'Correction requested for aid entry ' || COALESCE(v_entity_number, '') || ': ' || COALESCE(NEW.rejection_reason, 'No reason provided');
                v_type := 'correction';
            END IF;
        END IF;
    ELSIF TG_TABLE_NAME = 'statements' THEN
        v_entity_number := NEW.statement_number;
        v_creator_id := NEW.uploaded_by;
        v_batch_title := 'New Statement Records Awaiting Your Review';
        IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
            v_type := 'submission';
        ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
            IF NEW.status = 'approved' THEN
                v_title := 'Statement Approved';
                v_description := 'Statement ' || COALESCE(v_entity_number, '') || ' has been approved by the President';
                v_type := 'approval';
            ELSIF NEW.status = 'rejected' THEN
                v_title := 'Statement Rejected';
                v_description := 'Statement ' || COALESCE(v_entity_number, '') || ' was rejected: ' || COALESCE(NEW.rejection_reason, 'No reason provided');
                v_type := 'rejection';
            ELSIF NEW.status = 'correction_requested' THEN
                v_title := 'Correction Requested';
                v_description := 'Correction requested for statement ' || COALESCE(v_entity_number, '') || ': ' || COALESCE(NEW.rejection_reason, 'No reason provided');
                v_type := 'correction';
            END IF;
        END IF;
    END IF;

    IF v_type IS NULL THEN
        RETURN NEW;
    END IF;

    IF v_type = 'submission' THEN
        SELECT ARRAY_AGG(DISTINCT id) INTO v_recipients
        FROM public.profiles
        WHERE role IN ('president', 'admin') AND status = 'active';

        IF v_recipients IS NOT NULL AND array_length(v_recipients, 1) > 0 THEN
            FOREACH v_recipient_id IN ARRAY v_recipients
            LOOP
                IF v_recipient_id IS NULL THEN
                    CONTINUE;
                END IF;

                SELECT id, COALESCE((metadata->>'batch_count')::int, 1)
                INTO v_existing_id, v_existing_count
                FROM public.notifications
                WHERE recipient_id = v_recipient_id
                  AND type = 'submission'
                  AND entity_type = TG_TABLE_NAME
                  AND created_at >= NOW() - INTERVAL '10 minutes'
                ORDER BY created_at DESC
                LIMIT 1;

                IF v_existing_id IS NOT NULL THEN
                    v_existing_count := v_existing_count + 1;
                    v_batch_numbers := COALESCE(
                        (SELECT metadata->>'entity_numbers' FROM public.notifications WHERE id = v_existing_id),
                        COALESCE((SELECT metadata->>'entity_number' FROM public.notifications WHERE id = v_existing_id), '')
                    );
                    IF COALESCE(v_entity_number, '') <> '' THEN
                        v_batch_numbers := CASE
                            WHEN v_batch_numbers = '' THEN v_entity_number
                            ELSE v_batch_numbers || ', ' || v_entity_number
                        END;
                    END IF;

                    UPDATE public.notifications
                    SET title = v_batch_title,
                        description = 'Finance Officer has submitted ' || v_existing_count || ' records for your approval' ||
                                      CASE WHEN v_batch_numbers <> '' THEN ' (' || v_batch_numbers || ').' ELSE '.' END,
                        entity_id = NEW.id,
                        is_read = FALSE,
                        metadata = jsonb_build_object(
                            'entity_number', v_entity_number,
                            'entity_numbers', v_batch_numbers,
                            'batch_count', v_existing_count
                        )
                    WHERE id = v_existing_id;
                ELSE
                    INSERT INTO public.notifications (
                        user_id, recipient_id, title, description, type, entity_type, entity_id, metadata
                    )
                    VALUES (
                        v_recipient_id,
                        v_recipient_id,
                        v_batch_title,
                        'Finance Officer has submitted 1 record for your approval' ||
                        CASE WHEN COALESCE(v_entity_number, '') <> '' THEN ' (' || v_entity_number || ').' ELSE '.' END,
                        'submission',
                        TG_TABLE_NAME,
                        NEW.id,
                        jsonb_build_object(
                            'entity_number', v_entity_number,
                            'entity_numbers', COALESCE(v_entity_number, ''),
                            'batch_count', 1
                        )
                    );
                END IF;
            END LOOP;
        END IF;
        RETURN NEW;
    END IF;

    SELECT ARRAY(
        SELECT DISTINCT u FROM unnest(
            ARRAY[v_creator_id] || COALESCE(
                (SELECT ARRAY_AGG(id) FROM public.profiles WHERE role = 'finance_officer' AND status = 'active'),
                ARRAY[]::UUID[]
            ) || CASE WHEN v_type = 'correction' THEN COALESCE(
                (SELECT ARRAY_AGG(id) FROM public.profiles WHERE role IN ('president', 'admin') AND status = 'active'),
                ARRAY[]::UUID[]
            ) ELSE ARRAY[]::UUID[] END
        ) AS u
        WHERE u IS NOT NULL
    ) INTO v_recipients;

    IF v_title IS NOT NULL AND v_recipients IS NOT NULL AND array_length(v_recipients, 1) > 0 THEN
        INSERT INTO public.notifications (user_id, recipient_id, title, description, type, entity_type, entity_id, metadata)
        SELECT r, r, v_title, v_description, v_type, TG_TABLE_NAME, NEW.id,
               jsonb_build_object('entity_number', v_entity_number)
        FROM unnest(v_recipients) AS r
        WHERE r IS NOT NULL;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  raw_role text := lower(coalesce(new.raw_user_meta_data->>'role', ''));
  resolved_role public.user_role;
BEGIN
  resolved_role := CASE
    WHEN raw_role IN (
      'admin',
      'finance_officer',
      'president',
      'verification',
      'information_secretary',
      'chairman_committee'
    )
      THEN raw_role::public.user_role
    ELSE 'verification'::public.user_role
  END;

  INSERT INTO public.profiles (id, email, full_name, mobile, role, status)
  VALUES (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'mobile', new.phone, ''),
    resolved_role,
    'active'::account_status
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_verification_query_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_user_name text;
  v_staff record;
BEGIN
  SELECT COALESCE(full_name, email, 'Verification User')
    INTO v_user_name
    FROM public.profiles
   WHERE id = NEW.created_by;

  FOR v_staff IN
    SELECT id FROM public.profiles
    WHERE role::text IN ('admin', 'president', 'finance_officer')
      AND status::text = 'active'
  LOOP
    INSERT INTO public.notifications (
      recipient_id, user_id, title, description, link, metadata, is_read
    )
    VALUES (
      v_staff.id,
      v_staff.id,
      'New Verification Query: ' || NEW.query_code,
      'A Verification user (' || v_user_name || ') has reported an issue regarding a '
        || initcap(replace(NEW.record_type, '_', ' ')) || ' (' || NEW.record_ref || '): ' || NEW.description,
      '/notifications',
      jsonb_build_object(
        'query_id', NEW.id,
        'query_code', NEW.query_code,
        'record_type', NEW.record_type,
        'record_ref', NEW.record_ref,
        'event_type', 'query_created',
        'sender_name', v_user_name,
        'sender_role', 'verification'
      ),
      false
    );
  END LOOP;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_verification_query_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_user_name text;
  v_staff record;
BEGIN
  NEW.updated_at := now();

  IF NEW.status = 'cleared' AND OLD.status IS DISTINCT FROM 'cleared' THEN
    NEW.cleared_at := now();
    NEW.cleared_by := COALESCE(auth.uid(), NEW.cleared_by);
  END IF;

  IF NEW.status = 'open' AND OLD.status = 'cleared' THEN
    SELECT COALESCE(full_name, email, 'Verification User')
      INTO v_user_name
      FROM public.profiles
     WHERE id = COALESCE(auth.uid(), NEW.created_by);

    FOR v_staff IN
      SELECT id FROM public.profiles
      WHERE role::text IN ('admin', 'president', 'finance_officer')
        AND status::text = 'active'
    LOOP
      INSERT INTO public.notifications (
        recipient_id, user_id, title, description, link, metadata, is_read
      )
      VALUES (
        v_staff.id,
        v_staff.id,
        'Query Reopened: ' || NEW.query_code,
        v_user_name || ' reopened an issue regarding ' || replace(NEW.record_type, '_', ' ') || ' (' || NEW.record_ref || '): ' || NEW.description,
        '/notifications',
        jsonb_build_object(
          'query_id', NEW.id,
          'query_code', NEW.query_code,
          'record_type', NEW.record_type,
          'record_ref', NEW.record_ref,
          'event_type', 'query_reopened',
          'sender_name', v_user_name,
          'sender_role', 'verification'
        ),
        false
      );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_finance_and_president(p_entity_type text, p_entity_id text, p_summary text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
begin
  insert into public.notifications (recipient_id, role, title, message, entity_type, entity_id, is_read)
  select
    p.id,
    p.role,
    format('Deleted %s', p_entity_type),
    p_summary,
    p_entity_type,
    p_entity_id,
    false
  from public.profiles p
  where p.role in ('finance_officer', 'president')
    and coalesce(p.status, 'active') = 'active';
end;
$function$;

CREATE OR REPLACE FUNCTION public.notify_finance_and_president(p_title text, p_message text, p_entity_type text, p_entity_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
begin
  insert into public.notifications (user_id, title, message, entity_type, entity_id, is_read)
  select
    p.id,
    p_title,
    p_message,
    p_entity_type,
    p_entity_id,
    false
  from public.profiles p
  where lower(coalesce(p.role::text, '')) in ('finance_officer', 'president', 'sadar');
end;
$function$;

CREATE OR REPLACE FUNCTION public.notify_finance_and_president(
  recipient_ids uuid[] DEFAULT NULL::uuid[],
  event_type text DEFAULT 'admin_delete'::text,
  entity_type text DEFAULT 'record'::text,
  title text DEFAULT 'Entry Deleted by Admin'::text,
  message text DEFAULT ''::text,
  link text DEFAULT NULL::text,
  entity_id uuid DEFAULT NULL::uuid
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
declare v_actor uuid := auth.uid();
begin
  insert into public.notifications (
    user_id, recipient_id, actor_id, title, description, message, type, event_type, entity_type, entity_id, link, read, is_read, item_count
  )
  select p.id, p.id, v_actor,
    coalesce(nullif(title, ''), 'Entry Deleted by Admin'),
    coalesce(message, ''), coalesce(message, ''),
    coalesce(nullif(event_type, ''), 'admin_delete'),
    coalesce(nullif(event_type, ''), 'admin_delete'),
    entity_type, entity_id, link, false, false, 1
  from public.profiles p
  where (
    (recipient_ids is not null and cardinality(recipient_ids) > 0 and p.id = any(recipient_ids))
    or ((recipient_ids is null or cardinality(recipient_ids) = 0) and p.role in ('finance_officer', 'president'))
  )
  and coalesce(p.status::text, 'active') = 'active';
end;
$function$;

CREATE OR REPLACE FUNCTION public.replace_single_seat_profile(
  p_old_user_id uuid, p_new_user_id uuid, p_email text, p_full_name text,
  p_mobile text, p_position text, p_role user_role, p_actor_id uuid
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF p_role NOT IN (
    'admin'::user_role,
    'president'::user_role,
    'finance_officer'::user_role,
    'information_secretary'::user_role,
    'chairman_committee'::user_role
  ) THEN
    RAISE EXCEPTION 'Replacement is only applicable to single-seat roles.';
  END IF;

  IF p_old_user_id IS NOT NULL THEN
    UPDATE public.profiles
    SET status = 'disabled'::account_status,
        updated_at = now()
    WHERE id = p_old_user_id
      AND role = p_role;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, mobile, position, role, status)
  VALUES (p_new_user_id, p_email, p_full_name, p_mobile, NULLIF(p_position, ''), p_role, 'active'::account_status)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        mobile = EXCLUDED.mobile,
        position = EXCLUDED.position,
        role = EXCLUDED.role,
        status = 'active'::account_status,
        updated_at = now();

  INSERT INTO public.audit_logs (user_id, user_role, action, entity_type, entity_id, old_values, new_values)
  VALUES (
    p_actor_id,
    'admin'::user_role,
    'replace_account',
    'profiles',
    p_new_user_id,
    jsonb_build_object('replaced_user_id', p_old_user_id, 'role', p_role),
    jsonb_build_object('new_user_id', p_new_user_id, 'email', p_email, 'full_name', p_full_name, 'role', p_role)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_notify_deletion_logs()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
begin
  perform public.notify_roles(
    array['finance_officer', 'president'],
    coalesce(auth.uid(), new.deleted_by),
    'record_deleted',
    coalesce(new.table_name, 'records'),
    'Record Deleted',
    format('A %s record was deleted.', coalesce(replace(new.table_name, '_', ' '), 'record')),
    '/finance_officer/statements',
    jsonb_build_object('deletion_log_id', new.id, 'record_id', new.record_id)
  );
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.trg_notify_record_events()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
declare
  v_row jsonb;
  v_actor uuid;
  v_actor_role text;
  v_entity text := tg_table_name;
  v_record_id text;
  v_code text;
  v_label text;
  v_amount text;
  v_summary text;
  v_old_deleted timestamptz;
  v_new_deleted timestamptz;
  v_old_status text;
  v_new_status text;
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
    v_actor := coalesce(auth.uid(), nullif(v_row->>'deleted_by', '')::uuid);
    select initcap(replace(role::text, '_', ' ')) into v_actor_role from public.profiles where id = v_actor;
    v_actor_role := coalesce(nullif(v_actor_role, ''), 'Admin');

    v_record_id := coalesce(v_row->>'id', '');
    v_code := coalesce(
      nullif(v_row->>'donation_number', ''),
      nullif(v_row->>'aid_number', ''),
      nullif(v_row->>'statement_number', ''),
      left(v_record_id, 8)
    );
    v_label := coalesce(
      nullif(v_row->>'donor_name', ''),
      nullif(v_row->>'beneficiary_name', ''),
      nullif(v_row->>'title', ''),
      nullif(v_row->>'description', ''),
      replace(v_entity, '_', ' ')
    );
    v_amount := coalesce(nullif(v_row->>'amount', ''), '');
    v_summary := case
      when v_amount <> '' then format('%s • %s • Rs %s', v_code, left(v_label, 40), v_amount)
      else format('%s • %s', v_code, left(v_label, 45))
    end;

    perform public.notify_roles(
      array['finance_officer', 'president'],
      v_actor,
      'record_deleted',
      v_entity,
      'Record Deleted',
      v_summary,
      null,
      jsonb_build_object(
        'record_id', v_record_id,
        'code', v_code,
        'op', 'DELETE',
        'actor_role', v_actor_role,
        'non_clickable', true
      )
    );
    return old;
  elsif tg_op = 'UPDATE' then
    v_old_deleted := nullif(to_jsonb(old)->>'deleted_at', '')::timestamptz;
    v_new_deleted := nullif(to_jsonb(new)->>'deleted_at', '')::timestamptz;
    if (v_new_deleted is not null and v_old_deleted is null) then
      v_row := to_jsonb(new);
      v_actor := coalesce(auth.uid(), nullif(v_row->>'deleted_by', '')::uuid);
      select initcap(replace(role::text, '_', ' ')) into v_actor_role from public.profiles where id = v_actor;
      v_actor_role := coalesce(nullif(v_actor_role, ''), 'Admin');

      v_record_id := coalesce(v_row->>'id', '');
      v_code := coalesce(
        nullif(v_row->>'donation_number', ''),
        nullif(v_row->>'aid_number', ''),
        nullif(v_row->>'statement_number', ''),
        left(v_record_id, 8)
      );
      v_label := coalesce(
        nullif(v_row->>'donor_name', ''),
        nullif(v_row->>'beneficiary_name', ''),
        nullif(v_row->>'title', ''),
        nullif(v_row->>'description', ''),
        replace(v_entity, '_', ' ')
      );
      v_amount := coalesce(nullif(v_row->>'amount', ''), '');
      v_summary := case
        when v_amount <> '' then format('%s • %s • Rs %s', v_code, left(v_label, 40), v_amount)
        else format('%s • %s', v_code, left(v_label, 45))
      end;

      perform public.notify_roles(
        array['finance_officer', 'president'],
        v_actor,
        'record_deleted',
        v_entity,
        'Record Deleted',
        v_summary,
        null,
        jsonb_build_object(
          'record_id', v_record_id,
          'code', v_code,
          'op', 'SOFT_DELETE',
          'actor_role', v_actor_role,
          'non_clickable', true
        )
      );
    end if;

    v_old_status := coalesce(to_jsonb(old)->>'status', '');
    v_new_status := coalesce(to_jsonb(new)->>'status', '');
    if (v_new_status = 'approved' and v_old_status <> 'approved') then
      v_actor := coalesce(auth.uid(), nullif(to_jsonb(new)->>'approved_by', '')::uuid);
      v_record_id := coalesce(to_jsonb(new)->>'id', '');
      perform public.notify_roles(
        array['admin', 'finance_officer'],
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
exception
  when others then
    raise warning 'trg_notify_record_events failed on %.%: %', tg_table_name, tg_op, sqlerrm;
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.trg_notify_verification_query_events()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_actor_name text;
  v_record_label text;
  v_event_type text;
  v_title text;
  v_msg text;
  v_link text;
BEGIN
  SELECT COALESCE(NEW.created_by_name, full_name, email, 'Verification User')
  INTO v_actor_name
  FROM public.profiles
  WHERE id = COALESCE(NEW.created_by, auth.uid());

  v_actor_name := COALESCE(v_actor_name, NEW.created_by_name, 'Verification User');

  v_record_label := CASE NEW.record_type
    WHEN 'donation' THEN 'Donation'
    WHEN 'welfare_aid' THEN 'Welfare Aid'
    WHEN 'statement' THEN 'Statement'
    ELSE initcap(replace(NEW.record_type, '_', ' '))
  END;

  v_link := '/admin/audit?query=' || NEW.id::text;

  IF TG_OP = 'INSERT' THEN
    v_event_type := 'verification_query_opened';
    v_title := v_record_label || ': ' || NEW.record_ref;
    v_msg := 'An issue has been reported by ' || v_actor_name || ' regarding a '
             || v_record_label || ' record (' || NEW.record_ref || ') [' || NEW.query_code || ']: '
             || left(NEW.description, 220);
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'cleared' AND NEW.status = 'open' THEN
    v_event_type := 'verification_query_reopened';
    v_title := v_record_label || ': ' || NEW.record_ref || ' (Reopened)';
    v_msg := v_actor_name || ' reopened query ' || NEW.query_code || ' for '
             || v_record_label || ' (' || NEW.record_ref || '): '
             || left(NEW.description, 220);
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (
    user_id, recipient_id, actor_id, type, event_type, entity_type, entity_id,
    title, message, link, is_read, read, metadata
  )
  SELECT
    p.id, p.id, COALESCE(NEW.created_by, auth.uid()),
    v_event_type, v_event_type, 'verification_query', NEW.id,
    v_title, v_msg, v_link, false, false,
    jsonb_build_object(
      'query_id', NEW.id, 'query_code', NEW.query_code, 'actor_name', v_actor_name,
      'record_type', NEW.record_type, 'record_label', v_record_label,
      'record_ref', NEW.record_ref, 'description', NEW.description,
      'submitted_at', COALESCE(NEW.created_at, now())
    )
  FROM public.profiles p
  WHERE p.role IN ('admin'::public.user_role, 'president'::public.user_role, 'finance_officer'::public.user_role)
    AND COALESCE(p.status, 'active') = 'active';

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_on_verification_query_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_user_name text;
  v_record_label text;
  v_msg text;
BEGIN
  SELECT COALESCE(NULLIF(full_name, ''), NULLIF(email, ''), 'Verification User')
  INTO v_user_name
  FROM public.profiles
  WHERE id = NEW.created_by;

  v_record_label := CASE NEW.record_type
    WHEN 'donation' THEN 'Donation'
    WHEN 'welfare_aid' THEN 'Welfare Aid'
    WHEN 'statement' THEN 'Statement'
    ELSE initcap(replace(NEW.record_type, '_', ' '))
  END;

  v_msg := 'An issue has been reported by a Verification user regarding a '
    || v_record_label || ' record. ' || COALESCE(NEW.description, '');

  INSERT INTO public.notifications (
    user_id, recipient_id, actor_id, type, event_type, entity_type, entity_id,
    title, message, link, is_read, read, metadata
  )
  SELECT
    p.id, p.id, NEW.created_by,
    'verification_query_created', 'verification_query_created', 'verification_query', NEW.id,
    v_record_label || ': ' || NEW.record_ref || ' (' || NEW.query_code || ')',
    left(v_msg, 300),
    CASE p.role
      WHEN 'president'::public.user_role THEN '/president/dashboard?query=' || NEW.id::text
      WHEN 'finance_officer'::public.user_role THEN '/finance_officer/dashboard?query=' || NEW.id::text
      ELSE '/admin/dashboard?query=' || NEW.id::text
    END,
    false, false,
    jsonb_build_object(
      'query_id', NEW.id, 'query_code', NEW.query_code, 'actor_name', v_user_name,
      'actor_role', 'Verification', 'record_type', v_record_label,
      'record_ref', NEW.record_ref, 'description', NEW.description,
      'message', v_msg, 'submitted_at', COALESCE(NEW.created_at, now())
    )
  FROM public.profiles p
  WHERE p.role IN ('admin'::public.user_role, 'president'::public.user_role, 'finance_officer'::public.user_role)
    AND COALESCE(p.status, 'active') = 'active';

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_on_verification_query_reopened()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_user_name text;
  v_record_label text;
  v_msg text;
BEGIN
  IF NEW.status = 'open' AND OLD.status IS DISTINCT FROM 'open' THEN
    SELECT COALESCE(NULLIF(full_name, ''), NULLIF(email, ''), 'Verification User')
    INTO v_user_name
    FROM public.profiles
    WHERE id = COALESCE(auth.uid(), NEW.created_by);

    v_record_label := CASE NEW.record_type
      WHEN 'donation' THEN 'Donation'
      WHEN 'welfare_aid' THEN 'Welfare Aid'
      WHEN 'statement' THEN 'Statement'
      ELSE initcap(replace(NEW.record_type, '_', ' '))
    END;

    v_msg := 'A Verification query has been reopened for further review. ' || COALESCE(NEW.description, '');

    INSERT INTO public.notifications (
      user_id, recipient_id, actor_id, type, event_type, entity_type, entity_id,
      title, message, link, is_read, read, metadata
    )
    SELECT
      p.id, p.id, COALESCE(auth.uid(), NEW.created_by),
      'verification_query_reopened', 'verification_query_reopened', 'verification_query', NEW.id,
      v_record_label || ': ' || NEW.record_ref || ' (' || NEW.query_code || ')',
      left(v_msg, 300),
      CASE p.role
        WHEN 'president'::public.user_role THEN '/president/dashboard?query=' || NEW.id::text
        WHEN 'finance_officer'::public.user_role THEN '/finance_officer/dashboard?query=' || NEW.id::text
        ELSE '/admin/dashboard?query=' || NEW.id::text
      END,
      false, false,
      jsonb_build_object(
        'query_id', NEW.id, 'query_code', NEW.query_code, 'actor_name', v_user_name,
        'actor_role', 'Verification', 'record_type', v_record_label,
        'record_ref', NEW.record_ref, 'description', NEW.description,
        'message', v_msg, 'reopened_at', now()
      )
    FROM public.profiles p
    WHERE p.role IN ('admin'::public.user_role, 'president'::public.user_role, 'finance_officer'::public.user_role)
      AND COALESCE(p.status, 'active') = 'active';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_on_verification_response_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_role public.user_role;
  v_author_name text;
  v_role_label text;
  v_record_label text;
  v_query record;
BEGIN
  SELECT role, COALESCE(NULLIF(full_name, ''), NULLIF(email, ''), initcap(replace(role::text, '_', ' ')))
  INTO v_role, v_author_name
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_role NOT IN (
    'admin'::public.user_role,
    'president'::public.user_role,
    'finance_officer'::public.user_role,
    'verification'::public.user_role
  ) THEN
    RAISE EXCEPTION 'Unauthorized role to respond to verification queries.';
  END IF;

  NEW.author_id := auth.uid();
  NEW.author_role := v_role;

  SELECT id, query_code, created_by, record_type, record_ref, description
  INTO v_query
  FROM public.verification_queries
  WHERE id = NEW.query_id;

  IF v_query.id IS NULL THEN
    RAISE EXCEPTION 'Query not found.';
  END IF;

  v_role_label := initcap(replace(v_role::text, '_', ' '));
  v_record_label := CASE v_query.record_type
    WHEN 'donation' THEN 'Donation'
    WHEN 'welfare_aid' THEN 'Welfare Aid'
    WHEN 'statement' THEN 'Statement'
    ELSE initcap(replace(v_query.record_type, '_', ' '))
  END;

  IF v_role = 'verification'::public.user_role THEN
    UPDATE public.verification_queries
    SET status = 'open', last_responded_at = now(), last_responded_by_role = v_role, updated_at = now()
    WHERE id = NEW.query_id;

    INSERT INTO public.notifications (
      user_id, recipient_id, actor_id, type, event_type, entity_type, entity_id,
      title, message, link, is_read, read, metadata
    )
    SELECT
      p.id, p.id, auth.uid(),
      'verification_query_reopened', 'verification_query_reopened', 'verification_query', v_query.id,
      v_record_label || ': ' || v_query.record_ref || ' (' || v_query.query_code || ')',
      left(NEW.message, 220),
      CASE p.role
        WHEN 'president'::public.user_role THEN '/president/dashboard?query=' || v_query.id::text
        WHEN 'finance_officer'::public.user_role THEN '/finance_officer/dashboard?query=' || v_query.id::text
        ELSE '/admin/dashboard?query=' || v_query.id::text
      END,
      false, false,
      jsonb_build_object(
        'query_id', v_query.id, 'query_code', v_query.query_code, 'actor_name', v_author_name,
        'actor_role', v_role_label, 'record_type', v_record_label,
        'record_ref', v_query.record_ref, 'description', v_query.description,
        'message', NEW.message, 'responded_at', now()
      )
    FROM public.profiles p
    WHERE p.role IN ('admin'::public.user_role, 'president'::public.user_role, 'finance_officer'::public.user_role)
      AND COALESCE(p.status, 'active') = 'active';
  ELSE
    UPDATE public.verification_queries
    SET status = 'responded', last_responded_at = now(), last_responded_by_role = v_role, updated_at = now()
    WHERE id = NEW.query_id;

    INSERT INTO public.notifications (
      user_id, recipient_id, actor_id, type, event_type, entity_type, entity_id,
      title, message, link, is_read, read, metadata
    )
    VALUES (
      v_query.created_by, v_query.created_by, auth.uid(),
      'verification_query_response', 'verification_query_response', 'verification_query', v_query.id,
      v_record_label || ': ' || v_query.record_ref || ' (' || v_query.query_code || ')',
      left(NEW.message, 220),
      '/verification/query?query=' || v_query.id::text,
      false, false,
      jsonb_build_object(
        'query_id', v_query.id, 'query_code', v_query.query_code, 'actor_name', v_author_name,
        'actor_role', v_role_label, 'record_type', v_record_label,
        'record_ref', v_query.record_ref, 'message', NEW.message, 'responded_at', now()
      )
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

COMMIT;
