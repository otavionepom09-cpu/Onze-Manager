-- ============================================================================
-- ONZE MANAGER 3.0 — MIGRATION CONSOLIDADA (IDEMPOTENTE)
-- Inclui: Copas Mata-Mata, Categoria de Base (Newgens), Confiança da Diretoria,
-- Contratos/Lesões/Suspensões e Expansão de Ligas (Itália & Alemanha).
-- ============================================================================

-- 1. EVOLUÇÃO DE COLUNAS EM SAVE_CLUBS, SAVE_PLAYERS E SAVE_MATCHES
ALTER TABLE public.save_clubs
  ADD COLUMN IF NOT EXISTS board_confidence INTEGER NOT NULL DEFAULT 72 CHECK (board_confidence BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS fan_confidence INTEGER NOT NULL DEFAULT 72 CHECK (fan_confidence BETWEEN 0 AND 100);

ALTER TABLE public.save_players
  ADD COLUMN IF NOT EXISTS injured_until DATE,
  ADD COLUMN IF NOT EXISTS suspended_matches INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS contract_until DATE,
  ADD COLUMN IF NOT EXISTS wage INTEGER;

ALTER TABLE public.save_matches
  ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'LEAGUE',
  ADD COLUMN IF NOT EXISTS is_knockout BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS penalty_home INTEGER,
  ADD COLUMN IF NOT EXISTS penalty_away INTEGER;

-- 2. TABELA DE CATEGORIA DE BASE (NEWGENS)
CREATE TABLE IF NOT EXISTS public.save_youth_prospects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  season_year INTEGER NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age BETWEEN 15 AND 19),
  position VARCHAR(3) NOT NULL,
  overall INTEGER NOT NULL CHECK (overall BETWEEN 40 AND 80),
  potential INTEGER NOT NULL CHECK (potential BETWEEN 55 AND 96),
  promoted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_save_youth_lookup
  ON public.save_youth_prospects (save_id, club_id, promoted);

ALTER TABLE public.save_youth_prospects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Manage save_youth_prospects" ON public.save_youth_prospects;
CREATE POLICY "Manage save_youth_prospects"
  ON public.save_youth_prospects FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

-- 3. RPC: GERAR FORNADA DA BASE (5 NEWGENS POR TEMPORADA)
CREATE OR REPLACE FUNCTION public.generate_youth_intake(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_club_id UUID;
  v_club_rep INTEGER;
  v_existing INTEGER;
  v_first TEXT[] := ARRAY['Enzo','Cauã','Breno','Léo','Matheus','Ruan','Kauan','Yago','Davi','Theo','Murilo','Nícolas','Vini','Ryan','Pietro','Gael','Heitor','Lucca'];
  v_last TEXT[] := ARRAY['Silva','Santos','Oliveira','Costa','Pereira','Rodrigues','Almeida','Nascimento','Lima','Araújo','Fernandes','Carvalho','Gomes','Martins','Rocha','Ribeiro','Alves','Monteiro'];
  v_pos TEXT[] := ARRAY['GK','CB','LB','RB','DM','CM','AM','LW','RW','ST'];
  v_i INTEGER;
  v_ovr INTEGER;
  v_pot INTEGER;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, m.club_id, c.reputation
    INTO v_season, v_club_id, v_club_rep
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.clubs c ON c.id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT count(*) INTO v_existing
  FROM public.save_youth_prospects
  WHERE save_id = p_save_id AND club_id = v_club_id AND season_year = v_season;

  IF v_existing >= 5 THEN
    RETURN jsonb_build_object('error', 'Você já realizou a fornada da base nesta temporada.');
  END IF;

  FOR v_i IN 1..5 LOOP
    v_ovr := GREATEST(48, LEAST(72, round((COALESCE(v_club_rep, 65) * 0.72) + (random() * 10 - 5))::int));
    v_pot := GREATEST(v_ovr + 8, LEAST(94, v_ovr + floor(random() * 20 + 8)::int));

    INSERT INTO public.save_youth_prospects (
      save_id, club_id, season_year, first_name, last_name, age, position, overall, potential
    ) VALUES (
      p_save_id,
      v_club_id,
      v_season,
      v_first[floor(random() * array_length(v_first, 1) + 1)::int],
      v_last[floor(random() * array_length(v_last, 1) + 1)::int],
      16 + floor(random() * 3)::int,
      v_pos[floor(random() * array_length(v_pos, 1) + 1)::int],
      v_ovr,
      v_pot
    );
  END LOOP;

  RETURN jsonb_build_object('success', true, 'created', 5);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.generate_youth_intake(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_youth_intake(uuid) TO authenticated;

-- 4. RPC: PROMOVER JOVEM DA BASE AO ELENCO PROFISSIONAL (COM 28 ATRIBUTOS 1-20)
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
    club_id, country_id, first_name, last_name, age, position, overall, potential,
    value, wage, contract_until, height_cm, weight_kg, preferred_foot, is_fictional
  ) VALUES (
    NULL,
    v_country_id,
    v_prospect.first_name,
    v_prospect.last_name,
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
    true
  ) RETURNING id INTO v_new_player_id;

  v_base := (v_prospect.overall - 20) / 4.2;
  INSERT INTO public.player_attributes (
    player_id,
    finishing, passing, crossing, dribbling, marking, tackling, heading, first_touch, technique, free_kicks, penalties,
    pace, acceleration, strength, stamina, agility, jumping, balance,
    decisions, concentration, positioning, anticipation, teamwork, determination, leadership, composure, vision, goalkeeping
  ) VALUES (
    v_new_player_id,
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + 1.5 + (random()*2 - 1))::int)),
    GREATEST(1, LEAST(20, round(v_base + 1.5 + (random()*2 - 1))::int)),
    GREATEST(1, LEAST(20, round(v_base - 1 + (random()*2 - 1))::int)),
    GREATEST(1, LEAST(20, round(v_base + 1 + (random()*2 - 1))::int)),
    GREATEST(1, LEAST(20, round(v_base + 1 + (random()*2 - 1))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(12 + random()*6)::int)),
    GREATEST(1, LEAST(20, round(6 + random()*6)::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    GREATEST(1, LEAST(20, round(v_base + (random()*3 - 1.5))::int)),
    CASE WHEN v_prospect.position = 'GK' THEN GREATEST(1, LEAST(20, round(v_base + 2)::int)) ELSE 2 END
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

-- 5. RPC: INICIAR COPA NACIONAL (OITAVAS DE FINAL) PARA A TEMPORADA ATUAL
CREATE OR REPLACE FUNCTION public.start_national_cup(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_season INTEGER;
  v_current_date DATE;
  v_club_id UUID;
  v_country_id UUID;
  v_cup_id UUID;
  v_cup_name TEXT;
  v_club_ids UUID[];
  v_i INTEGER := 1;
  v_match_date DATE;
BEGIN
  IF v_auth_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT s.current_season, s."current_date", m.club_id, c.country_id
    INTO v_season, v_current_date, v_club_id, v_country_id
  FROM public.saves s
  JOIN public.managers m ON m.save_id = s.id
  JOIN public.clubs c ON c.id = m.club_id
  WHERE s.id = p_save_id AND s.user_id = v_auth_uid
  LIMIT 1;

  IF v_club_id IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT id, name INTO v_cup_id, v_cup_name
  FROM public.competitions
  WHERE country_id = v_country_id AND type = 'CUP' AND scope = 'NATIONAL'
  ORDER BY reputation DESC
  LIMIT 1;

  IF v_cup_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Copa nacional não encontrada para este país.');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.save_matches
    WHERE save_id = p_save_id AND competition_id = v_cup_id AND season_year = v_season
  ) THEN
    RETURN jsonb_build_object('error', 'A Copa Nacional desta temporada já foi sorteada.');
  END IF;

  -- Seleciona o clube do usuário + 15 clubes mais bem reputados do país
  SELECT ARRAY_AGG(id) INTO v_club_ids
  FROM (
    (SELECT id FROM public.clubs WHERE id = v_club_id)
    UNION ALL
    (SELECT id FROM public.clubs WHERE country_id = v_country_id AND id <> v_club_id ORDER BY reputation DESC, random() LIMIT 15)
  ) sub;

  v_match_date := v_current_date + INTERVAL '10 days';

  WHILE v_i + 1 <= COALESCE(array_length(v_club_ids, 1), 0) LOOP
    INSERT INTO public.save_matches (
      save_id, competition_id, home_team_id, away_team_id, match_date, season_year, stage, is_knockout
    ) VALUES (
      p_save_id, v_cup_id, v_club_ids[v_i], v_club_ids[v_i + 1], v_match_date, v_season, 'ROUND_OF_16', true
    );
    v_i := v_i + 2;
  END LOOP;

  INSERT INTO public.save_news_events (save_id, event_date, category, title, body)
  VALUES (
    p_save_id, v_current_date, 'SEASON',
    'Sorteio da ' || v_cup_name || ' (' || v_season || ')',
    'As oitavas de final da ' || v_cup_name || ' foram sorteadas! Confira o chaveamento em Competições.'
  );

  RETURN jsonb_build_object('success', true, 'cup_name', v_cup_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.start_national_cup(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_national_cup(uuid) TO authenticated;
