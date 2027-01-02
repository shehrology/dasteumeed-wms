CREATE OR REPLACE FUNCTION public.record_pdf_studio_audit_log(
  p_target_role text DEFAULT NULL,
  p_action text DEFAULT '',
  p_entity_type text DEFAULT 'export',
  p_entity_id text DEFAULT '',
  p_status text DEFAULT 'success',
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT p.role::text
    INTO v_role
  FROM public.profiles p
  WHERE p.id = v_uid
    AND p.status = 'active'::account_status;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Active profile required';
  END IF;

  IF p_entity_type NOT IN ('signature', 'template', 'export') THEN
    RAISE EXCEPTION 'Invalid entity_type';
  END IF;

  IF p_status NOT IN ('success', 'failed') THEN
    RAISE EXCEPTION 'Invalid status';
  END IF;

  INSERT INTO public.pdf_studio_audit_logs (
    actor_user_id,
    actor_role,
    target_role,
    action,
    entity_type,
    entity_id,
    status,
    details
  )
  VALUES (
    v_uid,
    v_role,
    NULLIF(trim(COALESCE(p_target_role, '')), ''),
    COALESCE(NULLIF(trim(p_action), ''), 'unknown_action'),
    p_entity_type,
    COALESCE(NULLIF(trim(p_entity_id), ''), 'unknown'),
    p_status,
    COALESCE(p_details, '{}'::jsonb)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_pdf_studio_audit_log(text, text, text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_pdf_studio_audit_log(text, text, text, text, text, jsonb) TO authenticated;