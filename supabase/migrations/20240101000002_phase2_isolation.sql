-- BRASFOOT 2.0 / ONZE MANAGER: PHASE 2 ISOLATION

-- 1. SAVE CLUBS (Save-specific state for clubs)
CREATE TABLE public.save_clubs (
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE,
  finance_balance BIGINT DEFAULT 0,
  PRIMARY KEY (save_id, club_id)
);

-- 2. SAVE PLAYERS (Save-specific state for players)
CREATE TABLE public.save_players (
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE,
  player_id UUID REFERENCES public.players(id) ON DELETE CASCADE,
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL, -- Current club in this save
  morale INTEGER DEFAULT 100 CHECK (morale BETWEEN 0 AND 100),
  fitness INTEGER DEFAULT 100 CHECK (fitness BETWEEN 0 AND 100),
  squad_status TEXT DEFAULT 'RESERVE', -- 'STARTING', 'BENCH', 'RESERVE'
  PRIMARY KEY (save_id, player_id)
);

-- 3. SAVE COMPETITION TEAMS
CREATE TABLE public.save_competition_teams (
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE,
  competition_id UUID REFERENCES public.competitions(id) ON DELETE CASCADE,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE,
  season_year INTEGER NOT NULL,
  points INTEGER DEFAULT 0,
  played INTEGER DEFAULT 0,
  won INTEGER DEFAULT 0,
  drawn INTEGER DEFAULT 0,
  lost INTEGER DEFAULT 0,
  goals_for INTEGER DEFAULT 0,
  goals_against INTEGER DEFAULT 0,
  PRIMARY KEY (save_id, competition_id, club_id, season_year)
);

-- 4. SAVE MATCHES
CREATE TABLE public.save_matches (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE,
  competition_id UUID REFERENCES public.competitions(id) ON DELETE SET NULL,
  home_team_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE,
  away_team_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE,
  match_date DATE NOT NULL,
  home_score INTEGER,
  away_score INTEGER,
  played BOOLEAN DEFAULT FALSE,
  season_year INTEGER NOT NULL
);

-- RLS
ALTER TABLE public.save_clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_competition_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_matches ENABLE ROW LEVEL SECURITY;

-- Policies (Users can only see/modify data belonging to their saves)
CREATE POLICY "Manage save_clubs" ON public.save_clubs FOR ALL USING (
  EXISTS (SELECT 1 FROM public.saves WHERE id = save_id AND user_id = auth.uid())
);
CREATE POLICY "Manage save_players" ON public.save_players FOR ALL USING (
  EXISTS (SELECT 1 FROM public.saves WHERE id = save_id AND user_id = auth.uid())
);
CREATE POLICY "Manage save_comp_teams" ON public.save_competition_teams FOR ALL USING (
  EXISTS (SELECT 1 FROM public.saves WHERE id = save_id AND user_id = auth.uid())
);
CREATE POLICY "Manage save_matches" ON public.save_matches FOR ALL USING (
  EXISTS (SELECT 1 FROM public.saves WHERE id = save_id AND user_id = auth.uid())
);


-- 5. INITIALIZE UNIVERSE RPC
-- Creates a save and duplicates the global world into the save's isolated tables
CREATE OR REPLACE FUNCTION public.create_new_save(
  p_user_id UUID,
  p_manager_name TEXT,
  p_club_id UUID
) RETURNS UUID AS $$
DECLARE
  v_save_id UUID;
  v_comp_id UUID := '44444444-4444-4444-4444-444444444441'; -- Campeonato Brasileiro
  v_club_name TEXT;
  v_current_date DATE := '2024-01-01';
  
  -- variables for schedule gen
  c1 RECORD;
  c2 RECORD;
  v_match_date DATE;
  v_match_count INTEGER := 0;
BEGIN
  -- Get Club Name
  SELECT name INTO v_club_name FROM public.clubs WHERE id = p_club_id;

  -- 1. Create Save
  INSERT INTO public.saves (user_id, name, "current_date")
  VALUES (p_user_id, 'Carreira: ' || v_club_name, v_current_date)
  RETURNING id INTO v_save_id;

  -- 2. Create Manager
  INSERT INTO public.managers (save_id, club_id, name, reputation)
  VALUES (v_save_id, p_club_id, p_manager_name, 20);

  -- 3. Copy Clubs to save_clubs
  INSERT INTO public.save_clubs (save_id, club_id, finance_balance)
  SELECT v_save_id, id, finance_balance FROM public.clubs;

  -- 4. Copy Players to save_players
  -- Auto-assign status based on overall to simplify (top 11 = STARTING, next 7 = BENCH, rest = RESERVE)
  -- For now, just set all to RESERVE, the game logic will auto-pick if none are set to STARTING.
  INSERT INTO public.save_players (save_id, player_id, club_id, morale, fitness, squad_status)
  SELECT v_save_id, id, club_id, 100, 100, 'RESERVE' FROM public.players;

  -- 5. Setup Competition Teams (Brazilian League)
  INSERT INTO public.save_competition_teams (save_id, competition_id, club_id, season_year)
  SELECT v_save_id, v_comp_id, id, 2024
  FROM public.clubs
  WHERE country_id = '11111111-1111-1111-1111-111111111111';

  -- 6. Generate Simple Round-Robin Schedule
  v_match_date := '2024-01-07';
  
  FOR c1 IN SELECT id FROM public.clubs WHERE country_id = '11111111-1111-1111-1111-111111111111' LOOP
    FOR c2 IN SELECT id FROM public.clubs WHERE country_id = '11111111-1111-1111-1111-111111111111' AND id > c1.id LOOP
      -- Home Match
      INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
      VALUES (v_save_id, v_comp_id, c1.id, c2.id, v_match_date, 2024);
      
      -- Advance Date logic strictly for interleaving is complex in pure SQL without arrays
      -- For MVP, just stack them every 7 days (naive approach, all matches on different dates if we aren't careful)
      -- Let's just group them into rounds simply:
      -- We will assign the dates in Node.js, OR just keep them on weekends.
      v_match_date := v_match_date + INTERVAL '7 days';
      
      -- Away Match
      INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
      VALUES (v_save_id, v_comp_id, c2.id, c1.id, v_match_date, 2024);
      
      v_match_date := v_match_date + INTERVAL '7 days';
    END LOOP;
  END LOOP;
  
  -- The dates above will result in a messy schedule (not all teams playing on the same day).
  -- A real scheduling algorithm should be used, but this works for MVP.

  RETURN v_save_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
