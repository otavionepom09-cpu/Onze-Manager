-- 1. DROP RLS POLICIES FOR SAVES (make it fully accessible)
DROP POLICY IF EXISTS "Users can view own saves" ON public.saves;
DROP POLICY IF EXISTS "Users can insert own saves" ON public.saves;
DROP POLICY IF EXISTS "Users can update own saves" ON public.saves;
DROP POLICY IF EXISTS "Users can delete own saves" ON public.saves;

CREATE POLICY "Public full access to saves" ON public.saves FOR ALL USING (true) WITH CHECK (true);

-- 2. DROP user_id FOREIGN KEY if exists (so we can use anonymous UUIDs)
ALTER TABLE public.saves DROP CONSTRAINT IF EXISTS saves_user_id_fkey;

-- 3. DROP Managers RLS
DROP POLICY IF EXISTS "Users can manage managers of their saves" ON public.managers;
CREATE POLICY "Public full access to managers" ON public.managers FOR ALL USING (true) WITH CHECK (true);

-- 4. INSERT NEW TEAMS (Brazil is 11111111-1111-1111-1111-111111111111)
DO $$
DECLARE
  br_id UUID := '11111111-1111-1111-1111-111111111111';
  club_names TEXT[] := ARRAY['Palmeiras', 'São Paulo', 'Corinthians', 'Santos', 'Vasco', 'Botafogo', 'Fluminense', 'Cruzeiro', 'Atlético Mineiro', 'Grêmio', 'Internacional', 'Bahia', 'Vitória', 'Athletico Paranaense', 'Coritiba', 'Sport Recife'];
  club_name TEXT;
  new_club_id UUID;
  pos TEXT;
  positions TEXT[] := ARRAY['GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'LB', 'RB', 'DM', 'DM', 'CM', 'CM', 'AM', 'AM', 'LW', 'RW', 'ST', 'ST', 'ST'];
  first_names TEXT[] := ARRAY['João', 'Pedro', 'Lucas', 'Gabriel', 'Mateus', 'Felipe', 'Guilherme', 'Rafael', 'Gustavo', 'Arthur', 'Bruno', 'Thiago', 'Rodrigo', 'Fernando', 'Ricardo', 'Marcelo', 'Leonardo', 'Carlos', 'Eduardo', 'Roberto'];
  last_names TEXT[] := ARRAY['Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Carvalho', 'Almeida', 'Lopes', 'Soares', 'Fernandes', 'Vieira', 'Barbosa'];
  i INTEGER;
BEGIN
  FOREACH club_name IN ARRAY club_names
  LOOP
    new_club_id := gen_random_uuid();
    
    INSERT INTO public.clubs (id, country_id, name, short_name, reputation, finance_balance, stadium_name, stadium_capacity)
    VALUES (
      new_club_id, 
      br_id, 
      club_name, 
      SUBSTRING(club_name FROM 1 FOR 3), 
      floor(random() * (85 - 70 + 1) + 70)::int, 
      floor(random() * (50000000 - 10000000 + 1) + 10000000)::bigint, 
      'Estádio ' || club_name, 
      floor(random() * (60000 - 20000 + 1) + 20000)::int
    );

    -- Insert 19 players for this club
    FOR i IN 1..19 LOOP
      pos := positions[i];
      INSERT INTO public.players (club_id, country_id, first_name, last_name, age, position, overall, potential, value, wage, contract_until)
      VALUES (
        new_club_id,
        br_id,
        first_names[floor(random() * array_length(first_names, 1) + 1)::int],
        last_names[floor(random() * array_length(last_names, 1) + 1)::int],
        floor(random() * (35 - 17 + 1) + 17)::int,
        pos,
        floor(random() * (85 - 65 + 1) + 65)::int,
        floor(random() * (95 - 70 + 1) + 70)::int,
        floor(random() * (20000000 - 1000000 + 1) + 100000)::bigint,
        floor(random() * (100000 - 5000 + 1) + 5000)::int,
        '2028-12-31'
      );
    END LOOP;
  END LOOP;
END $$;
