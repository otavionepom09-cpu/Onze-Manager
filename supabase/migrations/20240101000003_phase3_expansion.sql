-- BRASFOOT 2.0 / ONZE MANAGER: PHASE 3 EXPANSION

-- 1. ADD NEW COLUMNS
ALTER TABLE public.save_players 
ADD COLUMN IF NOT EXISTS current_overall INTEGER;

ALTER TABLE public.save_clubs 
ADD COLUMN IF NOT EXISTS stadium_capacity INTEGER;

ALTER TABLE public.save_matches 
ADD COLUMN IF NOT EXISTS events JSONB DEFAULT '[]'::jsonb;

-- 2. UPDATE RPC TO POPULATE NEW COLUMNS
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
  
  c1 RECORD;
  c2 RECORD;
  v_match_date DATE;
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

  -- 3. Copy Clubs to save_clubs (Including stadium_capacity)
  INSERT INTO public.save_clubs (save_id, club_id, finance_balance, stadium_capacity)
  SELECT v_save_id, id, finance_balance, stadium_capacity FROM public.clubs;

  -- 4. Copy Players to save_players (Including current_overall)
  INSERT INTO public.save_players (save_id, player_id, club_id, morale, fitness, squad_status, current_overall)
  SELECT v_save_id, id, club_id, 100, 100, 'RESERVE', overall FROM public.players;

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
      
      v_match_date := v_match_date + INTERVAL '7 days';
      
      -- Away Match
      INSERT INTO public.save_matches (save_id, competition_id, home_team_id, away_team_id, match_date, season_year)
      VALUES (v_save_id, v_comp_id, c2.id, c1.id, v_match_date, 2024);
      
      v_match_date := v_match_date + INTERVAL '7 days';
    END LOOP;
  END LOOP;

  RETURN v_save_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
