-- ============================================================================
-- ONZE MANAGER — JOGADORES REAIS (FASE 2): MODELO DEFINITIVO (42 ATRIBUTOS)
-- Seguro, idempotente e 100% compatível com carreiras já iniciadas.
-- ============================================================================

-- 1. EVOLUÇÃO DE PUBLIC.PLAYERS (Rastreabilidade, Empréstimos e Isolamento Seguro)
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS external_id TEXT,
  ADD COLUMN IF NOT EXISTS source_name TEXT,
  ADD COLUMN IF NOT EXISTS source_url TEXT,
  ADD COLUMN IF NOT EXISTS verified_at DATE,
  ADD COLUMN IF NOT EXISTS reference_date DATE,
  ADD COLUMN IF NOT EXISTS loan_from_club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS is_youth_generated BOOLEAN NOT NULL DEFAULT FALSE;

-- Preenche full_name nos registros existentes
UPDATE public.players
SET full_name = trim(first_name || ' ' || last_name)
WHERE full_name IS NULL;

-- Permite preferred_foot NULL quando não verificável (nunca inventar)
ALTER TABLE public.players ALTER COLUMN preferred_foot DROP NOT NULL;
ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_preferred_foot_check;
ALTER TABLE public.players
  ADD CONSTRAINT players_preferred_foot_check
  CHECK (preferred_foot IS NULL OR preferred_foot IN ('LEFT', 'RIGHT', 'BOTH'));

-- Permite atletas profissionais veteranos reais em atividade (ex: goleiros 45+ anos)
ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_age_check;
ALTER TABLE public.players
  ADD CONSTRAINT players_age_check
  CHECK (age BETWEEN 15 AND 55);

-- Índice único por external_id para evitar duplicatas de jogadores reais
CREATE UNIQUE INDEX IF NOT EXISTS idx_players_external_id_unique
  ON public.players (external_id)
  WHERE external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_players_active_catalog
  ON public.players (is_active, is_youth_generated, club_id);

-- 2. EVOLUÇÃO DE PUBLIC.PLAYER_ATTRIBUTES (28 -> 42 ATRIBUTOS, ESCALA 1-20)
ALTER TABLE public.player_attributes
  -- Técnicos adicionais (completando 14)
  ADD COLUMN IF NOT EXISTS short_passing INTEGER CHECK (short_passing BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS long_passing INTEGER CHECK (long_passing BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS ball_control INTEGER CHECK (ball_control BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS corners INTEGER CHECK (corners BETWEEN 1 AND 20),
  -- Mentais adicionais (completando 12)
  ADD COLUMN IF NOT EXISTS creativity INTEGER CHECK (creativity BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS aggression INTEGER CHECK (aggression BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS consistency INTEGER CHECK (consistency BETWEEN 1 AND 20),
  -- Físicos adicionais (completando 8)
  ADD COLUMN IF NOT EXISTS natural_fitness INTEGER CHECK (natural_fitness BETWEEN 1 AND 20),
  -- Específicos para Goleiros (8)
  ADD COLUMN IF NOT EXISTS gk_reflexes INTEGER CHECK (gk_reflexes BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS gk_positioning INTEGER CHECK (gk_positioning BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS gk_rushing_out INTEGER CHECK (gk_rushing_out BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS gk_one_on_ones INTEGER CHECK (gk_one_on_ones BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS gk_penalties INTEGER CHECK (gk_penalties BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS gk_aerial_reach INTEGER CHECK (gk_aerial_reach BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS gk_distribution INTEGER CHECK (gk_distribution BETWEEN 1 AND 20),
  ADD COLUMN IF NOT EXISTS gk_handling INTEGER CHECK (gk_handling BETWEEN 1 AND 20);

-- Backfill coerente para os registros existentes (sem dados nulos)
UPDATE public.player_attributes
SET
  short_passing = COALESCE(short_passing, passing),
  long_passing = COALESCE(long_passing, GREATEST(1, LEAST(20, passing - 1))),
  ball_control = COALESCE(ball_control, GREATEST(1, LEAST(20, round((first_touch + technique) / 2.0)::int))),
  corners = COALESCE(corners, crossing),
  creativity = COALESCE(creativity, vision),
  aggression = COALESCE(aggression, GREATEST(1, LEAST(20, round((tackling + determination) / 2.0)::int))),
  consistency = COALESCE(consistency, concentration),
  natural_fitness = COALESCE(natural_fitness, stamina),
  gk_reflexes = COALESCE(gk_reflexes, goalkeeping),
  gk_positioning = COALESCE(gk_positioning, CASE WHEN goalkeeping >= 8 THEN GREATEST(1, LEAST(20, round((goalkeeping + positioning) / 2.0)::int)) ELSE goalkeeping END),
  gk_rushing_out = COALESCE(gk_rushing_out, GREATEST(1, LEAST(20, goalkeeping - 1))),
  gk_one_on_ones = COALESCE(gk_one_on_ones, goalkeeping),
  gk_penalties = COALESCE(gk_penalties, GREATEST(1, LEAST(20, goalkeeping - 1))),
  gk_aerial_reach = COALESCE(gk_aerial_reach, CASE WHEN goalkeeping >= 8 THEN GREATEST(1, LEAST(20, round((goalkeeping + jumping) / 2.0)::int)) ELSE goalkeeping END),
  gk_distribution = COALESCE(gk_distribution, CASE WHEN goalkeeping >= 8 THEN GREATEST(1, LEAST(20, round((goalkeeping + passing) / 2.0)::int)) ELSE goalkeeping END),
  gk_handling = COALESCE(gk_handling, goalkeeping)
WHERE short_passing IS NULL OR gk_reflexes IS NULL;

-- 3. ATUALIZA CREATE_NEW_SAVE PARA COPIAR APENAS JOGADORES ATIVOS DO CATÁLOGO
-- (Preserva carreiras antigas e impede vazamento de Newgens de outras carreiras)
CREATE OR REPLACE FUNCTION public.create_new_save(
  p_user_id UUID,
  p_manager_name TEXT,
  p_club_id UUID,
  p_nationality_country_id UUID DEFAULT NULL,
  p_age INTEGER DEFAULT 35,
  p_experience_level TEXT DEFAULT 'SEMI_PRO',
  p_avatar_key TEXT DEFAULT 'tactical-1',
  p_difficulty TEXT DEFAULT 'NORMAL',
  p_market_mode TEXT DEFAULT 'REALISTIC'
) RETURNS UUID AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_save_id UUID;
  v_comp_id UUID;
  v_club_name TEXT;
  v_country_id UUID;
  v_calendar_type TEXT;
  v_current_date DATE;
  v_first_match_date DATE;
  v_initial_rep INTEGER;
  v_difficulty TEXT;
  v_market_mode TEXT;
  v_exp TEXT;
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
  IF v_auth_uid IS NULL OR v_auth_uid <> p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: invalid user session';
  END IF;

  SELECT c.name, c.country_id, c.default_competition_id, co.calendar_type
    INTO v_club_name, v_country_id, v_comp_id, v_calendar_type
  FROM public.clubs c
  JOIN public.countries co ON co.id = c.country_id
  WHERE c.id = p_club_id;

  IF v_club_name IS NULL THEN
    RAISE EXCEPTION 'Club not found';
  END IF;

  v_exp := CASE WHEN p_experience_level IN ('AMATEUR','SEMI_PRO','PROFESSIONAL','INTERNATIONAL') THEN p_experience_level ELSE 'SEMI_PRO' END;
  v_initial_rep := CASE v_exp
    WHEN 'AMATEUR' THEN 15
    WHEN 'SEMI_PRO' THEN 30
    WHEN 'PROFESSIONAL' THEN 50
    WHEN 'INTERNATIONAL' THEN 70
    ELSE 30
  END;
  v_difficulty := CASE WHEN p_difficulty IN ('EASY','NORMAL','HARD','LEGEND') THEN p_difficulty ELSE 'NORMAL' END;
  v_market_mode := CASE WHEN p_market_mode IN ('REALISTIC','ACCESSIBLE') THEN p_market_mode ELSE 'REALISTIC' END;

  IF v_calendar_type = 'EUROPEAN_SPLIT' THEN
    v_current_date := DATE '2026-08-01';
  ELSE
    v_current_date := DATE '2026-01-01';
  END IF;

  INSERT INTO public.profiles (id) VALUES (v_auth_uid) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.saves (user_id, name, "current_date", current_season, difficulty, market_mode, data_pack_version)
  VALUES (v_auth_uid, 'Carreira: ' || v_club_name, v_current_date, 2026, v_difficulty, v_market_mode, '2.0.0-real')
  RETURNING id INTO v_save_id;

  INSERT INTO public.managers (
    save_id, club_id, name, reputation, nationality_country_id, age, experience_level, avatar_key
  )
  VALUES (
    v_save_id, p_club_id, trim(p_manager_name), v_initial_rep,
    COALESCE(p_nationality_country_id, v_country_id),
    GREATEST(20, LEAST(80, COALESCE(p_age, 35))),
    v_exp,
    COALESCE(NULLIF(trim(p_avatar_key), ''), 'tactical-1')
  );

  INSERT INTO public.save_clubs (save_id, club_id, finance_balance, stadium_capacity)
  SELECT v_save_id, id, finance_balance, stadium_capacity FROM public.clubs;

  -- Copia APENAS jogadores ativos do catálogo global (nunca Newgens de outras carreiras)
  INSERT INTO public.save_players (save_id, player_id, club_id, morale, fitness, squad_status, current_overall)
  SELECT v_save_id, id, club_id, 100, 100, 'RESERVE', overall
  FROM public.players
  WHERE is_active = TRUE AND is_youth_generated = FALSE;

  INSERT INTO public.save_tactics (save_id, club_id) VALUES (v_save_id, p_club_id);
  INSERT INTO public.save_training_plans (save_id, club_id) VALUES (v_save_id, p_club_id);

  INSERT INTO public.save_competition_teams (save_id, competition_id, club_id, season_year)
  SELECT v_save_id, c.default_competition_id, c.id, 2026
  FROM public.clubs c
  WHERE c.default_competition_id IS NOT NULL;

  FOR v_comp_id IN
    SELECT DISTINCT default_competition_id FROM public.clubs WHERE default_competition_id IS NOT NULL
  LOOP
    SELECT ARRAY_AGG(id ORDER BY id) INTO v_club_ids
    FROM public.clubs WHERE default_competition_id = v_comp_id;

    v_n := COALESCE(array_length(v_club_ids, 1), 0);
    IF v_n >= 2 THEN
      IF (v_n % 2) = 1 THEN
        v_club_ids := array_append(v_club_ids, NULL::UUID);
        v_n := v_n + 1;
      END IF;

      SELECT CASE WHEN co.calendar_type = 'EUROPEAN_SPLIT' THEN DATE '2026-08-15' ELSE DATE '2026-04-12' END
        INTO v_first_match_date
      FROM public.competitions comp
      JOIN public.countries co ON co.id = comp.country_id
      WHERE comp.id = v_comp_id;

      v_rounds := v_n - 1;
      v_half := v_n / 2;

      FOR v_r IN 0..(v_rounds - 1) LOOP
        v_match_date := v_first_match_date + (v_r * 7);
        FOR v_i IN 1..v_half LOOP
          v_home := v_club_ids[v_i];
          v_away := v_club_ids[v_n - v_i + 1];
          IF v_home IS NOT NULL AND v_away IS NOT NULL THEN
            INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
            VALUES (v_save_id, v_comp_id, v_home, v_away, v_match_date, 2026);
            INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
            VALUES (v_save_id, v_comp_id, v_away, v_home, v_match_date + (v_rounds * 7), 2026);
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

  INSERT INTO public.save_snapshots (save_id, label, game_date, season_year, snapshot_meta)
  VALUES (
    v_save_id,
    'Início da Carreira (2026)',
    v_current_date,
    2026,
    jsonb_build_object('experience', v_exp, 'difficulty', v_difficulty, 'market_mode', v_market_mode)
  );

  RETURN v_save_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.create_new_save(uuid, text, uuid, uuid, integer, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_new_save(uuid, text, uuid, uuid, integer, text, text, text, text) TO authenticated;

-- 4. ATUALIZA PROMOTE_YOUTH_PROSPECT PARA MARCAR is_youth_generated = TRUE E PREENCHER 42 ATRIBUTOS
CREATE OR REPLACE FUNCTION public.promote_youth_prospect(
  p_save_id UUID,
  p_prospect_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_prospect RECORD;
  v_country_id UUID;
  v_new_player_id UUID;
  v_base NUMERIC;
  v_gk INTEGER;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.saves WHERE id = p_save_id AND user_id = v_auth_uid) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO v_prospect
  FROM public.save_youth_prospects
  WHERE id = p_prospect_id AND save_id = p_save_id AND promoted = false
  FOR UPDATE;

  IF v_prospect.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Jovem não encontrado ou já promovido.');
  END IF;

  SELECT country_id INTO v_country_id FROM public.clubs WHERE id = v_prospect.club_id;

  INSERT INTO public.players (
    club_id, country_id, first_name, last_name, full_name, age, position, overall, potential,
    value, wage, contract_until, height_cm, weight_kg, preferred_foot,
    is_fictional, is_active, is_youth_generated
  ) VALUES (
    NULL,
    v_country_id,
    v_prospect.first_name,
    v_prospect.last_name,
    trim(v_prospect.first_name || ' ' || v_prospect.last_name),
    v_prospect.age,
    v_prospect.position,
    v_prospect.overall,
    v_prospect.potential,
    GREATEST(250000, ((v_prospect.potential - 45) * 40000)::bigint),
    3500,
    make_date(v_prospect.season_year + 3, 12, 31),
    172 + floor(random() * 16)::int,
    66 + floor(random() * 14)::int,
    CASE WHEN random() < 0.25 THEN 'LEFT' ELSE 'RIGHT' END,
    true,
    true,
    true
  ) RETURNING id INTO v_new_player_id;

  v_base := (v_prospect.overall - 18) / 4.0;
  v_gk := CASE WHEN v_prospect.position = 'GK' THEN GREATEST(1, LEAST(20, round(v_base + 1)::int)) ELSE 2 END;

  INSERT INTO public.player_attributes (
    player_id,
    finishing, passing, short_passing, long_passing, crossing, dribbling, marking, tackling, heading,
    first_touch, ball_control, technique, free_kicks, penalties, corners,
    pace, acceleration, strength, stamina, agility, jumping, balance, natural_fitness,
    decisions, concentration, positioning, anticipation, teamwork, determination, leadership, composure,
    vision, creativity, aggression, consistency,
    goalkeeping, gk_reflexes, gk_positioning, gk_rushing_out, gk_one_on_ones, gk_penalties,
    gk_aerial_reach, gk_distribution, gk_handling
  ) VALUES (
    v_new_player_id,
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base - 1)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base - 1)::int)),
    GREATEST(1, LEAST(20, round(v_base - 1)::int)),
    GREATEST(1, LEAST(20, round(v_base - 1)::int)),
    GREATEST(1, LEAST(20, round(v_base + 1)::int)),
    GREATEST(1, LEAST(20, round(v_base + 1)::int)),
    GREATEST(1, LEAST(20, round(v_base - 1)::int)),
    GREATEST(1, LEAST(20, round(v_base + 1)::int)),
    GREATEST(1, LEAST(20, round(v_base + 1)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base + 1)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base + 2)::int)),
    GREATEST(1, LEAST(20, round(v_base - 2)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    GREATEST(1, LEAST(20, round(v_base)::int)),
    v_gk, v_gk, v_gk, GREATEST(1, v_gk - 1), v_gk, GREATEST(1, v_gk - 1), v_gk, v_gk, v_gk
  );

  INSERT INTO public.save_players (
    save_id, player_id, club_id, morale, fitness, squad_status, current_overall, contract_until, wage
  ) VALUES (
    p_save_id, v_new_player_id, v_prospect.club_id, 95, 100, 'RESERVE', v_prospect.overall,
    make_date(v_prospect.season_year + 3, 12, 31), 3500
  );

  UPDATE public.save_youth_prospects SET promoted = true WHERE id = p_prospect_id;

  RETURN jsonb_build_object('success', true, 'player_id', v_new_player_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.promote_youth_prospect(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.promote_youth_prospect(uuid, uuid) TO authenticated;
