-- ============================================================================
-- ONZE MANAGER — FASE 9: EVOLUÇÃO DO UNIVERSO, NOTÍCIAS, DIRETORIA E HISTÓRICO
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.save_news_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  event_date DATE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('BOARD', 'MATCH', 'TRANSFER', 'SEASON', 'CAREER', 'SYSTEM')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.save_board_objectives (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  season_year INTEGER NOT NULL,
  objective_type TEXT NOT NULL CHECK (objective_type IN ('TITLE', 'PROMOTION', 'TOP_HALF', 'AVOID_RELEGATION', 'FINANCES')),
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'ACHIEVED', 'FAILED')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.manager_career_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  club_name TEXT NOT NULL,
  season_year INTEGER NOT NULL,
  competition_name TEXT NOT NULL,
  final_position INTEGER,
  points INTEGER DEFAULT 0,
  summary TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_save_news_lookup ON public.save_news_events (save_id, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_save_board_lookup ON public.save_board_objectives (save_id, season_year);
CREATE INDEX IF NOT EXISTS idx_manager_history_lookup ON public.manager_career_history (save_id, season_year DESC);

ALTER TABLE public.save_news_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_board_objectives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manager_career_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Manage save_news_events" ON public.save_news_events;
CREATE POLICY "Manage save_news_events"
  ON public.save_news_events FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Manage save_board_objectives" ON public.save_board_objectives;
CREATE POLICY "Manage save_board_objectives"
  ON public.save_board_objectives FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Manage manager_career_history" ON public.manager_career_history;
CREATE POLICY "Manage manager_career_history"
  ON public.manager_career_history FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));
