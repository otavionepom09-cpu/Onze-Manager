-- ============================================================================
-- ONZE MANAGER v7.0 — SUPER MUNDIAL DE CLUBES, INTERCONTINENTAL, SUPERCOPA,
-- SÓCIO-TORCEDOR, PREÇO DE INGRESSO E DEPARTAMENTO MÉDICO INTERATIVO
-- ============================================================================

-- 1. NOVAS COMPETIÇÕES OFICIAIS (SUPERCOPA, INTERCONTINENTAL E SUPER MUNDIAL)
INSERT INTO public.competitions (id, country_id, name, type, scope, tier, reputation) VALUES
  ('99999999-9999-4999-a999-000000000004', NULL, 'Supercopa Nacional', 'CUP', 'NATIONAL', 1, 85),
  ('99999999-9999-4999-a999-000000000005', NULL, 'Copa Intercontinental da FIFA', 'CUP', 'INTERNATIONAL', 1, 95),
  ('99999999-9999-4999-a999-000000000006', NULL, 'Super Mundial de Clubes da FIFA', 'CUP', 'INTERNATIONAL', 1, 100)
ON CONFLICT (id) DO NOTHING;

-- 2. COLUNAS DE SÓCIO-TORCEDOR, INGRESSOS E LESÃO
ALTER TABLE public.save_clubs
  ADD COLUMN IF NOT EXISTS ticket_tier TEXT NOT NULL DEFAULT 'STANDARD' CHECK (ticket_tier IN ('POPULAR', 'STANDARD', 'PREMIUM')),
  ADD COLUMN IF NOT EXISTS socio_members INTEGER NOT NULL DEFAULT 15000 CHECK (socio_members >= 0),
  ADD COLUMN IF NOT EXISTS last_socio_campaign_season INTEGER;

ALTER TABLE public.save_players
  ADD COLUMN IF NOT EXISTS injury_type TEXT;

-- 3. RPC: SORTEAR SUPERCOPA NACIONAL (FINAL EM JOGO ÚNICO)
CREATE OR REPLACE FUNCTION public.start_super_cup(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_date DATE;
  v_club_id UUID;
  v_country_id UUID;
  v_comp_id UUID := '99999999-9999-4999-a999-000000000004'::uuid;
  v_rival_id UUID;
  v_existing INTEGER;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, s."current_date", m.club_id, c.country_id
    INTO v_season, v_date, v_club_id, v_country_id
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.clubs c ON c.id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT count(*) INTO v_existing
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = v_comp_id AND season_year = v_season;
  IF v_existing > 0 THEN RETURN jsonb_build_object('error', 'Supercopa já disputada/agendada nesta temporada.'); END IF;

  SELECT id INTO v_rival_id
  FROM public.clubs
  WHERE country_id = v_country_id AND id <> v_club_id
  ORDER BY reputation DESC, random()
  LIMIT 1;

  INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year, stage, is_knockout)
  VALUES (p_save_id, v_comp_id, v_club_id, v_rival_id, v_date + 5, v_season, 'FINAL', true);

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'MATCH', 'Final da Supercopa Nacional definida!', 'Decisão em jogo único valendo a primeira taça oficial da temporada ' || v_season || '.');

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.start_super_cup(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_super_cup(uuid) TO authenticated;

-- 4. RPC: SORTEAR COPA INTERCONTINENTAL DA FIFA (ANUAL — SEMIFINAL COM 4 CAMPEÕES CONTINENTAIS)
CREATE OR REPLACE FUNCTION public.start_intercontinental_cup(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_date DATE;
  v_club_id UUID;
  v_comp_id UUID := '99999999-9999-4999-a999-000000000005'::uuid;
  v_existing INTEGER;
  v_club_ids UUID[];
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, s."current_date", m.club_id
    INTO v_season, v_date, v_club_id
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT count(*) INTO v_existing
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = v_comp_id AND season_year = v_season;
  IF v_existing > 0 THEN RETURN jsonb_build_object('error', 'Copa Intercontinental já sorteada nesta temporada.'); END IF;

  SELECT ARRAY_AGG(id) INTO v_club_ids
  FROM (
    SELECT id FROM (
      SELECT v_club_id AS id
      UNION ALL
      SELECT c.id FROM public.clubs c
      JOIN public.countries co ON co.id = c.country_id
      WHERE c.id <> v_club_id AND co.code IN ('ESP', 'ENG', 'ITA', 'GER', 'FRA', 'BRA', 'ARG', 'MEX', 'KSA', 'JPN')
      ORDER BY c.reputation DESC, random()
      LIMIT 3
    ) sub
    ORDER BY random()
  ) shuffled;

  INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year, stage, is_knockout)
  VALUES
    (p_save_id, v_comp_id, v_club_ids[1], v_club_ids[2], v_date + 8, v_season, 'SEMI_FINAL', true),
    (p_save_id, v_comp_id, v_club_ids[3], v_club_ids[4], v_date + 8, v_season, 'SEMI_FINAL', true);

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'MATCH', 'Copa Intercontinental da FIFA sorteada!', 'Os campeões continentais se enfrentam na tradicional Copa Intercontinental anual!');

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.start_intercontinental_cup(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_intercontinental_cup(uuid) TO authenticated;

-- 5. RPC: SORTEAR SUPER MUNDIAL DE CLUBES DA FIFA (O MAIOR TORNEIO DE CLUBES DA HISTÓRIA!)
CREATE OR REPLACE FUNCTION public.start_super_club_world_cup(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_date DATE;
  v_club_id UUID;
  v_comp_id UUID := '99999999-9999-4999-a999-000000000006'::uuid;
  v_existing INTEGER;
  v_club_ids UUID[];
  v_i INTEGER := 1;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, s."current_date", m.club_id
    INTO v_season, v_date, v_club_id
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT count(*) INTO v_existing
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = v_comp_id AND season_year = v_season;
  IF v_existing > 0 THEN RETURN jsonb_build_object('error', 'Super Mundial de Clubes já sorteado nesta temporada.'); END IF;

  -- Seleciona o clube do usuário + 15 maiores potências mundiais reais (Europa, Sul-América, Ásia, Concacaf)
  SELECT ARRAY_AGG(id) INTO v_club_ids
  FROM (
    SELECT id FROM (
      SELECT v_club_id AS id
      UNION ALL
      SELECT c.id FROM public.clubs c
      JOIN public.countries co ON co.id = c.country_id
      WHERE c.id <> v_club_id AND co.code IN ('ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'BRA', 'ARG', 'KSA', 'MEX', 'USA', 'JPN', 'URU')
      ORDER BY c.reputation DESC, random()
      LIMIT 15
    ) sub
    ORDER BY random()
  ) shuffled;

  WHILE v_i <= 15 LOOP
    INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year, stage, is_knockout)
    VALUES (p_save_id, v_comp_id, v_club_ids[v_i], v_club_ids[v_i + 1], v_date + 12, v_season, 'ROUND_OF_16', true);
    v_i := v_i + 2;
  END LOOP;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'MATCH', 'SUPER MUNDIAL DE CLUBES DA FIFA: Sorteio Histórico!', 'Os maiores clubes do planeta se enfrentam no Super Mundial de Clubes da FIFA valendo € 40 milhões e a taça mais cobiçada da história!');

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.start_super_club_world_cup(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_super_club_world_cup(uuid) TO authenticated;

-- 6. ATUALIZA ADVANCE_CUP_STAGE PARA PREMIAÇÃO HISTÓRICA DO SUPER MUNDIAL (€ 40M) E INTERCONTINENTAL (€ 15M)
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
  v_rep_gain INTEGER;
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
    RETURN jsonb_build_object('error', 'Sorteie a competição primeiro.');
  END IF;

  SELECT count(*) INTO v_unplayed
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = p_competition_id AND season_year = v_season
    AND stage = v_latest_stage AND played = false;

  IF v_unplayed > 0 THEN
    RETURN jsonb_build_object('error', 'Ainda restam ' || v_unplayed || ' partida(s) pendente(s) nesta fase.');
  END IF;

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

    v_prize := CASE
      WHEN p_competition_id = '99999999-9999-4999-a999-000000000006'::uuid THEN 40000000
      WHEN p_competition_id = '99999999-9999-4999-a999-000000000005'::uuid THEN 15000000
      WHEN v_comp_scope = 'CONTINENTAL' THEN 12000000
      WHEN p_competition_id = '99999999-9999-4999-a999-000000000004'::uuid THEN 2500000
      ELSE 4000000
    END;

    v_rep_gain := CASE
      WHEN p_competition_id = '99999999-9999-4999-a999-000000000006'::uuid THEN 15
      WHEN p_competition_id = '99999999-9999-4999-a999-000000000005'::uuid THEN 10
      ELSE 8
    END;

    UPDATE public.save_clubs SET finance_balance = finance_balance + v_prize
    WHERE save_id = p_save_id AND club_id = v_winner_id;

    IF v_winner_id = v_user_club_id THEN
      INSERT INTO public.save_trophies (save_id, club_id, competition_id, competition_name, season_year, trophy_type)
      VALUES (p_save_id, v_winner_id, p_competition_id, v_comp_name, v_season, CASE WHEN v_comp_scope = 'INTERNATIONAL' THEN 'WORLD' WHEN v_comp_scope = 'CONTINENTAL' THEN 'CONTINENTAL' ELSE 'CUP' END)
      ON CONFLICT DO NOTHING;

      UPDATE public.managers SET reputation = LEAST(100, reputation + v_rep_gain) WHERE save_id = p_save_id;
    END IF;

    INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
    VALUES (p_save_id, v_date, 'MATCH', 'CAMPEÃO: ' || v_winner_name || ' conquista ' || v_comp_name || '!', v_winner_name || ' fez história na temporada ' || v_season || ' e levou a premiação milionária!');

    RETURN jsonb_build_object('success', true, 'champion', v_winner_name);
  END IF;

  v_next_stage := CASE v_latest_stage
    WHEN 'ROUND_OF_16' THEN 'QUARTER_FINAL'
    WHEN 'QUARTER_FINAL' THEN 'SEMI_FINAL'
    WHEN 'SEMI_FINAL' THEN 'FINAL'
    ELSE NULL
  END;

  WHILE v_i < COALESCE(array_length(v_winners, 1), 0) LOOP
    INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year, stage, is_knockout)
    VALUES (p_save_id, p_competition_id, v_winners[v_i], v_winners[v_i + 1], v_date + 10, v_season, v_next_stage, true);
    v_i := v_i + 2;
  END LOOP;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'MATCH', v_comp_name || ': Próxima fase definida', 'Os confrontos da fase ' || v_next_stage || ' foram sorteados no calendário.');

  RETURN jsonb_build_object('success', true, 'next_stage', v_next_stage);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.advance_cup_stage(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.advance_cup_stage(uuid, uuid) TO authenticated;

-- 7. RPC: POLÍTICA DE INGRESSOS E CAMPANHA DE SÓCIO-TORCEDOR
CREATE OR REPLACE FUNCTION public.update_ticket_policy(
  p_save_id UUID,
  p_ticket_tier TEXT
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_ticket_tier NOT IN ('POPULAR', 'STANDARD', 'PREMIUM') THEN
    RETURN jsonb_build_object('error', 'Faixa de ingresso inválida.');
  END IF;

  SELECT m.club_id INTO v_club_id
  FROM public.saves s JOIN public.managers m ON m.save_id = s.id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid LIMIT 1;
  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  UPDATE public.save_clubs
  SET
    ticket_tier = p_ticket_tier,
    fan_confidence = CASE
      WHEN p_ticket_tier = 'POPULAR' THEN LEAST(100, fan_confidence + 6)
      WHEN p_ticket_tier = 'PREMIUM' THEN GREATEST(15, fan_confidence - 5)
      ELSE fan_confidence
    END
  WHERE save_id = p_save_id AND club_id = v_club_id;

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.update_ticket_policy(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_ticket_policy(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.launch_socio_campaign(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_season INTEGER;
  v_date DATE;
  v_balance BIGINT;
  v_last_season INTEGER;
  v_gain INTEGER;
  v_revenue BIGINT;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, s."current_date", m.club_id, sc.finance_balance, sc.last_socio_campaign_season
    INTO v_season, v_date, v_club_id, v_balance, v_last_season
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF v_last_season = v_season THEN
    RETURN jsonb_build_object('error', 'Campanha de Sócio-Torcedor já realizada nesta temporada.');
  END IF;
  IF v_balance < 300000 THEN
    RETURN jsonb_build_object('error', 'Você precisa de pelo menos € 300 mil em caixa para lançar a campanha.');
  END IF;

  v_gain := 4000 + floor(random() * 4500)::int;
  v_revenue := v_gain * 180; -- Anuidade média convertida

  UPDATE public.save_clubs
  SET
    socio_members = socio_members + v_gain,
    last_socio_campaign_season = v_season,
    finance_balance = finance_balance - 300000 + v_revenue,
    fan_confidence = LEAST(100, fan_confidence + 8)
  WHERE save_id = p_save_id AND club_id = v_club_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (p_save_id, v_club_id, v_date, 'TICKETS', v_revenue - 300000, 'Campanha Sócio-Torcedor (+' || v_gain || ' novos sócios)');

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'FINANCE', 'Sucesso no Programa Sócio-Torcedor!', 'A campanha atraiu ' || v_gain || ' novos sócios e reforçou o caixa do clube!');

  RETURN jsonb_build_object('success', true, 'new_members', v_gain, 'net_revenue', v_revenue - 300000);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.launch_socio_campaign(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.launch_socio_campaign(uuid) TO authenticated;

-- 8. RPC: DEPARTAMENTO MÉDICO INTERATIVO (TRATAMENTO INTENSIVO OU RETORNO FORÇADO)
CREATE OR REPLACE FUNCTION public.medical_treatment_action(
  p_save_id UUID,
  p_player_id UUID,
  p_mode TEXT
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_date DATE;
  v_balance BIGINT;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id, sc.finance_balance
    INTO v_date, v_club_id, v_balance
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  IF p_mode = 'INTENSIVE' THEN
    IF v_balance < 150000 THEN RETURN jsonb_build_object('error', 'Saldo insuficiente (€ 150 mil) para tratamento intensivo.'); END IF;
    UPDATE public.save_clubs SET finance_balance = finance_balance - 150000 WHERE save_id = p_save_id AND club_id = v_club_id;
    UPDATE public.save_players
    SET injured_until = NULL, injury_type = NULL, fitness = LEAST(100, fitness + 18)
    WHERE save_id = p_save_id AND club_id = v_club_id AND player_id = p_player_id;
    RETURN jsonb_build_object('success', true, 'message', 'Tratamento intensivo concluído! Atleta liberado pelo Departamento Médico.');
  ELSIF p_mode = 'RUSH_RETURN' THEN
    UPDATE public.save_players
    SET injured_until = NULL, injury_type = NULL, fitness = GREATEST(45, fitness - 15)
    WHERE save_id = p_save_id AND club_id = v_club_id AND player_id = p_player_id;
    RETURN jsonb_build_object('success', true, 'message', 'Atleta liberado com infiltração para jogo decisivo (condição física reduzida).');
  END IF;

  RETURN jsonb_build_object('error', 'Modo de tratamento inválido.');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.medical_treatment_action(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.medical_treatment_action(uuid, uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
