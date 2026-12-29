-- ============================================================================
-- ONZE MANAGER — BANCO ONZE CAPITAL, DÍVIDAS E TRANSFER BAN PROGRESSIVO (4 NÍVEIS)
-- Nível 1 (3m atraso): Transfer Ban de Contratações (sem comprar/emprestar)
-- Nível 2 (6m atraso): Transfer Ban Total (sem contratar, inscrever ou vender)
-- Nível 3 (9m atraso): Perda de 6 pontos na liga
-- Nível 4 (12m atraso): Perda adicional de 12 pontos + Rebaixamento Administrativo
-- ============================================================================

-- 1. COLUNAS DE PUNIÇÃO EM SAVE_CLUBS
ALTER TABLE public.save_clubs
  ADD COLUMN IF NOT EXISTS transfer_ban_level INTEGER NOT NULL DEFAULT 0 CHECK (transfer_ban_level BETWEEN 0 AND 4),
  ADD COLUMN IF NOT EXISTS forced_relegation BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. TABELA DE EMPRÉSTIMOS BANCÁRIOS POR SAVE
CREATE TABLE IF NOT EXISTS public.save_bank_loans (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  bank_name TEXT NOT NULL DEFAULT 'Onze Capital Bank',
  principal_eur BIGINT NOT NULL CHECK (principal_eur > 0),
  interest_rate NUMERIC(5,2) NOT NULL DEFAULT 12.00,
  total_due_eur BIGINT NOT NULL CHECK (total_due_eur > 0),
  remaining_eur BIGINT NOT NULL CHECK (remaining_eur >= 0),
  taken_date DATE NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'OVERDUE', 'PAID')),
  ban_level_applied INTEGER NOT NULL DEFAULT 0 CHECK (ban_level_applied BETWEEN 0 AND 4),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_save_bank_loans_lookup
  ON public.save_bank_loans (save_id, club_id, status);

ALTER TABLE public.save_bank_loans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Manage save_bank_loans" ON public.save_bank_loans;
CREATE POLICY "Manage save_bank_loans"
  ON public.save_bank_loans FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

-- 3. RPC: CONTRATAR EMPRÉSTIMO NO ONZE CAPITAL BANK
CREATE OR REPLACE FUNCTION public.take_bank_loan(
  p_save_id UUID,
  p_amount_eur BIGINT
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_date DATE;
  v_active_count INTEGER;
  v_total_due BIGINT;
  v_due_date DATE;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id
    INTO v_date, v_club_id
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  IF p_amount_eur < 500000 OR p_amount_eur > 50000000 THEN
    RETURN jsonb_build_object('error', 'Valor de empréstimo deve estar entre € 500 mil e € 50 milhões.');
  END IF;

  SELECT count(*) INTO v_active_count
  FROM public.save_bank_loans
  WHERE save_id = p_save_id AND club_id = v_club_id AND status IN ('ACTIVE', 'OVERDUE');

  IF v_active_count >= 2 THEN
    RETURN jsonb_build_object('error', 'O Onze Capital Bank permite no máximo 2 empréstimos ativos simultaneamente.');
  END IF;

  v_total_due := round(p_amount_eur * 1.12)::bigint;
  v_due_date := (v_date + INTERVAL '1 year')::date;

  INSERT INTO public.save_bank_loans (
    save_id, club_id, bank_name, principal_eur, interest_rate, total_due_eur, remaining_eur, taken_date, due_date, status
  ) VALUES (
    p_save_id, v_club_id, 'Onze Capital Bank', p_amount_eur, 12.00, v_total_due, v_total_due, v_date, v_due_date, 'ACTIVE'
  );

  UPDATE public.save_clubs
  SET finance_balance = finance_balance + p_amount_eur
  WHERE save_id = p_save_id AND club_id = v_club_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (p_save_id, v_club_id, v_date, 'LOAN', p_amount_eur, 'Empréstimo Onze Capital Bank (vencimento: ' || v_due_date || ')');

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'FINANCE', 'Aporte do Onze Capital Bank aprovado', 'O clube contraiu empréstimo bancário com vencimento em ' || v_due_date || '. Caso não seja quitado no prazo, o clube estará sujeito a Transfer Ban e perda de pontos.');

  RETURN jsonb_build_object('success', true, 'due_date', v_due_date, 'total_due_eur', v_total_due);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.take_bank_loan(uuid, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.take_bank_loan(uuid, bigint) TO authenticated;

-- 4. RPC: AMORTIZAR OU QUITAR EMPRÉSTIMO BANCÁRIO (REMOVE TRANSFER BAN QUANDO QUITADO)
CREATE OR REPLACE FUNCTION public.pay_bank_loan(
  p_save_id UUID,
  p_loan_id UUID,
  p_amount_eur BIGINT
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_date DATE;
  v_balance BIGINT;
  v_loan RECORD;
  v_pay BIGINT;
  v_new_remaining BIGINT;
  v_max_ban INTEGER;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id, sc.finance_balance
    INTO v_date, v_club_id, v_balance
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT * INTO v_loan
  FROM public.save_bank_loans
  WHERE id = p_loan_id AND save_id = p_save_id AND club_id = v_club_id AND status IN ('ACTIVE', 'OVERDUE')
  FOR UPDATE;

  IF v_loan.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Empréstimo não encontrado ou já quitado.');
  END IF;

  v_pay := LEAST(v_loan.remaining_eur, GREATEST(1, p_amount_eur));
  IF v_balance < v_pay THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente em caixa para este pagamento.');
  END IF;

  v_new_remaining := v_loan.remaining_eur - v_pay;

  UPDATE public.save_clubs
  SET finance_balance = finance_balance - v_pay
  WHERE save_id = p_save_id AND club_id = v_club_id;

  UPDATE public.save_bank_loans
  SET
    remaining_eur = v_new_remaining,
    status = CASE WHEN v_new_remaining <= 0 THEN 'PAID' ELSE status END,
    ban_level_applied = CASE WHEN v_new_remaining <= 0 THEN 0 ELSE ban_level_applied END
  WHERE id = p_loan_id;

  -- Recalcula o nível de Transfer Ban do clube com base nas dívidas ainda em atraso
  SELECT COALESCE(MAX(ban_level_applied), 0) INTO v_max_ban
  FROM public.save_bank_loans
  WHERE save_id = p_save_id AND club_id = v_club_id AND status = 'OVERDUE';

  UPDATE public.save_clubs
  SET transfer_ban_level = v_max_ban
  WHERE save_id = p_save_id AND club_id = v_club_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (
    p_save_id, v_club_id, v_date, 'LOAN_REPAYMENT', -v_pay,
    CASE WHEN v_new_remaining <= 0 THEN 'Quitação integral — Onze Capital Bank' ELSE 'Amortização de dívida — Onze Capital Bank' END
  );

  IF v_new_remaining <= 0 THEN
    INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
    VALUES (p_save_id, v_date, 'FINANCE', 'Dívida quitada com o Onze Capital Bank!', 'O clube quitou seu débito bancário. Eventuais restrições de Transfer Ban ligadas a este contrato foram levantadas.');
  END IF;

  RETURN jsonb_build_object('success', true, 'paid', v_pay, 'remaining', v_new_remaining, 'transfer_ban_level', v_max_ban);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.pay_bank_loan(uuid, uuid, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pay_bank_loan(uuid, uuid, bigint) TO authenticated;

-- 5. RPC: AVALIAR VENCIMENTOS E APLICAR ESCADA DE TRANSFER BAN (CHAMADO NO AVANÇO DO CALENDÁRIO)
CREATE OR REPLACE FUNCTION public.evaluate_bank_loans_for_save(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_date DATE;
  v_season INTEGER;
  v_club_id UUID;
  v_balance BIGINT;
  v_loan RECORD;
  v_days_overdue INTEGER;
  v_target_level INTEGER;
  v_max_ban INTEGER := 0;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", s.current_season, m.club_id, sc.finance_balance
    INTO v_date, v_season, v_club_id, v_balance
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RETURN jsonb_build_object('ok', false); END IF;

  FOR v_loan IN
    SELECT * FROM public.save_bank_loans
    WHERE save_id = p_save_id AND club_id = v_club_id AND status IN ('ACTIVE', 'OVERDUE') AND due_date <= v_date
    ORDER BY due_date ASC
  LOOP
    -- Se tem caixa suficiente no vencimento, quita automaticamente
    IF v_loan.status = 'ACTIVE' AND v_balance >= v_loan.remaining_eur THEN
      v_balance := v_balance - v_loan.remaining_eur;
      UPDATE public.save_clubs SET finance_balance = v_balance WHERE save_id = p_save_id AND club_id = v_club_id;
      UPDATE public.save_bank_loans SET remaining_eur = 0, status = 'PAID', ban_level_applied = 0 WHERE id = v_loan.id;
      INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
      VALUES (p_save_id, v_club_id, v_date, 'LOAN_REPAYMENT', -v_loan.remaining_eur, 'Débito automático no vencimento — Onze Capital Bank');
      INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
      VALUES (p_save_id, v_date, 'FINANCE', 'Empréstimo bancário quitado no prazo', 'O clube honrou seu compromisso financeiro com o Onze Capital Bank sem sofrer sanções.');
      CONTINUE;
    END IF;

    -- Marca como OVERDUE
    IF v_loan.status = 'ACTIVE' THEN
      UPDATE public.save_bank_loans SET status = 'OVERDUE' WHERE id = v_loan.id;
      INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
      VALUES (p_save_id, v_date, 'FINANCE', 'ALERTA: Dívida vencida no Onze Capital Bank!', 'O clube não tinha caixa suficiente para pagar o empréstimo no vencimento. Você tem 3 meses para quitar antes do Transfer Ban Nível 1!');
    END IF;

    v_days_overdue := GREATEST(0, v_date - v_loan.due_date);
    v_target_level := CASE
      WHEN v_days_overdue >= 365 THEN 4
      WHEN v_days_overdue >= 270 THEN 3
      WHEN v_days_overdue >= 180 THEN 2
      WHEN v_days_overdue >= 90 THEN 1
      ELSE 0
    END;

    IF v_target_level > v_loan.ban_level_applied THEN
      UPDATE public.save_bank_loans SET ban_level_applied = v_target_level WHERE id = v_loan.id;

      IF v_target_level = 1 THEN
        INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
        VALUES (p_save_id, v_date, 'FINANCE', 'TRANSFER BAN NÍVEL 1 (3 meses de atraso)', 'Por inadimplência com o Onze Capital Bank, o clube está PROIBIDO de contratar novos jogadores até quitar a dívida.');
      ELSIF v_target_level = 2 THEN
        INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
        VALUES (p_save_id, v_date, 'FINANCE', 'TRANSFER BAN TOTAL — NÍVEL 2 (6 meses de atraso)', 'Sanção agravada: o clube está proibido de contratar, inscrever atletas da base e vender jogadores!');
        UPDATE public.save_clubs SET board_confidence = GREATEST(10, board_confidence - 12) WHERE save_id = p_save_id AND club_id = v_club_id;
      ELSIF v_target_level = 3 THEN
        UPDATE public.save_competition_teams
        SET points = GREATEST(0, points - 6)
        WHERE save_id = p_save_id AND club_id = v_club_id AND season_year = v_season;

        INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
        VALUES (p_save_id, v_date, 'FINANCE', 'PERDA DE 6 PONTOS — NÍVEL 3 (9 meses de atraso)', 'A federação puniu o clube com a perda de 6 pontos na tabela da liga devido à dívida bancária não quitada!');
        UPDATE public.save_clubs SET board_confidence = GREATEST(10, board_confidence - 15) WHERE save_id = p_save_id AND club_id = v_club_id;
      ELSIF v_target_level = 4 THEN
        UPDATE public.save_competition_teams
        SET points = GREATEST(0, points - 12)
        WHERE save_id = p_save_id AND club_id = v_club_id AND season_year = v_season;

        UPDATE public.save_clubs
        SET forced_relegation = TRUE, board_confidence = GREATEST(5, board_confidence - 25)
        WHERE save_id = p_save_id AND club_id = v_club_id;

        INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
        VALUES (p_save_id, v_date, 'FINANCE', 'PUNIÇÃO MÁXIMA: -12 PONTOS E REBAIXAMENTO ADMINISTRATIVO (12 meses)', 'Após 1 ano de inadimplência, o clube perdeu mais 12 pontos e teve o rebaixamento administrativo decretado na liga!');
      END IF;
    END IF;

    IF v_target_level > v_max_ban THEN v_max_ban := v_target_level; END IF;
  END LOOP;

  UPDATE public.save_clubs
  SET transfer_ban_level = v_max_ban
  WHERE save_id = p_save_id AND club_id = v_club_id;

  RETURN jsonb_build_object('ok', true, 'transfer_ban_level', v_max_ban);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.evaluate_bank_loans_for_save(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.evaluate_bank_loans_for_save(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
