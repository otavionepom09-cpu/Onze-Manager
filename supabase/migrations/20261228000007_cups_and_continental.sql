-- ============================================================================
-- ONZE MANAGER — COPAS NACIONAIS & CONTINENTAIS (CHAVES ELIMINATÓRIAS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.generate_cup_round(
  p_save_id UUID,
  p_comp_slug TEXT,
  p_season_year INTEGER,
  p_match_date DATE,
  p_country_code TEXT DEFAULT NULL,
  p_confed_code TEXT DEFAULT NULL,
  p_max_teams INTEGER DEFAULT 16
) RETURNS INTEGER AS $$
DECLARE
  v_comp_id UUID;
  v_club_ids UUID[];
  v_count INTEGER;
  v_i INTEGER := 1;
  v_created INTEGER := 0;
BEGIN
  SELECT id INTO v_comp_id FROM public.competitions WHERE slug = p_comp_slug LIMIT 1;
  IF v_comp_id IS NULL THEN
    RETURN 0;
  END IF;

  IF p_country_code IS NOT NULL THEN
    SELECT ARRAY_AGG(id) INTO v_club_ids
    FROM (
      SELECT c.id
      FROM public.clubs c
      JOIN public.countries co ON co.id = c.country_id
      WHERE co.code = p_country_code
      ORDER BY c.reputation DESC, random()
      LIMIT p_max_teams
    ) sub;
  ELSIF p_confed_code IS NOT NULL THEN
    SELECT ARRAY_AGG(id) INTO v_club_ids
    FROM (
      SELECT c.id
      FROM public.clubs c
      JOIN public.countries co ON co.id = c.country_id
      JOIN public.confederations cf ON cf.id = co.confederation_id
      WHERE cf.code = p_confed_code
      ORDER BY c.reputation DESC, random()
      LIMIT p_max_teams
    ) sub;
  END IF;

  v_count := COALESCE(array_length(v_club_ids, 1), 0);
  IF v_count < 2 THEN
    RETURN 0;
  END IF;

  WHILE v_i + 1 <= v_count LOOP
    INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
    VALUES (p_save_id, v_comp_id, v_club_ids[v_i], v_club_ids[v_i + 1], p_match_date, p_season_year);
    v_created := v_created + 1;
    v_i := v_i + 2;
  END LOOP;

  RETURN v_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.generate_cup_round(uuid, text, integer, date, text, text, integer) FROM PUBLIC, anon;
