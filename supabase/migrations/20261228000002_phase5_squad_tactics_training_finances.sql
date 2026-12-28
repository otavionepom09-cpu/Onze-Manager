-- ============================================================================
-- ONZE MANAGER — FASE 5: ELENCO, TÁTICAS, TREINAMENTO, FINANÇAS E CALENDÁRIO 2026
-- ============================================================================

-- 1. ATUALIZA DEFAULT DE SAVES PARA 2026
ALTER TABLE public.saves
  ALTER COLUMN "current_date" SET DEFAULT '2026-01-01',
  ALTER COLUMN current_season SET DEFAULT 2026;

-- 2. TABELA SAVE_TACTICS
CREATE TABLE IF NOT EXISTS public.save_tactics (
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  formation TEXT NOT NULL DEFAULT '4-3-3',
  mentality TEXT NOT NULL DEFAULT 'BALANCED'
    CHECK (mentality IN ('VERY_DEFENSIVE', 'DEFENSIVE', 'BALANCED', 'ATTACKING', 'VERY_ATTACKING')),
  play_style TEXT NOT NULL DEFAULT 'BALANCED'
    CHECK (play_style IN ('POSSESSION', 'COUNTER', 'DIRECT', 'WING_PLAY', 'BALANCED')),
  pressing TEXT NOT NULL DEFAULT 'MEDIUM'
    CHECK (pressing IN ('LOW', 'MEDIUM', 'HIGH', 'GEGENPRESS')),
  defensive_line TEXT NOT NULL DEFAULT 'NORMAL'
    CHECK (defensive_line IN ('DEEP', 'NORMAL', 'HIGH')),
  captain_player_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  penalty_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  free_kick_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  corner_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  lineup_slots JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (save_id, club_id)
);

-- 3. TABELA SAVE_TRAINING_PLANS
CREATE TABLE IF NOT EXISTS public.save_training_plans (
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  collective_focus TEXT NOT NULL DEFAULT 'BALANCED'
    CHECK (collective_focus IN ('BALANCED', 'PHYSICAL', 'TECHNICAL', 'TACTICAL', 'RECOVERY', 'YOUTH')),
  intensity TEXT NOT NULL DEFAULT 'NORMAL'
    CHECK (intensity IN ('LIGHT', 'NORMAL', 'INTENSE')),
  individual_focus JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (save_id, club_id)
);

-- 4. TABELA SAVE_FINANCES_LEDGER (Extrato financeiro real)
CREATE TABLE IF NOT EXISTS public.save_finances_ledger (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  entry_date DATE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('TICKETS', 'WAGES', 'TRANSFERS', 'INFRASTRUCTURE', 'SPONSORSHIP', 'PRIZE', 'OTHER')),
  amount BIGINT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_save_finances_ledger_lookup
  ON public.save_finances_ledger (save_id, club_id, entry_date DESC);

-- 5. RLS ESTRITO NAS NOVAS TABELAS
ALTER TABLE public.save_tactics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_training_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_finances_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Manage save_tactics" ON public.save_tactics;
CREATE POLICY "Manage save_tactics"
  ON public.save_tactics FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Manage save_training_plans" ON public.save_training_plans;
CREATE POLICY "Manage save_training_plans"
  ON public.save_training_plans FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Manage save_finances_ledger" ON public.save_finances_ledger;
CREATE POLICY "Manage save_finances_ledger"
  ON public.save_finances_ledger FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

-- 6. ATUALIZA CREATE_NEW_SAVE PARA INICIAR NO CALENDÁRIO DE 2026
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

  -- Calendário inicial em 2026 respeitando o padrão da liga originária
  IF v_calendar_type = 'EUROPEAN_SPLIT' THEN
    v_current_date := DATE '2026-08-01';
  ELSE
    v_current_date := DATE '2026-01-01';
  END IF;

  INSERT INTO public.profiles (id) VALUES (v_auth_uid) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.saves (user_id, name, "current_date", current_season, difficulty, market_mode, data_pack_version)
  VALUES (v_auth_uid, 'Carreira: ' || v_club_name, v_current_date, 2026, v_difficulty, v_market_mode, '1.0.0')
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

  INSERT INTO public.save_players (save_id, player_id, club_id, morale, fitness, squad_status, current_overall)
  SELECT v_save_id, id, club_id, 100, 100, 'RESERVE', overall FROM public.players;

  -- Tática e plano de treino iniciais do clube do usuário
  INSERT INTO public.save_tactics (save_id, club_id) VALUES (v_save_id, p_club_id);
  INSERT INTO public.save_training_plans (save_id, club_id) VALUES (v_save_id, p_club_id);

  -- Configura todas as ligas nacionais populadas na temporada 2026
  INSERT INTO public.save_competition_teams (save_id, competition_id, club_id, season_year)
  SELECT v_save_id, c.default_competition_id, c.id, 2026
  FROM public.clubs c
  WHERE c.default_competition_id IS NOT NULL;

  -- Gera calendário round-robin (Berger) para cada liga populada em 2026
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
