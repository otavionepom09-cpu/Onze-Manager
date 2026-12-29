-- ============================================================================
-- ONZE MANAGER — REPARO DEFINITIVO DE SALVAMENTO (TÁTICAS, TREINO, ELENCO)
-- Idempotente: garante todas as colunas e políticas RLS de escrita.
-- ============================================================================

-- 1. SAVE_TACTICS: garante todas as colunas usadas pelo TacticsBoard
CREATE TABLE IF NOT EXISTS public.save_tactics (
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  formation TEXT NOT NULL DEFAULT '4-3-3',
  mentality TEXT NOT NULL DEFAULT 'BALANCED',
  play_style TEXT NOT NULL DEFAULT 'BALANCED',
  pressing TEXT NOT NULL DEFAULT 'MEDIUM',
  defensive_line TEXT NOT NULL DEFAULT 'NORMAL',
  captain_player_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  penalty_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  free_kick_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  corner_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  lineup_slots JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (save_id, club_id)
);

ALTER TABLE public.save_tactics
  ADD COLUMN IF NOT EXISTS formation TEXT NOT NULL DEFAULT '4-3-3',
  ADD COLUMN IF NOT EXISTS mentality TEXT NOT NULL DEFAULT 'BALANCED',
  ADD COLUMN IF NOT EXISTS play_style TEXT NOT NULL DEFAULT 'BALANCED',
  ADD COLUMN IF NOT EXISTS pressing TEXT NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN IF NOT EXISTS defensive_line TEXT NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN IF NOT EXISTS captain_player_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS penalty_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS free_kick_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS corner_taker_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS lineup_slots JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL;

ALTER TABLE public.save_tactics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Manage save_tactics" ON public.save_tactics;
CREATE POLICY "Manage save_tactics"
  ON public.save_tactics FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

-- 2. SAVE_TRAINING_PLANS: garante todas as colunas usadas pelo TrainingClient
CREATE TABLE IF NOT EXISTS public.save_training_plans (
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  collective_focus TEXT NOT NULL DEFAULT 'BALANCED',
  intensity TEXT NOT NULL DEFAULT 'NORMAL',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (save_id, club_id)
);

ALTER TABLE public.save_training_plans
  ADD COLUMN IF NOT EXISTS collective_focus TEXT NOT NULL DEFAULT 'BALANCED',
  ADD COLUMN IF NOT EXISTS intensity TEXT NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL;

ALTER TABLE public.save_training_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Manage save_training_plans" ON public.save_training_plans;
CREATE POLICY "Manage save_training_plans"
  ON public.save_training_plans FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

-- 3. SAVES: garante updated_at e last_event_at para autosave
ALTER TABLE public.saves
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  ADD COLUMN IF NOT EXISTS last_event_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL;

-- 4. Recarrega o schema cache do PostgREST imediatamente
NOTIFY pgrst, 'reload schema';
