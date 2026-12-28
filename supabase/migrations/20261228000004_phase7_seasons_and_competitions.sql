-- ============================================================================
-- ONZE MANAGER — FASE 7: COMPETIÇÕES, PROMOÇÕES/REBAIXAMENTOS E TEMPORADAS INFINITAS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.advance_season(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_next_season INTEGER;
  v_country_id UUID;
  v_calendar_type TEXT;
  v_next_start_date DATE;
  v_first_match_date DATE;
  v_comp RECORD;
  v_upper_comp_id UUID;
  v_lower_comp_id UUID;
  v_promo_spots INTEGER;
  v_releg_spots INTEGER;
  v_promoted_ids UUID[];
  v_relegated_ids UUID[];
  v_club_ids UUID[];
  v_n INTEGER;
  v_rounds INTEGER;
  v_half INTEGER;
  v_r INTEGER;
  v_i INTEGER;
  v_home UUID;
  v_away UUID;
  v_rotated UUID[];
  v_match_date DATE;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT s.current_season, c.country_id, co.calendar_type
    INTO v_season, v_country_id, v_calendar_type
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.clubs c ON c.id = m.club_id
  JOIN public.countries co ON co.id = c.country_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_season IS NULL THEN
    RAISE EXCEPTION 'Save not found or forbidden';
  END IF;

  v_next_season := v_season + 1;

  -- Evita duplicidade caso a nova temporada já tenha sido gerada
  IF EXISTS (
    SELECT 1 FROM public.save_competition_teams
    WHERE save_id = p_save_id AND season_year = v_next_season
  ) THEN
    RETURN jsonb_build_object('success', true, 'season', v_next_season, 'already_exists', true);
  END IF;

  -- 1. Copia participantes da temporada atual para a próxima antes de aplicar trocas
  INSERT INTO public.save_competition_teams (save_id, competition_id, club_id, season_year)
  SELECT save_id, competition_id, club_id, v_next_season
  FROM public.save_competition_teams
  WHERE save_id = p_save_id AND season_year = v_season;

  -- 2. Processa promoções e rebaixamentos entre divisões consecutivas de cada país
  FOR v_comp IN
    SELECT comp.id, comp.country_id, comp.tier,
           COALESCE(r.promotion_spots, 0) AS promo_spots,
           COALESCE(r.relegation_spots, 0) AS releg_spots
    FROM public.competitions comp
    LEFT JOIN public.competition_rule_versions r
      ON r.competition_id = comp.id AND r.season_year = 2024
    WHERE comp.type = 'LEAGUE' AND comp.scope = 'NATIONAL' AND comp.tier IS NOT NULL
    ORDER BY comp.country_id, comp.tier ASC
  LOOP
    -- Rebaixados desta divisão vão para tier + 1
    IF v_comp.releg_spots > 0 THEN
      SELECT id INTO v_lower_comp_id
      FROM public.competitions
      WHERE country_id = v_comp.country_id AND type = 'LEAGUE' AND scope = 'NATIONAL' AND tier = v_comp.tier + 1
      LIMIT 1;

      IF v_lower_comp_id IS NOT NULL THEN
        SELECT ARRAY_AGG(club_id) INTO v_relegated_ids
        FROM (
          SELECT club_id
          FROM public.save_competition_teams
          WHERE save_id = p_save_id AND competition_id = v_comp.id AND season_year = v_season
          ORDER BY points ASC, won ASC, (goals_for - goals_against) ASC, goals_for ASC
          LIMIT v_comp.releg_spots
        ) sub;

        IF v_relegated_ids IS NOT NULL THEN
          UPDATE public.save_competition_teams
          SET competition_id = v_lower_comp_id
          WHERE save_id = p_save_id AND season_year = v_next_season AND club_id = ANY(v_relegated_ids);
        END IF;
      END IF;
    END IF;

    -- Promovidos desta divisão sobem para tier - 1
    IF v_comp.promo_spots > 0 AND v_comp.tier > 1 THEN
      SELECT id INTO v_upper_comp_id
      FROM public.competitions
      WHERE country_id = v_comp.country_id AND type = 'LEAGUE' AND scope = 'NATIONAL' AND tier = v_comp.tier - 1
      LIMIT 1;

      IF v_upper_comp_id IS NOT NULL THEN
        SELECT ARRAY_AGG(club_id) INTO v_promoted_ids
        FROM (
          SELECT club_id
          FROM public.save_competition_teams
          WHERE save_id = p_save_id AND competition_id = v_comp.id AND season_year = v_season
          ORDER BY points DESC, won DESC, (goals_for - goals_against) DESC, goals_for DESC
          LIMIT v_comp.promo_spots
        ) sub;

        IF v_promoted_ids IS NOT NULL THEN
          UPDATE public.save_competition_teams
          SET competition_id = v_upper_comp_id
          WHERE save_id = p_save_id AND season_year = v_next_season AND club_id = ANY(v_promoted_ids);
        END IF;
      END IF;
    END IF;
  END LOOP;

  -- 3. Gera calendário da nova temporada (Berger) para todas as ligas
  FOR v_comp IN
    SELECT DISTINCT sct.competition_id, co.calendar_type
    FROM public.save_competition_teams sct
    JOIN public.competitions comp ON comp.id = sct.competition_id
    JOIN public.countries co ON co.id = comp.country_id
    WHERE sct.save_id = p_save_id AND sct.season_year = v_next_season
  LOOP
    SELECT ARRAY_AGG(club_id ORDER BY club_id) INTO v_club_ids
    FROM public.save_competition_teams
    WHERE save_id = p_save_id AND competition_id = v_comp.competition_id AND season_year = v_next_season;

    v_n := COALESCE(array_length(v_club_ids, 1), 0);
    IF v_n >= 2 THEN
      IF (v_n % 2) = 1 THEN
        v_club_ids := array_append(v_club_ids, NULL::UUID);
        v_n := v_n + 1;
      END IF;

      IF v_comp.calendar_type = 'EUROPEAN_SPLIT' THEN
        v_first_match_date := make_date(v_next_season, 8, 15);
      ELSE
        v_first_match_date := make_date(v_next_season, 4, 12);
      END IF;

      v_rounds := v_n - 1;
      v_half := v_n / 2;

      FOR v_r IN 0..(v_rounds - 1) LOOP
        v_match_date := v_first_match_date + (v_r * 7);
        FOR v_i IN 1..v_half LOOP
          v_home := v_club_ids[v_i];
          v_away := v_club_ids[v_n - v_i + 1];
          IF v_home IS NOT NULL AND v_away IS NOT NULL THEN
            INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
            VALUES (p_save_id, v_comp.competition_id, v_home, v_away, v_match_date, v_next_season);
            INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
            VALUES (p_save_id, v_comp.competition_id, v_away, v_home, v_match_date + (v_rounds * 7), v_next_season);
          END IF;
        END LOOP;

        v_rotated := ARRAY[v_club_ids[1], v_club_ids[v_n]];
        FOR v_i IN 2..(v_n - 1) LOOP
          v_rotated := array_append(v_rotated, v_club_ids[v_i]);
        END LOOP;
        v_club_ids := v_rotated;
      END LOOP;
    END IF;
  END LOOP;

  -- 4. Atualiza data e temporada do save
  IF v_calendar_type = 'EUROPEAN_SPLIT' THEN
    v_next_start_date := make_date(v_next_season, 8, 1);
  ELSE
    v_next_start_date := make_date(v_next_season, 1, 1);
  END IF;

  UPDATE public.saves
  SET current_season = v_next_season,
      "current_date" = v_next_start_date,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_save_id;

  INSERT INTO public.save_snapshots (save_id, label, game_date, season_year)
  VALUES (p_save_id, 'Início da Temporada ' || v_next_season, v_next_start_date, v_next_season);

  RETURN jsonb_build_object('success', true, 'season', v_next_season, 'start_date', v_next_start_date);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.advance_season(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.advance_season(uuid) TO authenticated;
