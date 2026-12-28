-- ============================================================================
-- ONZE MANAGER — FASE 2: FUNDAÇÃO TÉCNICA, SEGURANÇA, RLS E INTEGRIDADE
-- ============================================================================
-- Pré-requisito no Supabase Dashboard:
--   Authentication -> Providers -> Anonymous Sign-Ins -> ENABLE
-- ============================================================================

-- 1. EVOLUÇÃO DA TABELA SAVES E SNAPSHOTS
ALTER TABLE public.saves
  ADD COLUMN IF NOT EXISTS current_season INTEGER NOT NULL DEFAULT 2024,
  ADD COLUMN IF NOT EXISTS difficulty TEXT NOT NULL DEFAULT 'NORMAL'
    CHECK (difficulty IN ('EASY', 'NORMAL', 'HARD', 'LEGEND')),
  ADD COLUMN IF NOT EXISTS market_mode TEXT NOT NULL DEFAULT 'REALISTIC'
    CHECK (market_mode IN ('REALISTIC', 'ACCESSIBLE')),
  ADD COLUMN IF NOT EXISTS data_pack_version TEXT NOT NULL DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS last_event_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now());

CREATE TABLE IF NOT EXISTS public.save_snapshots (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  label TEXT NOT NULL,
  game_date DATE NOT NULL,
  season_year INTEGER NOT NULL,
  snapshot_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. ÍNDICES DE PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_saves_user_updated
  ON public.saves (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_managers_save_id
  ON public.managers (save_id);

CREATE INDEX IF NOT EXISTS idx_save_clubs_save_id
  ON public.save_clubs (save_id);

CREATE INDEX IF NOT EXISTS idx_save_players_save_club
  ON public.save_players (save_id, club_id);

CREATE INDEX IF NOT EXISTS idx_save_matches_lookup
  ON public.save_matches (save_id, match_date, played);

CREATE INDEX IF NOT EXISTS idx_save_comp_teams_lookup
  ON public.save_competition_teams (save_id, competition_id, season_year);

CREATE INDEX IF NOT EXISTS idx_save_snapshots_save_created
  ON public.save_snapshots (save_id, created_at DESC);

-- 3. CORREÇÃO DE DADOS: CLUBES DUPLICADOS E JOGADORES INCONSISTENTES
-- Remove clubes duplicados inseridos por 0004 (mantém os canônicos com menor ID / seed original)
DO $$
DECLARE
  dup RECORD;
BEGIN
  FOR dup IN
    SELECT c_dup.id AS dup_id, c_keep.id AS keep_id
    FROM public.clubs c_dup
    JOIN LATERAL (
      SELECT id FROM public.clubs c2
      WHERE c2.name = c_dup.name
        AND c2.country_id IS NOT DISTINCT FROM c_dup.country_id
      ORDER BY
        CASE WHEN c2.id::text LIKE '33333333-%' THEN 0 ELSE 1 END,
        c2.created_at ASC,
        c2.id ASC
      LIMIT 1
    ) c_keep ON true
    WHERE c_dup.id <> c_keep.id
  LOOP
    -- Reaponta jogadores e referências antes de excluir o clube duplicado
    UPDATE public.players SET club_id = dup.keep_id WHERE club_id = dup.dup_id;
    UPDATE public.managers SET club_id = dup.keep_id WHERE club_id = dup.dup_id;
    UPDATE public.save_players SET club_id = dup.keep_id WHERE club_id = dup.dup_id;

    DELETE FROM public.save_clubs sc
    WHERE sc.club_id = dup.dup_id
      AND EXISTS (SELECT 1 FROM public.save_clubs k WHERE k.save_id = sc.save_id AND k.club_id = dup.keep_id);
    UPDATE public.save_clubs SET club_id = dup.keep_id WHERE club_id = dup.dup_id;

    DELETE FROM public.save_competition_teams sct
    WHERE sct.club_id = dup.dup_id
      AND EXISTS (
        SELECT 1 FROM public.save_competition_teams k
        WHERE k.save_id = sct.save_id
          AND k.competition_id = sct.competition_id
          AND k.season_year = sct.season_year
          AND k.club_id = dup.keep_id
      );
    UPDATE public.save_competition_teams SET club_id = dup.keep_id WHERE club_id = dup.dup_id;

    UPDATE public.save_matches SET home_team_id = dup.keep_id WHERE home_team_id = dup.dup_id;
    UPDATE public.save_matches SET away_team_id = dup.keep_id WHERE away_team_id = dup.dup_id;

    DELETE FROM public.clubs WHERE id = dup.dup_id;
  END LOOP;
END $$;

-- Garante que potential >= overall e remove valor de mercado abaixo do piso
UPDATE public.players SET potential = overall WHERE potential < overall;
UPDATE public.players SET value = 1000000 WHERE value < 1000000;

-- 4. PERFIS (garante existência automática para usuários Auth, inclusive anônimos)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING ((SELECT auth.uid()) = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 5. REATIVAÇÃO ESTRITA DO RLS EM TODAS AS TABELAS DE CARREIRA
ALTER TABLE public.saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.managers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_competition_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_snapshots ENABLE ROW LEVEL SECURITY;

-- Remove todas as políticas antigas/abertas
DROP POLICY IF EXISTS "Public full access to saves" ON public.saves;
DROP POLICY IF EXISTS "Users can view own saves" ON public.saves;
DROP POLICY IF EXISTS "Users can insert own saves" ON public.saves;
DROP POLICY IF EXISTS "Users can update own saves" ON public.saves;
DROP POLICY IF EXISTS "Users can delete own saves" ON public.saves;

DROP POLICY IF EXISTS "Public full access to managers" ON public.managers;
DROP POLICY IF EXISTS "Users can manage managers of their saves" ON public.managers;

DROP POLICY IF EXISTS "Public full access save_clubs" ON public.save_clubs;
DROP POLICY IF EXISTS "Manage save_clubs" ON public.save_clubs;

DROP POLICY IF EXISTS "Public full access save_players" ON public.save_players;
DROP POLICY IF EXISTS "Manage save_players" ON public.save_players;

DROP POLICY IF EXISTS "Public full access save_comp_teams" ON public.save_competition_teams;
DROP POLICY IF EXISTS "Manage save_comp_teams" ON public.save_competition_teams;

DROP POLICY IF EXISTS "Public full access save_matches" ON public.save_matches;
DROP POLICY IF EXISTS "Manage save_matches" ON public.save_matches;

DROP POLICY IF EXISTS "Users can manage snapshots of their saves" ON public.save_snapshots;

-- Novas políticas estritas usando (SELECT auth.uid()) para melhor performance no planner
CREATE POLICY "Users can view own saves"
  ON public.saves FOR SELECT
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert own saves"
  ON public.saves FOR INSERT
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update own saves"
  ON public.saves FOR UPDATE
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete own saves"
  ON public.saves FOR DELETE
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can manage managers of their saves"
  ON public.managers FOR ALL
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

CREATE POLICY "Manage save_clubs"
  ON public.save_clubs FOR ALL
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

CREATE POLICY "Manage save_players"
  ON public.save_players FOR ALL
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

CREATE POLICY "Manage save_comp_teams"
  ON public.save_competition_teams FOR ALL
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

CREATE POLICY "Manage save_matches"
  ON public.save_matches FOR ALL
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

CREATE POLICY "Users can manage snapshots of their saves"
  ON public.save_snapshots FOR ALL
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

-- 6. RPC CREATE_NEW_SAVE ATÔMICA COM AUTENTICAÇÃO E CALENDÁRIO POR RODADAS (BERGER)
CREATE OR REPLACE FUNCTION public.create_new_save(
  p_user_id UUID,
  p_manager_name TEXT,
  p_club_id UUID
) RETURNS UUID AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_save_id UUID;
  v_comp_id UUID := '44444444-4444-4444-4444-444444444441';
  v_club_name TEXT;
  v_country_id UUID;
  v_current_date DATE := '2024-01-01';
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

  SELECT name, country_id INTO v_club_name, v_country_id
  FROM public.clubs WHERE id = p_club_id;

  IF v_club_name IS NULL THEN
    RAISE EXCEPTION 'Club not found';
  END IF;

  -- Garante linha de profile
  INSERT INTO public.profiles (id) VALUES (v_auth_uid) ON CONFLICT (id) DO NOTHING;

  -- 1. Cria Save
  INSERT INTO public.saves (user_id, name, "current_date", current_season)
  VALUES (v_auth_uid, 'Carreira: ' || v_club_name, v_current_date, 2024)
  RETURNING id INTO v_save_id;

  -- 2. Cria Treinador
  INSERT INTO public.managers (save_id, club_id, name, reputation)
  VALUES (v_save_id, p_club_id, trim(p_manager_name), 20);

  -- 3. Copia Clubes para save_clubs
  INSERT INTO public.save_clubs (save_id, club_id, finance_balance, stadium_capacity)
  SELECT v_save_id, id, finance_balance, stadium_capacity FROM public.clubs;

  -- 4. Copia Jogadores para save_players
  INSERT INTO public.save_players (save_id, player_id, club_id, morale, fitness, squad_status, current_overall)
  SELECT v_save_id, id, club_id, 100, 100, 'RESERVE', overall FROM public.players;

  -- 5. Configura Participantes da Liga Brasileira
  INSERT INTO public.save_competition_teams (save_id, competition_id, club_id, season_year)
  SELECT v_save_id, v_comp_id, id, 2024
  FROM public.clubs
  WHERE country_id = v_country_id;

  -- 6. Gera Calendário Turno e Returno por Rodadas (Algoritmo Circle/Berger)
  SELECT ARRAY_AGG(id ORDER BY id) INTO v_club_ids
  FROM public.clubs WHERE country_id = v_country_id;

  v_n := COALESCE(array_length(v_club_ids, 1), 0);
  IF v_n >= 2 THEN
    -- Se ímpar, adiciona slot BYE (NULL)
    IF (v_n % 2) = 1 THEN
      v_club_ids := array_append(v_club_ids, NULL::UUID);
      v_n := v_n + 1;
    END IF;

    v_rounds := v_n - 1;
    v_half := v_n / 2;

    FOR v_r IN 0..(v_rounds - 1) LOOP
      v_match_date := DATE '2024-01-07' + (v_r * 7);
      FOR v_i IN 1..v_half LOOP
        v_home := v_club_ids[v_i];
        v_away := v_club_ids[v_n - v_i + 1];
        IF v_home IS NOT NULL AND v_away IS NOT NULL THEN
          -- Turno
          INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
          VALUES (v_save_id, v_comp_id, v_home, v_away, v_match_date, 2024);
          -- Returno
          INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
          VALUES (v_save_id, v_comp_id, v_away, v_home, v_match_date + (v_rounds * 7), 2024);
        END IF;
      END LOOP;

      -- Rotaciona mantendo o primeiro fixo
      v_rotated := ARRAY[v_club_ids[1], v_club_ids[v_n]];
      FOR v_i IN 2..(v_n - 1) LOOP
        v_rotated := array_append(v_rotated, v_club_ids[v_i]);
      END LOOP;
      v_club_ids := v_rotated;
    END LOOP;
  END IF;

  -- Snapshot inicial
  INSERT INTO public.save_snapshots (save_id, label, game_date, season_year)
  VALUES (v_save_id, 'Início da Carreira', v_current_date, 2024);

  RETURN v_save_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 7. RPC ATÔMICA DE TRANSFERÊNCIA (preço sempre validado no servidor + crédito ao vendedor)
CREATE OR REPLACE FUNCTION public.transfer_player(
  p_save_id UUID,
  p_player_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_buyer_club_id UUID;
  v_seller_club_id UUID;
  v_price BIGINT;
  v_buyer_balance BIGINT;
  v_seller_balance BIGINT;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Verifica ownership do save
  IF NOT EXISTS (SELECT 1 FROM public.saves WHERE id = p_save_id AND user_id = v_auth_uid) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT club_id INTO v_buyer_club_id
  FROM public.managers WHERE save_id = p_save_id LIMIT 1;

  IF v_buyer_club_id IS NULL THEN
    RAISE EXCEPTION 'Manager not found';
  END IF;

  -- Lock no jogador dentro do save
  SELECT sp.club_id, p.value
    INTO v_seller_club_id, v_price
  FROM public.save_players sp
  JOIN public.players p ON p.id = sp.player_id
  WHERE sp.save_id = p_save_id AND sp.player_id = p_player_id
  FOR UPDATE OF sp;

  IF v_price IS NULL THEN
    RAISE EXCEPTION 'Player not found in save';
  END IF;

  IF v_seller_club_id = v_buyer_club_id THEN
    RETURN jsonb_build_object('error', 'Este jogador já pertence ao seu clube.');
  END IF;

  -- Lock no saldo do comprador
  SELECT finance_balance INTO v_buyer_balance
  FROM public.save_clubs
  WHERE save_id = p_save_id AND club_id = v_buyer_club_id
  FOR UPDATE;

  IF v_buyer_balance < v_price THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente para esta contratação.');
  END IF;

  -- Debita comprador
  UPDATE public.save_clubs
  SET finance_balance = finance_balance - v_price
  WHERE save_id = p_save_id AND club_id = v_buyer_club_id;

  -- Credita vendedor (se não for jogador livre)
  IF v_seller_club_id IS NOT NULL THEN
    SELECT finance_balance INTO v_seller_balance
    FROM public.save_clubs
    WHERE save_id = p_save_id AND club_id = v_seller_club_id
    FOR UPDATE;

    IF v_seller_balance IS NOT NULL THEN
      UPDATE public.save_clubs
      SET finance_balance = finance_balance + v_price
      WHERE save_id = p_save_id AND club_id = v_seller_club_id;
    END IF;
  END IF;

  -- Transfere jogador
  UPDATE public.save_players
  SET club_id = v_buyer_club_id, squad_status = 'RESERVE'
  WHERE save_id = p_save_id AND player_id = p_player_id;

  UPDATE public.saves SET updated_at = timezone('utc'::text, now()) WHERE id = p_save_id;

  RETURN jsonb_build_object('success', true, 'price', v_price);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 8. RPC ATÔMICA DE EXPANSÃO DE ESTÁDIO
CREATE OR REPLACE FUNCTION public.expand_stadium(
  p_save_id UUID
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_club_id UUID;
  v_balance BIGINT;
  v_capacity INTEGER;
  c_cost CONSTANT BIGINT := 1000000;
  c_increase CONSTANT INTEGER := 2000;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.saves WHERE id = p_save_id AND user_id = v_auth_uid) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT club_id INTO v_club_id FROM public.managers WHERE save_id = p_save_id LIMIT 1;
  IF v_club_id IS NULL THEN
    RAISE EXCEPTION 'Manager not found';
  END IF;

  SELECT finance_balance, stadium_capacity
    INTO v_balance, v_capacity
  FROM public.save_clubs
  WHERE save_id = p_save_id AND club_id = v_club_id
  FOR UPDATE;

  IF v_balance < c_cost THEN
    RETURN jsonb_build_object('error', 'Saldo insuficiente. Você precisa de € 1.000.000 para expandir o estádio.');
  END IF;

  UPDATE public.save_clubs
  SET finance_balance = finance_balance - c_cost,
      stadium_capacity = COALESCE(stadium_capacity, 10000) + c_increase
  WHERE save_id = p_save_id AND club_id = v_club_id;

  UPDATE public.saves SET updated_at = timezone('utc'::text, now()) WHERE id = p_save_id;

  RETURN jsonb_build_object('success', true, 'new_capacity', COALESCE(v_capacity, 10000) + c_increase);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
