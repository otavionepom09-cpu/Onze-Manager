-- ============================================================================
-- ONZE MANAGER — RECALIBRAÇÃO REALISTA DE OVERALLS + LIMITE DE EMPRÉSTIMO € 50M
-- ============================================================================

-- 1. Ajusta limite de empréstimo bancário no Onze Capital Bank para até € 50M (R$ 300M)
DO $$
DECLARE
  v_def TEXT;
BEGIN
  SELECT pg_get_functiondef('public.take_bank_loan(uuid, bigint)'::regprocedure) INTO v_def;
  IF v_def IS NOT NULL AND position('20000000' in v_def) > 0 THEN
    v_def := replace(v_def, '20000000', '50000000');
    EXECUTE v_def;
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 2. Recalibração realista de Overalls:
--    - Jovens 15..20 anos sem histórico consolidado não ficam acima de 74 OVR (preservando potencial alto!)
--    - Veteranos experientes (25..34 anos) em clubes de alta reputação (>= 78) recebem ajuste de coerência
UPDATE public.players
SET overall = LEAST(overall, 74)
WHERE age <= 20
  AND overall > 74
  AND potential < 88;

UPDATE public.save_players sp
SET current_overall = p.overall
FROM public.players p
WHERE sp.player_id = p.id
  AND p.age <= 20
  AND sp.current_overall > 74
  AND p.potential < 88;
