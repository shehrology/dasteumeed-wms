-- ============================================================================
-- Migration: PDF Studio Per-User Digital Signatures Table & Strict RLS
-- Safe, additive, non-destructive. Does NOT modify any existing tables/policies.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.pdf_studio_signatures (
  id text NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  full_name text NOT NULL,
  designation text NOT NULL DEFAULT '',
  image_data_url text,
  notes text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_pdf_studio_signatures_user_id
  ON public.pdf_studio_signatures (user_id);

ALTER TABLE public.pdf_studio_signatures ENABLE ROW LEVEL SECURITY;

-- Strict per-user isolation: only the owning ACTIVE authorized user (never verification)
DROP POLICY IF EXISTS "pdf_sig_select_own" ON public.pdf_studio_signatures;
CREATE POLICY "pdf_sig_select_own" ON public.pdf_studio_signatures
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role IN (
          'admin'::user_role,
          'president'::user_role,
          'finance'::user_role,
          'information_secretary'::user_role,
          'chairman_committee'::user_role
        )
    )
  );

DROP POLICY IF EXISTS "pdf_sig_insert_own" ON public.pdf_studio_signatures;
CREATE POLICY "pdf_sig_insert_own" ON public.pdf_studio_signatures
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role = pdf_studio_signatures.role
        AND p.role IN (
          'admin'::user_role,
          'president'::user_role,
          'finance'::user_role,
          'information_secretary'::user_role,
          'chairman_committee'::user_role
        )
    )
  );

DROP POLICY IF EXISTS "pdf_sig_update_own" ON public.pdf_studio_signatures;
CREATE POLICY "pdf_sig_update_own" ON public.pdf_studio_signatures
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role IN (
          'admin'::user_role,
          'president'::user_role,
          'finance'::user_role,
          'information_secretary'::user_role,
          'chairman_committee'::user_role
        )
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role = pdf_studio_signatures.role
        AND p.role IN (
          'admin'::user_role,
          'president'::user_role,
          'finance'::user_role,
          'information_secretary'::user_role,
          'chairman_committee'::user_role
        )
    )
  );

DROP POLICY IF EXISTS "pdf_sig_delete_own" ON public.pdf_studio_signatures;
CREATE POLICY "pdf_sig_delete_own" ON public.pdf_studio_signatures
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.status = 'active'::account_status
        AND p.role IN (
          'admin'::user_role,
          'president'::user_role,
          'finance'::user_role,
          'information_secretary'::user_role,
          'chairman_committee'::user_role
        )
    )
  );
