-- ============================================================================
-- ONZE MANAGER — BLOQUEIO ESTRITO DO /ADMIN POR E-MAIL AUTENTICADO (SUPABASE AUTH)
-- Somente o e-mail cadastrado em public.admin_users consegue ler/gerenciar tickets.
-- ============================================================================

-- 1. Tabela privada de administradores (bloqueada para leitura pública via RLS)
CREATE TABLE IF NOT EXISTS public.admin_users (
  email TEXT PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Insere o e-mail oficial do proprietário (edite aqui se desejar outro e-mail)
INSERT INTO public.admin_users (email)
VALUES ('otaviomafe@hotmail.com')
ON CONFLICT (email) DO NOTHING;

-- 2. Remove versões antigas baseadas em senha fixa
DROP FUNCTION IF EXISTS public.admin_list_feedback_tickets(text);
DROP FUNCTION IF EXISTS public.admin_update_feedback_ticket(text, uuid, text);

-- 3. RPC Admin protegida por JWT autenticado + tabela admin_users
CREATE OR REPLACE FUNCTION public.admin_list_feedback_tickets()
RETURNS SETOF public.feedback_tickets AS $$
DECLARE
  v_email TEXT := lower(coalesce(auth.jwt() ->> 'email', ''));
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.admin_users WHERE lower(email) = v_email
  ) THEN
    RAISE EXCEPTION 'Acesso negado: apenas o administrador autorizado pode visualizar tickets.';
  END IF;

  RETURN QUERY
  SELECT * FROM public.feedback_tickets
  ORDER BY
    CASE status WHEN 'OPEN' THEN 1 WHEN 'IN_PROGRESS' THEN 2 ELSE 3 END,
    created_at DESC
  LIMIT 250;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.admin_list_feedback_tickets() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_feedback_tickets() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_feedback_ticket(
  p_ticket_id UUID,
  p_status TEXT
) RETURNS JSONB AS $$
DECLARE
  v_email TEXT := lower(coalesce(auth.jwt() ->> 'email', ''));
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.admin_users WHERE lower(email) = v_email
  ) THEN
    RAISE EXCEPTION 'Acesso negado: apenas o administrador autorizado pode alterar tickets.';
  END IF;

  IF p_status NOT IN ('OPEN', 'IN_PROGRESS', 'RESOLVED') THEN
    RETURN jsonb_build_object('error', 'Status inválido.');
  END IF;

  UPDATE public.feedback_tickets SET status = p_status WHERE id = p_ticket_id;
  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.admin_update_feedback_ticket(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_feedback_ticket(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
