-- ============================================================================
-- ONZE MANAGER — CORREÇÃO DEFINITIVA DAS CHECK CONSTRAINTS DE SALVAMENTO
-- Garante que TODAS as RPCs (empréstimos bancários, obras/CT/Base/DM,
-- patrocínios, sócio-torcedor, comissão técnica, transferências e notícias)
-- gravem sem jamais falhar por restrição de categoria no Postgres.
-- ============================================================================

BEGIN;

ALTER TABLE public.save_finances_ledger
  DROP CONSTRAINT IF EXISTS save_finances_ledger_category_check;

ALTER TABLE public.save_finances_ledger
  ADD CONSTRAINT save_finances_ledger_category_check
  CHECK (
    category IN (
      'TICKETS',
      'WAGES',
      'TRANSFERS',
      'TRANSFER',
      'INFRASTRUCTURE',
      'FACILITIES',
      'SPONSORSHIP',
      'PRIZE',
      'LOAN',
      'STAFF',
      'MEDICAL',
      'OTHER'
    )
  );

ALTER TABLE public.save_news_events
  DROP CONSTRAINT IF EXISTS save_news_events_category_check;

ALTER TABLE public.save_news_events
  ADD CONSTRAINT save_news_events_category_check
  CHECK (
    category IN (
      'BOARD',
      'MATCH',
      'TRANSFER',
      'SEASON',
      'CAREER',
      'SYSTEM',
      'FINANCE',
      'INJURY',
      'YOUTH'
    )
  );

COMMIT;
