-- ============================================================================
-- Migration: User Management Security, Single-Seat Atomic Replacement & RLS Continuity
-- Safe, non-destructive, reversible. Does NOT delete or overwrite historical data.
-- ============================================================================

-- 1. Enforce max 1 ACTIVE account for admin, president, and finance (multiple verification allowed)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_single_active_seat
  ON public.profiles (role)
  WHERE status = 'active'::account_status
    AND role IN ('admin'::user_role, 'president'::user_role, 'finance'::user_role);

-- 2. Atomic Account Replacement Function (single transaction: never leaves a role without an active account)
CREATE OR REPLACE FUNCTION public.replace_single_seat_profile(
  p_old_user_id uuid,
  p_new_user_id uuid,
  p_email text,
  p_full_name text,
  p_mobile text,
  p_position text,
  p_role user_role,
  p_actor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_role NOT IN ('admin'::user_role, 'president'::user_role, 'finance'::user_role) THEN
    RAISE EXCEPTION 'Replacement is only applicable to admin, president, and finance roles.';
  END IF;

  -- Step A: Disable existing active holder (preserves profile row & all historical authorship)
  IF p_old_user_id IS NOT NULL THEN
    UPDATE public.profiles
    SET status = 'disabled'::account_status,
        updated_at = now()
    WHERE id = p_old_user_id
      AND role = p_role;
  END IF;

  -- Step B: Insert/activate the replacement profile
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

  -- Step C: Record audit log entry
  INSERT INTO public.audit_logs (user_id, user_role, action, entity_type, entity_id, old_values, new_values)
  VALUES (
    p_actor_id,
    'admin'::user_role,
    'replace_account',
    'profiles',
    p_new_user_id::text,
    jsonb_build_object('replaced_user_id', p_old_user_id, 'role', p_role),
    jsonb_build_object('new_user_id', p_new_user_id, 'email', p_email, 'full_name', p_full_name, 'role', p_role)
  );
END;
$$;

-- 3. Finance Data Continuity + Active-Status Enforcement on Donations
DROP POLICY IF EXISTS "admin_all_donations" ON public.donations;
CREATE POLICY "admin_all_donations" ON public.donations FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'::user_role AND p.status = 'active'::account_status));

DROP POLICY IF EXISTS "donations_delete_admin" ON public.donations;
CREATE POLICY "donations_delete_admin" ON public.donations FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'::user_role AND p.status = 'active'::account_status));

DROP POLICY IF EXISTS "finance_read_own_donations" ON public.donations;
CREATE POLICY "finance_read_own_donations" ON public.donations FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'finance'::user_role AND p.status = 'active'::account_status)
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS "finance_update_own_pending_donations" ON public.donations;
CREATE POLICY "finance_update_own_pending_donations" ON public.donations FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'finance'::user_role AND p.status = 'active'::account_status)
    AND status = ANY (ARRAY['pending'::approval_status, 'correction_requested'::approval_status])
    AND deleted_at IS NULL
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'finance'::user_role AND p.status = 'active'::account_status)
  );

DROP POLICY IF EXISTS "president_read_donations" ON public.donations;
CREATE POLICY "president_read_donations" ON public.donations FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'president'::user_role AND p.status = 'active'::account_status) AND deleted_at IS NULL);

DROP POLICY IF EXISTS "president_delete_donations" ON public.donations;
CREATE POLICY "president_delete_donations" ON public.donations FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'president'::user_role AND p.status = 'active'::account_status));

-- 4. Finance Data Continuity + Active-Status Enforcement on Welfare Aid
DROP POLICY IF EXISTS "admin_all_welfare_aid" ON public.welfare_aid;
CREATE POLICY "admin_all_welfare_aid" ON public.welfare_aid FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'::user_role AND p.status = 'active'::account_status));

DROP POLICY IF EXISTS "welfare_aid_delete_admin" ON public.welfare_aid;
CREATE POLICY "welfare_aid_delete_admin" ON public.welfare_aid FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'::user_role AND p.status = 'active'::account_status));

DROP POLICY IF EXISTS "finance_read_own_aid" ON public.welfare_aid;
CREATE POLICY "finance_read_own_aid" ON public.welfare_aid FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'finance'::user_role AND p.status = 'active'::account_status)
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS "president_read_welfare_aid" ON public.welfare_aid;
CREATE POLICY "president_read_welfare_aid" ON public.welfare_aid FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'president'::user_role AND p.status = 'active'::account_status) AND deleted_at IS NULL);

DROP POLICY IF EXISTS "president_delete_welfare_aid" ON public.welfare_aid;
CREATE POLICY "president_delete_welfare_aid" ON public.welfare_aid FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'president'::user_role AND p.status = 'active'::account_status));

-- 5. Finance Data Continuity + Active-Status Enforcement on Statements
DROP POLICY IF EXISTS "admin_all_statements" ON public.statements;
CREATE POLICY "admin_all_statements" ON public.statements FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'::user_role AND p.status = 'active'::account_status));

DROP POLICY IF EXISTS "statements_delete_admin" ON public.statements;
CREATE POLICY "statements_delete_admin" ON public.statements FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'::user_role AND p.status = 'active'::account_status));

DROP POLICY IF EXISTS "finance_read_own_statements" ON public.statements;
CREATE POLICY "finance_read_own_statements" ON public.statements FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'finance'::user_role AND p.status = 'active'::account_status)
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS "president_read_statements" ON public.statements;
CREATE POLICY "president_read_statements" ON public.statements FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'president'::user_role AND p.status = 'active'::account_status) AND deleted_at IS NULL);

DROP POLICY IF EXISTS "president_delete_statements" ON public.statements;
CREATE POLICY "president_delete_statements" ON public.statements FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'president'::user_role AND p.status = 'active'::account_status));

-- 6. Audit Logs Active-Status Enforcement
DROP POLICY IF EXISTS "audit_logs_select_admin_pres" ON public.audit_logs;
CREATE POLICY "audit_logs_select_admin_pres" ON public.audit_logs FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = ANY (ARRAY['admin'::user_role, 'president'::user_role])
        AND p.status = 'active'::account_status
    )
  );

-- 7. Role Notification Continuity (active single-seat role holders see their role's historical notifications)
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles me
      WHERE me.id = auth.uid() AND me.status = 'active'::account_status
        AND (
          COALESCE(notifications.recipient_id, notifications.user_id) = me.id
          OR (
            me.role IN ('admin'::user_role, 'president'::user_role, 'finance'::user_role)
            AND EXISTS (
              SELECT 1 FROM public.profiles target
              WHERE target.id = COALESCE(notifications.recipient_id, notifications.user_id)
                AND target.role = me.role
            )
          )
        )
    )
  );

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles me
      WHERE me.id = auth.uid() AND me.status = 'active'::account_status
        AND (
          COALESCE(notifications.recipient_id, notifications.user_id) = me.id
          OR (
            me.role IN ('admin'::user_role, 'president'::user_role, 'finance'::user_role)
            AND EXISTS (
              SELECT 1 FROM public.profiles target
              WHERE target.id = COALESCE(notifications.recipient_id, notifications.user_id)
                AND target.role = me.role
            )
          )
        )
    )
  );