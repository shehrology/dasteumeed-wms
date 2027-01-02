-- ============================================================================
-- Migration: PDF Studio Admin Sync, Role Signatures, Templates & Audit Log
-- Additive, non-destructive. Preserves existing tables and workflows.
-- ============================================================================

ALTER TABLE public.pdf_studio_signatures
  ADD COLUMN IF NOT EXISTS uploaded_by_role user_role,
  ADD COLUMN IF NOT EXISTS uploaded_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS replaced_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS uploaded_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_pdf_studio_signatures_role
  ON public.pdf_studio_signatures (role);

-- Allow active admin full visibility & on-behalf management; keep own-row access for other active roles
DROP POLICY IF EXISTS "pdf_sig_select_own" ON public.pdf_studio_signatures;
CREATE POLICY "pdf_sig_select_own" ON public.pdf_studio_signatures
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND (
          p.role = 'admin'::user_role
          OR (
            user_id = auth.uid()
            AND p.role IN (
              'president'::user_role,
              'finance'::user_role,
              'finance_officer'::user_role,
              'information_secretary'::user_role,
              'chairman_committee'::user_role
            )
          )
        )
    )
  );

DROP POLICY IF EXISTS "pdf_sig_insert_own" ON public.pdf_studio_signatures;
CREATE POLICY "pdf_sig_insert_own" ON public.pdf_studio_signatures
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND (
          p.role = 'admin'::user_role
          OR (
            user_id = auth.uid()
            AND p.role = pdf_studio_signatures.role
            AND p.role IN (
              'president'::user_role,
              'finance'::user_role,
              'finance_officer'::user_role,
              'information_secretary'::user_role,
              'chairman_committee'::user_role
            )
          )
        )
    )
  );

DROP POLICY IF EXISTS "pdf_sig_update_own" ON public.pdf_studio_signatures;
CREATE POLICY "pdf_sig_update_own" ON public.pdf_studio_signatures
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND (
          p.role = 'admin'::user_role
          OR (
            user_id = auth.uid()
            AND p.role IN (
              'president'::user_role,
              'finance'::user_role,
              'finance_officer'::user_role,
              'information_secretary'::user_role,
              'chairman_committee'::user_role
            )
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND (
          p.role = 'admin'::user_role
          OR (
            user_id = auth.uid()
            AND p.role = pdf_studio_signatures.role
            AND p.role IN (
              'president'::user_role,
              'finance'::user_role,
              'finance_officer'::user_role,
              'information_secretary'::user_role,
              'chairman_committee'::user_role
            )
          )
        )
    )
  );

DROP POLICY IF EXISTS "pdf_sig_delete_own" ON public.pdf_studio_signatures;
CREATE POLICY "pdf_sig_delete_own" ON public.pdf_studio_signatures
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND (
          p.role = 'admin'::user_role
          OR (
            user_id = auth.uid()
            AND p.role IN (
              'president'::user_role,
              'finance'::user_role,
              'finance_officer'::user_role,
              'information_secretary'::user_role,
              'chairman_committee'::user_role
            )
          )
        )
    )
  );

-- Centralized PDF Studio template overrides / sync table (single source of truth)
CREATE TABLE IF NOT EXISTS public.pdf_studio_templates (
  template_id text PRIMARY KEY,
  default_doc jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by_role user_role,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pdf_studio_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pdf_tpl_select_active_roles" ON public.pdf_studio_templates;
CREATE POLICY "pdf_tpl_select_active_roles" ON public.pdf_studio_templates
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role IN (
          'admin'::user_role,
          'president'::user_role,
          'finance'::user_role,
          'finance_officer'::user_role,
          'information_secretary'::user_role,
          'chairman_committee'::user_role
        )
    )
  );

DROP POLICY IF EXISTS "pdf_tpl_upsert_admin" ON public.pdf_studio_templates;
CREATE POLICY "pdf_tpl_upsert_admin" ON public.pdf_studio_templates
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role = 'admin'::user_role
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role = 'admin'::user_role
    )
  );

-- Append-only immutable PDF Studio audit log (no UPDATE or DELETE policies)
CREATE TABLE IF NOT EXISTS public.pdf_studio_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role user_role NOT NULL,
  target_role user_role,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('success', 'failed')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pdf_studio_audit_created_at
  ON public.pdf_studio_audit_logs (created_at DESC);

ALTER TABLE public.pdf_studio_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pdf_audit_select_admin" ON public.pdf_studio_audit_logs;
CREATE POLICY "pdf_audit_select_admin" ON public.pdf_studio_audit_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role = 'admin'::user_role
    )
  );

DROP POLICY IF EXISTS "pdf_audit_insert_active" ON public.pdf_studio_audit_logs;
CREATE POLICY "pdf_audit_insert_active" ON public.pdf_studio_audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role = pdf_studio_audit_logs.actor_role
        AND p.role IN (
          'admin'::user_role,
          'president'::user_role,
          'finance'::user_role,
          'finance_officer'::user_role,
          'information_secretary'::user_role,
          'chairman_committee'::user_role
        )
    )
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.pdf_studio_signatures;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.pdf_studio_templates;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.pdf_studio_audit_logs;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;