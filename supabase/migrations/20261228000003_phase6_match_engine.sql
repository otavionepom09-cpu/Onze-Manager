-- ============================================================================
-- ONZE MANAGER — FASE 6: MOTOR DE PARTIDAS E RELATÓRIO ESTATÍSTICO
-- ============================================================================

ALTER TABLE public.save_matches
  ADD COLUMN IF NOT EXISTS match_report JSONB NOT NULL DEFAULT '{}'::jsonb;
