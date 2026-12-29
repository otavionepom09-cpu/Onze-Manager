-- ============================================================================
-- ONZE MANAGER v5.0 — COPAS ATÉ A FINAL, INFRAESTRUTURA, PATROCÍNIO, EMPRÉSTIMOS
-- Seguro e idempotente (execução < 2s no Supabase SQL Editor).
-- ============================================================================

-- 1. INFRAESTRUTURA & PATROCINADOR MASTER EM SAVE_CLUBS
ALTER TABLE public.save_clubs
  ADD COLUMN IF NOT EXISTS training_level INTEGER NOT NULL DEFAULT 1 CHECK (training_level BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS youth_level INTEGER NOT NULL DEFAULT 1 CHECK (youth_level BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS medical_level INTEGER NOT NULL DEFAULT 1 CHECK (medical_level BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS sponsor_name TEXT,
  ADD COLUMN IF NOT EXISTS sponsor_annual_eur BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sponsor_season INTEGER;

-- 2. EMPRÉSTIMOS E PRÉ-CONTRATOS EM SAVE_PLAYERS
ALTER TABLE public.save_players
  ADD COLUMN IF NOT EXISTS is_loaned_in BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS loan_option_price BIGINT;

-- 3. RPC: EVOLUIR INFRAESTRUTURA DO CLUBE (CT, BASE, DEPTO MÉDICO)
CREATE OR REPLACE FUNCTION public.upgrade_club_facility(
  p_save_id UUID,
  p_facility TEXT
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_date DATE;
  v_balance BIGINT;
  v_current_level INTEGER;
  v_cost BIGINT;
  v_label TEXT;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id, sc.finance_balance,
    CASE p_facility
      WHEN 'TRAINING' THEN sc.training_level
      WHEN 'YOUTH' THEN sc.youth_level
      WHEN 'MEDICAL' THEN sc.medical_level
      ELSE NULL
    END
  INTO v_date, v_club_id, v_balance, v_current_level
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL OR v_current_level IS NULL THEN
    RETURN jsonb_build_object('error', 'Instalação inválida ou clube não encontrado.');
  END IF;

  IF v_current_level >= 5 THEN
    RETURN jsonb_build_object('error', 'Esta instalação já está no nível máximo (Nível 5).');
  END IF;

  v_cost := v_current_level * 2500000;
  IF v_balance < v_cost THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente em caixa para esta obra.');
  END IF;

  v_label := CASE p_facility
    WHEN 'TRAINING' THEN 'Centro de Treinamento'
    WHEN 'YOUTH' THEN 'Academia de Base'
    ELSE 'Departamento Médico'
  END;

  UPDATE public.save_clubs
  SET
    finance_balance = finance_balance - v_cost,
    training_level = CASE WHEN p_facility = 'TRAINING' THEN training_level + 1 ELSE training_level END,
    youth_level = CASE WHEN p_facility = 'YOUTH' THEN youth_level + 1 ELSE youth_level END,
    medical_level = CASE WHEN p_facility = 'MEDICAL' THEN medical_level + 1 ELSE medical_level END
  WHERE save_id = p_save_id AND club_id = v_club_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (p_save_id, v_club_id, v_date, 'FACILITIES', -v_cost, 'Obra: ' || v_label || ' → Nível ' || (v_current_level + 1));

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'FINANCE', 'Modernização: ' || v_label, 'O clube investiu na infraestrutura e elevou o ' || v_label || ' para o Nível ' || (v_current_level + 1) || '.');

  RETURN jsonb_build_object('success', true, 'new_level', v_current_level + 1, 'cost', v_cost);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.upgrade_club_facility(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upgrade_club_facility(uuid, text) TO authenticated;

-- 4. RPC: ASSINAR PATROCINADOR MASTER DA TEMPORADA
CREATE OR REPLACE FUNCTION public.sign_master_sponsor(
  p_save_id UUID,
  p_sponsor_name TEXT,
  p_amount_eur BIGINT
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_date DATE;
  v_season INTEGER;
  v_existing_season INTEGER;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", s.current_season, m.club_id, sc.sponsor_season
    INTO v_date, v_season, v_club_id, v_existing_season
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  IF v_existing_season = v_season THEN
    RETURN jsonb_build_object('error', 'Você já assinou contrato de Patrocinador Master nesta temporada.');
  END IF;

  IF p_amount_eur < 500000 OR p_amount_eur > 45000000 THEN
    RETURN jsonb_build_object('error', 'Valor de patrocínio fora do intervalo permitido.');
  END IF;

  UPDATE public.save_clubs
  SET
    finance_balance = finance_balance + p_amount_eur,
    sponsor_name = trim(p_sponsor_name),
    sponsor_annual_eur = p_amount_eur,
    sponsor_season = v_season
  WHERE save_id = p_save_id AND club_id = v_club_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (p_save_id, v_club_id, v_date, 'SPONSORSHIP', p_amount_eur, 'Patrocinador Master ' || v_season || ': ' || trim(p_sponsor_name));

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'FINANCE', 'Novo Patrocinador Master: ' || trim(p_sponsor_name), 'Acordo comercial fechado para a temporada ' || v_season || ' reforçando o caixa do clube.');

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.sign_master_sponsor(uuid, text, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sign_master_sponsor(uuid, text, bigint) TO authenticated;

-- 5. RPC: AVANÇAR FASE DE COPA (OITAVAS -> QUARTAS -> SEMIFINAL -> FINAL -> CAMPEÃO)
CREATE OR REPLACE FUNCTION public.advance_cup_stage(
  p_save_id UUID,
  p_competition_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_date DATE;
  v_user_club_id UUID;
  v_comp_name TEXT;
  v_comp_scope TEXT;
  v_latest_stage TEXT;
  v_unplayed INTEGER;
  v_next_stage TEXT;
  v_winners UUID[];
  v_winner_id UUID;
  v_winner_name TEXT;
  v_prize BIGINT;
  v_i INTEGER := 1;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, s."current_date", m.club_id
    INTO v_season, v_date, v_user_club_id
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_user_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT name, scope INTO v_comp_name, v_comp_scope
  FROM public.competitions WHERE id = p_competition_id;

  -- Identifica a fase mais avançada existente
  SELECT stage INTO v_latest_stage
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = p_competition_id AND season_year = v_season
  ORDER BY CASE stage
    WHEN 'FINAL' THEN 4
    WHEN 'SEMI_FINAL' THEN 3
    WHEN 'QUARTER_FINAL' THEN 2
    WHEN 'ROUND_OF_16' THEN 1
    ELSE 0
  END DESC
  LIMIT 1;

  IF v_latest_stage IS NULL THEN
    RETURN jsonb_build_object('error', 'Sorteie as oitavas de final primeiro.');
  END IF;

  SELECT count(*) INTO v_unplayed
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = p_competition_id AND season_year = v_season
    AND stage = v_latest_stage AND played = false;

  IF v_unplayed > 0 THEN
    RETURN jsonb_build_object('error', 'Ainda restam ' || v_unplayed || ' partida(s) pendente(s) nesta fase.');
  END IF;

  -- Coleta vencedores (empate decide por pênaltis determinístico)
  SELECT ARRAY_AGG(
    CASE
      WHEN home_score > away_score THEN home_team_id
      WHEN away_score > home_score THEN away_team_id
      WHEN COALESCE(penalty_home, 0) > COALESCE(penalty_away, 0) THEN home_team_id
      WHEN COALESCE(penalty_away, 0) > COALESCE(penalty_home, 0) THEN away_team_id
      WHEN (hashtext(id::text) % 2) = 0 THEN home_team_id
      ELSE away_team_id
    END
  ) INTO v_winners
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = p_competition_id AND season_year = v_season
    AND stage = v_latest_stage;

  IF v_latest_stage = 'FINAL' THEN
    v_winner_id := v_winners[1];
    SELECT name INTO v_winner_name FROM public.clubs WHERE id = v_winner_id;
    v_prize := CASE WHEN v_comp_scope = 'CONTINENTAL' THEN 12000000 ELSE 4000000 END;

    UPDATE public.save_clubs
    SET finance_balance = finance_balance + v_prize
    WHERE save_id = p_save_id AND club_id = v_winner_id;

    IF v_winner_id = v_user_club_id THEN
      INSERT INTO public.save_trophies (save_id, club_id, competition_id, competition_name, season_year, trophy_type)
      VALUES (p_save_id, v_winner_id, p_competition_id, v_comp_name, v_season, CASE WHEN v_comp_scope = 'CONTINENTAL' THEN 'CONTINENTAL' ELSE 'CUP' END)
      ON CONFLICT DO NOTHING;

      UPDATE public.managers SET reputation = LEAST(100, reputation + 8) WHERE save_id = p_save_id;
    END IF;

    INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
    VALUES (p_save_id, v_date, 'MATCH', 'CAMPEÃO: ' || v_winner_name || ' conquista ' || v_comp_name || '!', v_winner_name || ' levantou a taça da temporada ' || v_season || ' e recebeu premiação milionária!');

    RETURN jsonb_build_object('success', true, 'champion', v_winner_name);
  END IF;

  v_next_stage := CASE v_latest_stage
    WHEN 'ROUND_OF_16' THEN 'QUARTER_FINAL'
    WHEN 'QUARTER_FINAL' THEN 'SEMI_FINAL'
    WHEN 'SEMI_FINAL' THEN 'FINAL'
    ELSE NULL
  END;

  WHILE v_i < COALESCE(array_length(v_winners, 1), 0) LOOP
    INSERT INTO public.save_matches (
      save_id, competition_id, home_team_id, away_team_id, match_date, season_year, stage, is_knockout
    ) VALUES (
      p_save_id, p_competition_id, v_winners[v_i], v_winners[v_i + 1], v_date + 14, v_season, v_next_stage, true
    );
    v_i := v_i + 2;
  END LOOP;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'MATCH', v_comp_name || ': Próxima fase sorteada', 'Os confrontos da fase ' || v_next_stage || ' foram definidos no calendário.');

  RETURN jsonb_build_object('success', true, 'next_stage', v_next_stage);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.advance_cup_stage(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.advance_cup_stage(uuid, uuid) TO authenticated;

-- 6. RPC: EMPRÉSTIMO COM OPÇÃO DE COMPRA OU PRÉ-CONTRATO
CREATE OR REPLACE FUNCTION public.acquire_player_deal(
  p_save_id UUID,
  p_player_id UUID,
  p_deal_type TEXT
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_date DATE;
  v_user_club_id UUID;
  v_balance BIGINT;
  v_seller_club_id UUID;
  v_player_name TEXT;
  v_val BIGINT;
  v_fee BIGINT;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id, sc.finance_balance
    INTO v_date, v_user_club_id, v_balance
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_user_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT sp.club_id, trim(p.first_name || ' ' || p.last_name), p.value
    INTO v_seller_club_id, v_player_name, v_val
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  WHERE sp.save_id = p_save_id AND sp.player_id = p_player_id
  LIMIT 1;

  IF v_seller_club_id IS NULL OR v_seller_club_id = v_user_club_id THEN
    RETURN jsonb_build_object('error', 'Jogador indisponível para este acordo.');
  END IF;

  IF p_deal_type = 'LOAN' THEN
    v_fee := GREATEST(50000, round(v_val * 0.15)::bigint);
  ELSIF p_deal_type = 'PRE_CONTRACT' THEN
    v_fee := GREATEST(30000, round(v_val * 0.08)::bigint);
  ELSE
    RETURN jsonb_build_object('error', 'Modalidade de acordo inválida.');
  END IF;

  IF v_balance < v_fee THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente para taxas/luvas do acordo.');
  END IF;

  UPDATE public.save_clubs SET finance_balance = finance_balance - v_fee
  WHERE save_id = p_save_id AND club_id = v_user_club_id;

  IF p_deal_type = 'LOAN' THEN
    UPDATE public.save_clubs SET finance_balance = finance_balance + v_fee
    WHERE save_id = p_save_id AND club_id = v_seller_club_id;
  END IF;

  UPDATE public.save_players
  SET
    club_id = v_user_club_id,
    squad_status = 'RESERVE',
    morale = 92,
    is_loaned_in = (p_deal_type = 'LOAN'),
    loan_option_price = CASE WHEN p_deal_type = 'LOAN' THEN v_val ELSE NULL END
  WHERE save_id = p_save_id AND player_id = p_player_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (
    p_save_id, v_user_club_id, v_date, 'TRANSFER', -v_fee,
    CASE WHEN p_deal_type = 'LOAN' THEN 'Taxa de empréstimo: ' ELSE 'Luvas de pré-contrato: ' END || v_player_name
  );

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (
    p_save_id, v_date, 'TRANSFER',
    CASE WHEN p_deal_type = 'LOAN' THEN 'Empréstimo fechado: ' ELSE 'Pré-contrato assinado: ' END || v_player_name,
    v_player_name || CASE WHEN p_deal_type = 'LOAN' THEN ' chega por empréstimo com opção de compra fixada.' ELSE ' assinou pré-contrato e reforça o elenco sem taxa de transferência!' END
  );

  RETURN jsonb_build_object('success', true, 'fee', v_fee, 'playerName', v_player_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.acquire_player_deal(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acquire_player_deal(uuid, uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
