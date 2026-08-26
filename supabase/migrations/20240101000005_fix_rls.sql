-- FIX RLS POLICIES FOR SAVE TABLES
DROP POLICY IF EXISTS "Manage save_clubs" ON public.save_clubs;
CREATE POLICY "Public full access save_clubs" ON public.save_clubs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Manage save_players" ON public.save_players;
CREATE POLICY "Public full access save_players" ON public.save_players FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Manage save_comp_teams" ON public.save_competition_teams;
CREATE POLICY "Public full access save_comp_teams" ON public.save_competition_teams FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Manage save_matches" ON public.save_matches;
CREATE POLICY "Public full access save_matches" ON public.save_matches FOR ALL USING (true) WITH CHECK (true);
