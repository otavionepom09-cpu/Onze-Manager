-- ============================================================================
-- ONZE MANAGER — SCHEMA DE EMPRÉSTIMO REAL + LIMPEZA DE FICTÍCIOS ANTIGOS
-- Execute ESTE arquivo primeiro no Supabase SQL Editor.
-- ============================================================================

BEGIN;

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS is_loan BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS loan_from_club_name TEXT;

-- Remove jogadores fictícios antigos (is_fictional = true) de clubes que já têm >= 15 jogadores reais
DELETE FROM public.players p
WHERE p.is_fictional = true
  AND EXISTS (
    SELECT 1
    FROM public.players r
    WHERE r.club_id = p.club_id
      AND r.is_fictional = false
    GROUP BY r.club_id
    HAVING count(*) >= 15
  );

COMMIT;
