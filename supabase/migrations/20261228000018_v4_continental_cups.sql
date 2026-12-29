-- ============================================================================
-- ONZE MANAGER v4.0 — COMPETIÇÕES CONTINENTAIS REAIS (LIBERTADORES & CHAMPIONS)
-- Utiliza os 404 clubes reais (Brasil, Espanha, Inglaterra + 13 países)
-- ============================================================================

-- 1. Garante Competições Continentais na tabela competitions
INSERT INTO public.competitions (id, country_id, name, type, scope, tier, reputation) VALUES
  ('99999999-9999-4999-a999-000000000001', NULL, 'Copa Libertadores da América', 'CUP', 'CONTINENTAL', 1, 92),
  ('99999999-9999-4999-a999-000000000002', NULL, 'UEFA Champions League', 'CUP', 'CONTINENTAL', 1, 98)
ON CONFLICT (id) DO NOTHING;

-- 2. RPC: SORTEAR OITAVAS DE FINAL DA LIBERTADORES OU CHAMPIONS LEAGUE
CREATE OR REPLACE FUNCTION public.start_continental_cup(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_current_date DATE;
  v_club_id UUID;
  v_country_code TEXT;
  v_comp_id UUID;
  v_comp_name TEXT;
  v_existing INTEGER;
  v_club_ids UUID[];
  v_i INTEGER := 1;
  v_match_date DATE;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, s."current_date", m.club_id, co.code
    INTO v_season, v_current_date, v_club_id, v_country_code
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.clubs c ON c.id = m.club_id
  JOIN public.countries co ON co.id = c.country_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  IF v_country_code = 'BRA' THEN
    v_comp_id := '99999999-9999-4999-a999-000000000001'::uuid;
    v_comp_name := 'Copa Libertadores da América';
  ELSE
    v_comp_id := '99999999-9999-4999-a999-000000000002'::uuid;
    v_comp_name := 'UEFA Champions League';
  END IF;

  SELECT count(*) INTO v_existing
  FROM public.save_matches
  WHERE save_id = p_save_id AND competition_id = v_comp_id AND season_year = v_season;

  IF v_existing > 0 THEN
    RETURN jsonb_build_object('error', v_comp_name || ' já foi sorteada nesta temporada.');
  END IF;

  -- Seleciona o clube do usuário + 15 gigantes reais do continente (Sul-América ou Europa)
  IF v_country_code = 'BRA' THEN
    SELECT ARRAY_AGG(id) INTO v_club_ids
    FROM (
      SELECT id FROM (
        SELECT v_club_id AS id, 0 AS ord
        UNION ALL
        SELECT c.id, row_number() OVER (ORDER BY c.reputation DESC, random()) AS ord
        FROM public.clubs c
        JOIN public.countries co ON co.id = c.country_id
        WHERE c.id <> v_club_id
          AND co.code IN ('BRA', 'ARG', 'URU', 'COL', 'CHI')
        ORDER BY c.reputation DESC
        LIMIT 15
      ) sub
      ORDER BY random()
    ) shuffled;
  ELSE
    SELECT ARRAY_AGG(id) INTO v_club_ids
    FROM (
      SELECT id FROM (
        SELECT v_club_id AS id, 0 AS ord
        UNION ALL
        SELECT c.id, row_number() OVER (ORDER BY c.reputation DESC, random()) AS ord
        FROM public.clubs c
        JOIN public.countries co ON co.id = c.country_id
        WHERE c.id <> v_club_id
          AND co.code IN ('ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED')
        ORDER BY c.reputation DESC
        LIMIT 15
      ) sub
      ORDER BY random()
    ) shuffled;
  END IF;

  IF COALESCE(array_length(v_club_ids, 1), 0) < 16 THEN
    RETURN jsonb_build_object('error', 'Clubes insuficientes para sortear as oitavas continentais.');
  END IF;

  v_match_date := v_current_date + 10;

  WHILE v_i <= 15 LOOP
    INSERT INTO public.save_matches (
      save_id, competition_id, home_team_id, away_team_id, match_date, season_year, stage, is_knockout
    ) VALUES (
      p_save_id, v_comp_id, v_club_ids[v_i], v_club_ids[v_i + 1], v_match_date, v_season, 'ROUND_OF_16', true
    );
    v_i := v_i + 2;
  END LOOP;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (
    p_save_id,
    v_current_date,
    'MATCH',
    'Sorteio: ' || v_comp_name,
    'As oitavas de final da ' || v_comp_name || ' (' || v_season || ') foram definidas com 16 gigantes do continente!'
  );

  RETURN jsonb_build_object('success', true, 'competition', v_comp_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.start_continental_cup(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_continental_cup(uuid) TO authenticated;
