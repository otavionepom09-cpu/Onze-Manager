-- ============================================================================
-- ONZE MANAGER v6.0 — REALISMO TOTAL
-- 1) Folha Salarial Mensal, Atraso de Salários e Rescisão na Justiça
-- 2) Campeonato Estadual (Brasil — 1º Trimestre)
-- 3) Prêmios Individuais da Temporada (Bola de Ouro & Melhores do Ano)
-- 4) Multa Rescisória (Cláusula de Liberação)
-- ============================================================================

-- 1. COLUNAS DE SALÁRIO ATRASADO E MULTA RESCISÓRIA
ALTER TABLE public.save_clubs
  ADD COLUMN IF NOT EXISTS unpaid_wage_months INTEGER NOT NULL DEFAULT 0 CHECK (unpaid_wage_months >= 0),
  ADD COLUMN IF NOT EXISTS last_wage_month TEXT;

ALTER TABLE public.save_players
  ADD COLUMN IF NOT EXISTS release_clause_eur BIGINT;

-- 2. COMPETIÇÃO ESTADUAL (BRASIL)
INSERT INTO public.competitions (id, country_id, name, type, scope, tier, reputation) VALUES
  ('99999999-9999-4999-a999-000000000003', '11111111-1111-1111-1111-111111111111', 'Campeonato Estadual', 'CUP', 'STATE', 1, 78)
ON CONFLICT (id) DO NOTHING;

-- 3. TABELA DE PRÊMIOS INDIVIDUAIS DA TEMPORADA (BOLA DE OURO ETC.)
CREATE TABLE IF NOT EXISTS public.save_season_awards (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  season_year INTEGER NOT NULL,
  award_type TEXT NOT NULL CHECK (award_type IN ('BALLON_DOR', 'TOP_SCORER', 'GOLDEN_GLOVE', 'YOUNG_PLAYER', 'BEST_MANAGER')),
  winner_name TEXT NOT NULL,
  club_name TEXT NOT NULL,
  stat_label TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (save_id, season_year, award_type)
);

ALTER TABLE public.save_season_awards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Manage save_season_awards" ON public.save_season_awards;
CREATE POLICY "Manage save_season_awards"
  ON public.save_season_awards FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

-- 4. RPC: PROCESSAR FOLHA SALARIAL MENSAL (CHAMADO AUTOMATICAMENTE NO AVANÇO DO CALENDÁRIO)
CREATE OR REPLACE FUNCTION public.process_monthly_wages_for_save(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_date DATE;
  v_month_key TEXT;
  v_club_id UUID;
  v_balance BIGINT;
  v_last_month TEXT;
  v_unpaid INTEGER;
  v_wage_bill BIGINT;
  v_leaving RECORD;
  v_dest_club_id UUID;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", to_char(s."current_date", 'YYYY-MM'), m.club_id, sc.finance_balance, sc.last_wage_month, sc.unpaid_wage_months
    INTO v_date, v_month_key, v_club_id, v_balance, v_last_month, v_unpaid
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RETURN jsonb_build_object('ok', false); END IF;
  IF v_last_month = v_month_key THEN
    RETURN jsonb_build_object('ok', true, 'already_processed', true);
  END IF;

  SELECT COALESCE(SUM(COALESCE(sp.wage, p.wage, 5000)), 0)::bigint INTO v_wage_bill
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  WHERE sp.save_id = p_save_id AND sp.club_id = v_club_id;

  IF v_balance >= v_wage_bill THEN
    UPDATE public.save_clubs
    SET finance_balance = finance_balance - v_wage_bill, last_wage_month = v_month_key, unpaid_wage_months = 0
    WHERE save_id = p_save_id AND club_id = v_club_id;

    INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
    VALUES (p_save_id, v_club_id, v_date, 'WAGES', -v_wage_bill, 'Folha salarial mensal (' || v_month_key || ')');

    RETURN jsonb_build_object('ok', true, 'paid', true, 'wage_bill', v_wage_bill);
  END IF;

  -- Caixa insuficiente: SALÁRIO ATRASADO!
  v_unpaid := v_unpaid + 1;
  UPDATE public.save_clubs
  SET last_wage_month = v_month_key, unpaid_wage_months = v_unpaid, board_confidence = GREATEST(5, board_confidence - 8)
  WHERE save_id = p_save_id AND club_id = v_club_id;

  UPDATE public.save_players
  SET morale = GREATEST(15, morale - 15)
  WHERE save_id = p_save_id AND club_id = v_club_id;

  IF v_unpaid = 1 THEN
    INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
    VALUES (p_save_id, v_date, 'FINANCE', 'ALERTA: 1 mês de salário atrasado!', 'O clube não teve caixa para quitar a folha salarial de ' || v_month_key || '. A moral do elenco caiu drasticamente (-15).');
  ELSIF v_unpaid = 2 THEN
    INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
    VALUES (p_save_id, v_date, 'FINANCE', 'CRISE NO VESTIÁRIO: 2 meses de salários atrasados!', 'Jogadores ameaçam acionar a Justiça Desportiva se o pagamento não for regularizado no próximo mês!');
  ELSE
    -- 3+ meses: um jogador consegue rescisão indireta gratuita na Justiça!
    SELECT sp.player_id, trim(p.first_name || ' ' || p.last_name) AS pname
      INTO v_leaving
    FROM public.save_players sp
    JOIN public.players p ON p.id = sp.player_id
    WHERE sp.save_id = p_save_id AND sp.club_id = v_club_id
    ORDER BY p.value DESC
    LIMIT 1;

    SELECT club_id INTO v_dest_club_id
    FROM public.save_clubs
    WHERE save_id = p_save_id AND club_id <> v_club_id
    ORDER BY finance_balance DESC
    LIMIT 1;

    IF v_leaving.player_id IS NOT NULL AND v_dest_club_id IS NOT NULL THEN
      UPDATE public.save_players
      SET club_id = v_dest_club_id, squad_status = 'RESERVE', morale = 85
      WHERE save_id = p_save_id AND player_id = v_leaving.player_id;

      INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
      VALUES (p_save_id, v_date, 'FINANCE', 'RESCISÃO NA JUSTIÇA: ' || v_leaving.pname || ' deixa o clube de graça!', 'Após ' || v_unpaid || ' meses de salários atrasados, ' || v_leaving.pname || ' conseguiu rescisão indireta na Justiça Desportiva sem custo de transferência!');
    END IF;
  END IF;

  RETURN jsonb_build_object('ok', true, 'paid', false, 'unpaid_months', v_unpaid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.process_monthly_wages_for_save(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_monthly_wages_for_save(uuid) TO authenticated;

-- 5. RPC: QUITAR SALÁRIOS ATRASADOS MANUALMENTE
CREATE OR REPLACE FUNCTION public.pay_overdue_wages(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_date DATE;
  v_club_id UUID;
  v_balance BIGINT;
  v_unpaid INTEGER;
  v_wage_bill BIGINT;
  v_total_due BIGINT;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id, sc.finance_balance, sc.unpaid_wage_months
    INTO v_date, v_club_id, v_balance, v_unpaid
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL OR v_unpaid <= 0 THEN
    RETURN jsonb_build_object('error', 'Não há salários atrasados para quitar.');
  END IF;

  SELECT COALESCE(SUM(COALESCE(sp.wage, p.wage, 5000)), 0)::bigint INTO v_wage_bill
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  WHERE sp.save_id = p_save_id AND sp.club_id = v_club_id;

  v_total_due := v_wage_bill * v_unpaid;
  IF v_balance < v_total_due THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente para quitar todos os meses atrasados. Considere um empréstimo no Onze Capital Bank.');
  END IF;

  UPDATE public.save_clubs
  SET finance_balance = finance_balance - v_total_due, unpaid_wage_months = 0
  WHERE save_id = p_save_id AND club_id = v_club_id;

  UPDATE public.save_players
  SET morale = LEAST(100, morale + 20)
  WHERE save_id = p_save_id AND club_id = v_club_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (p_save_id, v_club_id, v_date, 'WAGES', -v_total_due, 'Quitação de ' || v_unpaid || ' mês(es) de salários atrasados');

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'FINANCE', 'Salários colocados em dia!', 'A diretoria quitou os salários atrasados e a moral do elenco voltou a subir.');

  RETURN jsonb_build_object('success', true, 'paid', v_total_due);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.pay_overdue_wages(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pay_overdue_wages(uuid) TO authenticated;

-- 6. RPC: SORTEAR CAMPEONATO ESTADUAL (BRASIL — OITAVAS DE FINAL)
CREATE OR REPLACE FUNCTION public.start_state_championship(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_date DATE;
  v_club_id UUID;
  v_country_code TEXT;
  v_comp_id UUID := '99999999-9999-4999-a999-000000000003'::uuid;
  v_existing INTEGER;
  v_club_ids UUID[];
  v_i INTEGER := 1;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, s."current_date", m.club_id, co.code
    INTO v_season, v_date, v_club_id, v_country_code
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.clubs c ON c.id = m.club_id
  JOIN public.countries co ON co.id = c.country_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_country_code <> 'BRA' THEN
    RETURN jsonb_build_object('error', 'Campeonatos Estaduais são exclusivos para clubes brasileiros.');
  END IF;

  SELECT count(*) INTO v_existing
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = v_comp_id AND season_year = v_season;

  IF v_existing > 0 THEN
    RETURN jsonb_build_object('error', 'O Campeonato Estadual desta temporada já foi sorteado.');
  END IF;

  SELECT ARRAY_AGG(id) INTO v_club_ids
  FROM (
    SELECT id FROM (
      SELECT v_club_id AS id
      UNION ALL
      SELECT c.id FROM public.clubs c
      JOIN public.countries co ON co.id = c.country_id
      WHERE co.code = 'BRA' AND c.id <> v_club_id
      ORDER BY random()
      LIMIT 15
    ) sub
    ORDER BY random()
  ) shuffled;

  WHILE v_i <= 15 LOOP
    INSERT INTO public.save_matches (
      save_id, competition_id, home_team_id, away_team_id, match_date, season_year, stage, is_knockout
    ) VALUES (
      p_save_id, v_comp_id, v_club_ids[v_i], v_club_ids[v_i + 1], v_date + 7, v_season, 'ROUND_OF_16', true
    );
    v_i := v_i + 2;
  END LOOP;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'MATCH', 'Campeonato Estadual ' || v_season || ' sorteado!', 'As oitavas de final do Estadual estão definidas no calendário.');

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.start_state_championship(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_state_championship(uuid) TO authenticated;

-- 7. RPC: GERAR CERIMÔNIA DE PRÊMIOS DA TEMPORADA (BOLA DE OURO & MELHORES DO ANO)
CREATE OR REPLACE FUNCTION public.generate_season_awards(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_date DATE;
  v_best RECORD;
  v_gk RECORD;
  v_young RECORD;
  v_mgr RECORD;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT current_season, "current_date" INTO v_season, v_date
  FROM public.saves WHERE id = p_save_id AND user_id = v_auth_uid;
  IF v_season IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  -- Bola de Ouro (maior OVR ativo no universo)
  SELECT trim(p.first_name || ' ' || p.last_name) AS pname, c.name AS cname, sp.current_overall AS ovr
    INTO v_best
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  JOIN public.clubs c ON c.id = sp.club_id
  WHERE sp.save_id = p_save_id
  ORDER BY sp.current_overall DESC, p.potential DESC
  LIMIT 1;

  -- Luva de Ouro (melhor goleiro)
  SELECT trim(p.first_name || ' ' || p.last_name) AS pname, c.name AS cname, sp.current_overall AS ovr
    INTO v_gk
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  JOIN public.clubs c ON c.id = sp.club_id
  WHERE sp.save_id = p_save_id AND p.position = 'GK'
  ORDER BY sp.current_overall DESC
  LIMIT 1;

  -- Revelação Sub-21
  SELECT trim(p.first_name || ' ' || p.last_name) AS pname, c.name AS cname, sp.current_overall AS ovr, p.age
    INTO v_young
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  JOIN public.clubs c ON c.id = sp.club_id
  WHERE sp.save_id = p_save_id AND p.age <= 21
  ORDER BY sp.current_overall DESC, p.potential DESC
  LIMIT 1;

  -- Técnico do Ano (treinador do save)
  SELECT m.name AS mname, c.name AS cname, m.reputation AS rep
    INTO v_mgr
  FROM public.managers m
  JOIN public.clubs c ON c.id = m.club_id
  WHERE m.save_id = p_save_id
  LIMIT 1;

  IF v_best.pname IS NOT NULL THEN
    INSERT INTO public.save_season_awards (save_id, season_year, award_type, winner_name, club_name, stat_label)
    VALUES (p_save_id, v_season, 'BALLON_DOR', v_best.pname, v_best.cname, 'OVR ' || v_best.ovr)
    ON CONFLICT (save_id, season_year, award_type) DO UPDATE SET winner_name = EXCLUDED.winner_name, club_name = EXCLUDED.club_name, stat_label = EXCLUDED.stat_label;
  END IF;

  IF v_gk.pname IS NOT NULL THEN
    INSERT INTO public.save_season_awards (save_id, season_year, award_type, winner_name, club_name, stat_label)
    VALUES (p_save_id, v_season, 'GOLDEN_GLOVE', v_gk.pname, v_gk.cname, 'OVR ' || v_gk.ovr)
    ON CONFLICT (save_id, season_year, award_type) DO UPDATE SET winner_name = EXCLUDED.winner_name, club_name = EXCLUDED.club_name, stat_label = EXCLUDED.stat_label;
  END IF;

  IF v_young.pname IS NOT NULL THEN
    INSERT INTO public.save_season_awards (save_id, season_year, award_type, winner_name, club_name, stat_label)
    VALUES (p_save_id, v_season, 'YOUNG_PLAYER', v_young.pname, v_young.cname, v_young.age || ' anos • OVR ' || v_young.ovr)
    ON CONFLICT (save_id, season_year, award_type) DO UPDATE SET winner_name = EXCLUDED.winner_name, club_name = EXCLUDED.club_name, stat_label = EXCLUDED.stat_label;
  END IF;

  IF v_mgr.mname IS NOT NULL THEN
    INSERT INTO public.save_season_awards (save_id, season_year, award_type, winner_name, club_name, stat_label)
    VALUES (p_save_id, v_season, 'BEST_MANAGER', v_mgr.mname, v_mgr.cname, 'Reputação ' || v_mgr.rep)
    ON CONFLICT (save_id, season_year, award_type) DO UPDATE SET winner_name = EXCLUDED.winner_name, club_name = EXCLUDED.club_name, stat_label = EXCLUDED.stat_label;
  END IF;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'CAREER', 'Cerimônia Bola de Ouro ' || v_season || ' realizada!', COALESCE(v_best.pname, 'Craque') || ' (' || COALESCE(v_best.cname, '') || ') conquistou a Bola de Ouro da temporada!');

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.generate_season_awards(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_season_awards(uuid) TO authenticated;

-- 8. RPC: PAGAR MULTA RESCISÓRIA (CLÁUSULA DE LIBERAÇÃO DIRETA)
CREATE OR REPLACE FUNCTION public.trigger_release_clause(
  p_save_id UUID,
  p_player_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_date DATE;
  v_user_club_id UUID;
  v_balance BIGINT;
  v_ban INTEGER;
  v_seller_club_id UUID;
  v_player_name TEXT;
  v_clause BIGINT;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s."current_date", m.club_id, sc.finance_balance, COALESCE(sc.transfer_ban_level, 0)
    INTO v_date, v_user_club_id, v_balance, v_ban
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.save_clubs sc ON sc.save_id = s.id AND sc.club_id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_user_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  IF v_ban >= 1 THEN
    RETURN jsonb_build_object('error', 'TRANSFER BAN ATIVO: proibido pagar multa rescisória até quitar dívidas bancárias.');
  END IF;

  SELECT sp.club_id, trim(p.first_name || ' ' || p.last_name), COALESCE(sp.release_clause_eur, round(p.value * 1.45)::bigint)
    INTO v_seller_club_id, v_player_name, v_clause
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  WHERE sp.save_id = p_save_id AND sp.player_id = p_player_id
  LIMIT 1;

  IF v_seller_club_id IS NULL OR v_seller_club_id = v_user_club_id THEN
    RETURN jsonb_build_object('error', 'Atleta indisponível.');
  END IF;

  IF v_balance < v_clause THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente para pagar a multa rescisória integral.');
  END IF;

  UPDATE public.save_clubs SET finance_balance = finance_balance - v_clause
  WHERE save_id = p_save_id AND club_id = v_user_club_id;

  UPDATE public.save_clubs SET finance_balance = finance_balance + v_clause
  WHERE save_id = p_save_id AND club_id = v_seller_club_id;

  UPDATE public.save_players
  SET club_id = v_user_club_id, squad_status = 'RESERVE', morale = 95, release_clause_eur = round(v_clause * 1.6)::bigint
  WHERE save_id = p_save_id AND player_id = p_player_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES (p_save_id, v_user_club_id, v_date, 'TRANSFER', -v_clause, 'Multa rescisória paga: ' || v_player_name);

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (p_save_id, v_date, 'TRANSFER', 'MULTA PAGA: ' || v_player_name || ' é reforço imediato!', 'O clube depositou integralmente a cláusula de rescisão e contratou ' || v_player_name || ' sem negociação!');

  RETURN jsonb_build_object('success', true, 'playerName', v_player_name, 'clause', v_clause);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.trigger_release_clause(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trigger_release_clause(uuid, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
