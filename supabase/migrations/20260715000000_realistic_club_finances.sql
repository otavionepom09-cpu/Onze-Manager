-- =====================================================================
-- ONZE MANAGER — RECALIBRAÇÃO REALISTA DE CAIXA & PODERIO FINANCEIRO
-- =====================================================================
-- Objetivo:
--   • Mega-potências globais (Real Madrid, Man City, PSG, Bayern)
--     dispõem de € 650M – € 720M em caixa para disputar estrelas mundiais.
--   • Clubes sauditas PIF (Al-Hilal, Al-Nassr, Al-Ittihad, Al-Ahli)
--     operam com € 420M – € 550M.
--   • Gigantes europeus (Arsenal, Liverpool, Chelsea, Man Utd, Barcelona)
--     operam com € 380M – € 470M.
--   • Clubes grandes/médios (Dortmund, Inter, Milan, Atlético, Villarreal)
--     operam com valores proporcionais à sua realidade (ex: Dortmund € 165M,
--     Villarreal € 78M), criando contraste realista entre projetos.
--   • Valores em public.clubs são em EUR (o jogo converte ×6 p/ R$ no Brasil).
-- =====================================================================

BEGIN;

-- 1. Base proporcional realista por reputação para todos os 756 clubes
UPDATE public.clubs
SET finance_balance = CASE
  WHEN reputation >= 90 THEN 380000000
  WHEN reputation >= 86 THEN 185000000
  WHEN reputation >= 83 THEN 105000000
  WHEN reputation >= 80 THEN 62000000
  WHEN reputation >= 77 THEN 36000000
  WHEN reputation >= 74 THEN 20000000
  WHEN reputation >= 70 THEN 11500000
  WHEN reputation >= 66 THEN 6500000
  WHEN reputation >= 62 THEN 3200000
  WHEN reputation >= 58 THEN 1500000
  ELSE 650000
END;

-- 2. MEGA-POTÊNCIAS MUNDIAIS (€ 650M – € 720M)
UPDATE public.clubs SET finance_balance = 720000000 WHERE name IN ('Manchester City', 'Manchester City FC');
UPDATE public.clubs SET finance_balance = 700000000 WHERE name IN ('Real Madrid', 'Real Madrid CF');
UPDATE public.clubs SET finance_balance = 690000000 WHERE name IN ('Paris Saint-Germain', 'PSG');
UPDATE public.clubs SET finance_balance = 680000000 WHERE name IN ('Bayern Munich', 'FC Bayern München', 'Bayern de Munique');

-- 3. PROJETOS SAUDITAS PIF (€ 420M – € 560M)
UPDATE public.clubs SET finance_balance = 560000000 WHERE name IN ('Al-Hilal', 'Al-Hilal SFC');
UPDATE public.clubs SET finance_balance = 520000000 WHERE name IN ('Al-Nassr', 'Al-Nassr FC');
UPDATE public.clubs SET finance_balance = 460000000 WHERE name IN ('Al-Ittihad', 'Al-Ittihad Club');
UPDATE public.clubs SET finance_balance = 430000000 WHERE name IN ('Al-Ahli', 'Al-Ahli Saudi FC');

-- 4. GIGANTES EUROPEUS TIER 1 (€ 380M – € 470M)
UPDATE public.clubs SET finance_balance = 465000000 WHERE name IN ('Chelsea', 'Chelsea FC');
UPDATE public.clubs SET finance_balance = 450000000 WHERE name IN ('Arsenal', 'Arsenal FC');
UPDATE public.clubs SET finance_balance = 445000000 WHERE name IN ('Liverpool', 'Liverpool FC');
UPDATE public.clubs SET finance_balance = 425000000 WHERE name IN ('Manchester United', 'Manchester United FC');
UPDATE public.clubs SET finance_balance = 395000000 WHERE name IN ('Barcelona', 'FC Barcelona');

-- 5. GRANDES EUROPEUS TIER 2 (€ 150M – € 320M)
UPDATE public.clubs SET finance_balance = 320000000 WHERE name IN ('Newcastle United', 'Newcastle');
UPDATE public.clubs SET finance_balance = 275000000 WHERE name IN ('Tottenham Hotspur', 'Tottenham');
UPDATE public.clubs SET finance_balance = 250000000 WHERE name IN ('Atlético de Madrid', 'Atlético Madrid');
UPDATE public.clubs SET finance_balance = 225000000 WHERE name IN ('Inter Milan', 'Internazionale', 'Inter de Milão');
UPDATE public.clubs SET finance_balance = 215000000 WHERE name IN ('Juventus', 'Juventus FC');
UPDATE public.clubs SET finance_balance = 195000000 WHERE name IN ('AC Milan', 'Milan');
UPDATE public.clubs SET finance_balance = 165000000 WHERE name IN ('Borussia Dortmund', 'BVB');
UPDATE public.clubs SET finance_balance = 160000000 WHERE name IN ('Bayer Leverkusen', 'Bayer 04 Leverkusen');
UPDATE public.clubs SET finance_balance = 158000000 WHERE name IN ('Aston Villa', 'Aston Villa FC');
UPDATE public.clubs SET finance_balance = 155000000 WHERE name IN ('Napoli', 'SSC Napoli');
UPDATE public.clubs SET finance_balance = 150000000 WHERE name IN ('RB Leipzig');

-- 6. FORTES EUROPEUS (€ 68M – € 135M)
UPDATE public.clubs SET finance_balance = 130000000 WHERE name IN ('Benfica', 'SL Benfica');
UPDATE public.clubs SET finance_balance = 120000000 WHERE name IN ('Sporting CP', 'Sporting');
UPDATE public.clubs SET finance_balance = 115000000 WHERE name IN ('FC Porto', 'Porto', 'AS Monaco', 'Atalanta');
UPDATE public.clubs SET finance_balance = 110000000 WHERE name IN ('West Ham United', 'Brighton & Hove Albion', 'Olympique de Marseille', 'AS Roma');
UPDATE public.clubs SET finance_balance = 98000000 WHERE name IN ('Ajax', 'AFC Ajax', 'PSV Eindhoven', 'PSV', 'Eintracht Frankfurt');
UPDATE public.clubs SET finance_balance = 90000000 WHERE name IN ('Athletic Bilbao', 'Athletic Club', 'Real Sociedad', 'Lazio', 'SS Lazio', 'Olympique Lyonnais', 'Lille OSC');
UPDATE public.clubs SET finance_balance = 78000000 WHERE name IN ('Villarreal', 'Villarreal CF', 'Feyenoord', 'Real Betis', 'Fiorentina');
UPDATE public.clubs SET finance_balance = 68000000 WHERE name IN ('Sevilla', 'Sevilla FC', 'Valencia', 'Valencia CF', 'VfB Stuttgart');

-- 7. POTÊNCIAS DAS AMÉRICAS (Brasil em EUR -> ×6 vira R$ no jogo)
UPDATE public.clubs SET finance_balance = 115000000 WHERE name IN ('Inter Miami', 'Inter Miami CF');
UPDATE public.clubs SET finance_balance = 105000000 WHERE name = 'Flamengo';       -- ≈ R$ 630M
UPDATE public.clubs SET finance_balance = 100000000 WHERE name = 'Palmeiras';      -- ≈ R$ 600M
UPDATE public.clubs SET finance_balance = 85000000 WHERE name IN ('Club América', 'América', 'Monterrey', 'CF Monterrey');
UPDATE public.clubs SET finance_balance = 78000000 WHERE name IN ('Tigres UANL', 'LAFC', 'Los Angeles FC');
UPDATE public.clubs SET finance_balance = 75000000 WHERE name IN ('River Plate', 'CA River Plate');
UPDATE public.clubs SET finance_balance = 72000000 WHERE name IN ('Botafogo', 'Cruz Azul'); -- Botafogo ≈ R$ 432M
UPDATE public.clubs SET finance_balance = 68000000 WHERE name IN ('Boca Juniors', 'CA Boca Juniors');
UPDATE public.clubs SET finance_balance = 55000000 WHERE name IN ('Atlético Mineiro', 'Atlético-MG'); -- ≈ R$ 330M
UPDATE public.clubs SET finance_balance = 52000000 WHERE name = 'Cruzeiro';        -- ≈ R$ 312M
UPDATE public.clubs SET finance_balance = 50000000 WHERE name IN ('São Paulo', 'Bahia'); -- ≈ R$ 300M
UPDATE public.clubs SET finance_balance = 45000000 WHERE name IN ('Corinthians', 'Internacional'); -- ≈ R$ 270M
UPDATE public.clubs SET finance_balance = 42000000 WHERE name = 'Grêmio';          -- ≈ R$ 252M
UPDATE public.clubs SET finance_balance = 40000000 WHERE name = 'Fluminense';      -- ≈ R$ 240M
UPDATE public.clubs SET finance_balance = 38000000 WHERE name IN ('Red Bull Bragantino', 'RB Bragantino');
UPDATE public.clubs SET finance_balance = 36000000 WHERE name IN ('Santos', 'Vasco da Gama', 'Fortaleza');

COMMIT;
