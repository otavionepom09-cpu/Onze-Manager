-- BRASFOOT 2.0 INITIAL SCHEMA

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. PROFILES
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. SAVES
CREATE TABLE public.saves (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  "current_date" DATE NOT NULL DEFAULT '2024-01-01',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. COUNTRIES
CREATE TABLE public.countries (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  code VARCHAR(3) NOT NULL,
  continent TEXT NOT NULL,
  reputation INTEGER DEFAULT 50 CHECK (reputation BETWEEN 1 AND 100)
);

-- 5. CLUBS
CREATE TABLE public.clubs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  country_id UUID REFERENCES public.countries(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  short_name TEXT,
  reputation INTEGER DEFAULT 50 CHECK (reputation BETWEEN 1 AND 100),
  finance_balance BIGINT DEFAULT 10000000,
  stadium_name TEXT,
  stadium_capacity INTEGER DEFAULT 10000,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. MANAGERS (User's avatar in a save)
CREATE TABLE public.managers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  reputation INTEGER DEFAULT 10,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. PLAYERS
CREATE TABLE public.players (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  country_id UUID REFERENCES public.countries(id) ON DELETE SET NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age BETWEEN 15 AND 45),
  position VARCHAR(3) NOT NULL, -- GK, CB, LB, RB, DM, CM, AM, LW, RW, ST
  overall INTEGER NOT NULL CHECK (overall BETWEEN 1 AND 100),
  potential INTEGER NOT NULL CHECK (potential BETWEEN 1 AND 100),
  value BIGINT DEFAULT 1000000,
  wage INTEGER DEFAULT 5000,
  contract_until DATE
);

-- 8. COMPETITIONS
CREATE TABLE public.competitions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  country_id UUID REFERENCES public.countries(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- 'LEAGUE', 'CUP'
  reputation INTEGER DEFAULT 50 CHECK (reputation BETWEEN 1 AND 100)
);

-- 9. COMPETITION TEAMS (Link table)
CREATE TABLE public.competition_teams (
  competition_id UUID REFERENCES public.competitions(id) ON DELETE CASCADE NOT NULL,
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  season_year INTEGER NOT NULL,
  points INTEGER DEFAULT 0,
  played INTEGER DEFAULT 0,
  won INTEGER DEFAULT 0,
  drawn INTEGER DEFAULT 0,
  lost INTEGER DEFAULT 0,
  goals_for INTEGER DEFAULT 0,
  goals_against INTEGER DEFAULT 0,
  PRIMARY KEY (competition_id, club_id, season_year)
);

-- 10. MATCHES
CREATE TABLE public.matches (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  competition_id UUID REFERENCES public.competitions(id) ON DELETE SET NULL,
  home_team_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  away_team_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  match_date DATE NOT NULL,
  home_score INTEGER,
  away_score INTEGER,
  played BOOLEAN DEFAULT FALSE,
  season_year INTEGER NOT NULL
);


-- RLS SETUP
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.managers ENABLE ROW LEVEL SECURITY;

-- Profiles: Users can read and update their own profile
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Saves: Users can only see and manage their own saves
CREATE POLICY "Users can view own saves" ON public.saves FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own saves" ON public.saves FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own saves" ON public.saves FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own saves" ON public.saves FOR DELETE USING (auth.uid() = user_id);

-- Managers: Bound to saves
CREATE POLICY "Users can manage managers of their saves" ON public.managers FOR ALL USING (
  EXISTS (SELECT 1 FROM public.saves WHERE id = save_id AND user_id = auth.uid())
);

-- Global game data: Public read access for now
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read countries" ON public.countries FOR SELECT USING (true);

ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read clubs" ON public.clubs FOR SELECT USING (true);

ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read players" ON public.players FOR SELECT USING (true);

ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read competitions" ON public.competitions FOR SELECT USING (true);

ALTER TABLE public.competition_teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read competition_teams" ON public.competition_teams FOR SELECT USING (true);

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read matches" ON public.matches FOR SELECT USING (true);
