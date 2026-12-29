-- ============================================================================
-- ONZE MANAGER — CENTRAL DE TICKETS (BUGS, IDEIAS, DICAS) + PAINEL ADMIN
-- Seguro: qualquer jogador pode enviar; apenas o Admin com chave lê e gerencia.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.feedback_tickets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('BUG', 'IDEA', 'TIP')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 140),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 5 AND 2500),
  reporter_name TEXT,
  page_path TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feedback_tickets_status_created
  ON public.feedback_tickets (status, created_at DESC);

ALTER TABLE public.feedback_tickets ENABLE ROW LEVEL SECURITY;

-- Qualquer usuário (autenticado/anônimo ou visitante) pode criar um ticket
DROP POLICY IF EXISTS "Anyone can submit feedback_tickets" ON public.feedback_tickets;
CREATE POLICY "Anyone can submit feedback_tickets"
  ON public.feedback_tickets FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- Leitura direta bloqueada para o público (somente via RPC admin autenticada)
DROP POLICY IF EXISTS "No public select on feedback_tickets" ON public.feedback_tickets;

-- RPC Admin: listar tickets (protegida por chave administrativa)
CREATE OR REPLACE FUNCTION public.admin_list_feedback_tickets(
  p_secret TEXT
) RETURNS SETOF public.feedback_tickets AS $$
BEGIN
  IF p_secret IS NULL OR p_secret <> 'onze-admin-2026' THEN
    RAISE EXCEPTION 'Unauthorized admin key';
  END IF;
  RETURN QUERY
  SELECT * FROM public.feedback_tickets
  ORDER BY
    CASE status WHEN 'OPEN' THEN 1 WHEN 'IN_PROGRESS' THEN 2 ELSE 3 END,
    created_at DESC
  LIMIT 200;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.admin_list_feedback_tickets(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_feedback_tickets(text) TO anon, authenticated;

-- RPC Admin: atualizar status do ticket
CREATE OR REPLACE FUNCTION public.admin_update_feedback_ticket(
  p_secret TEXT,
  p_ticket_id UUID,
  p_status TEXT
) RETURNS JSONB AS $$
BEGIN
  IF p_secret IS NULL OR p_secret <> 'onze-admin-2026' THEN
    RAISE EXCEPTION 'Unauthorized admin key';
  END IF;
  IF p_status NOT IN ('OPEN', 'IN_PROGRESS', 'RESOLVED') THEN
    RETURN jsonb_build_object('error', 'Status inválido.');
  END IF;
  UPDATE public.feedback_tickets SET status = p_status WHERE id = p_ticket_id;
  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.admin_update_feedback_ticket(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_feedback_ticket(text, uuid, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
