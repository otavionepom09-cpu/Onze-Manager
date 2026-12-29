-- ============================================================================
-- ONZE MANAGER — PERSISTÊNCIA ESTRUTURADA DO CRIADOR 3D DE TREINADORES
-- Migração aditiva 100% retrocompatível (isolada por carreira via save_id)
-- ============================================================================

ALTER TABLE public.managers
  ADD COLUMN IF NOT EXISTS appearance_config JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.managers.appearance_config IS
  'Configuração estruturada completa do treinador 3D (Corpo, Rosto/ARKit, Cabelo, Pele/Olhos, Vestimentas e Calçados), isolada por carreira.';
