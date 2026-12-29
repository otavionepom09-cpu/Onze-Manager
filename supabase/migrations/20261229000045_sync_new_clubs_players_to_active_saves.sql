-- ============================================================================
-- ONZE MANAGER — SINCRONIZAÇÃO DOS NOVOS CLUBES E JOGADORES NO MERCADO GLOBAL
-- Garante que todos os 284 novos clubes e 5.925 novos atletas reais dos 13 países
-- apareçam imediatamente no Mercado Global (inclusive em carreiras já iniciadas!)
-- e gera atributos completos em player_attributes para todos os novos atletas.
-- ============================================================================

BEGIN;

-- 1. Gera atributos técnicos/mentais/físicos coerentes (escala 1-20) para todos os novos jogadores sem atributos
INSERT INTO public.player_attributes (
  player_id,
  finishing, passing, short_passing, long_passing, crossing, dribbling, marking, tackling, heading,
  first_touch, ball_control, technique, free_kicks, penalties, corners,
  pace, acceleration, strength, stamina, agility, jumping, balance, natural_fitness,
  decisions, concentration, positioning, anticipation, teamwork, determination, leadership, composure, vision, creativity, aggression, consistency,
  goalkeeping, gk_reflexes, gk_positioning, gk_rushing_out, gk_one_on_ones, gk_penalties, gk_aerial_reach, gk_distribution, gk_handling
)
SELECT
  p.id,
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + CASE WHEN p.position IN ('ST','CF','LW','RW') THEN 3 WHEN p.position = 'GK' THEN -8 ELSE 0 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + CASE WHEN p.position IN ('CM','AM','DM') THEN 2 ELSE 0 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + CASE WHEN p.position IN ('CM','AM','DM') THEN 2 ELSE 0 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 22) / 3.8)::int + CASE WHEN p.position IN ('CM','DM','CB') THEN 2 ELSE 0 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 22) / 3.8)::int + CASE WHEN p.position IN ('LB','RB','LW','RW') THEN 3 ELSE -1 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + CASE WHEN p.position IN ('LW','RW','AM','CF') THEN 3 WHEN p.position = 'GK' THEN -7 ELSE 0 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + CASE WHEN p.position IN ('CB','LB','RB','DM') THEN 3 WHEN p.position = 'GK' THEN -6 ELSE -2 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + CASE WHEN p.position IN ('CB','LB','RB','DM') THEN 3 WHEN p.position = 'GK' THEN -6 ELSE -2 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 22) / 3.8)::int + CASE WHEN p.position IN ('CB','ST') THEN 3 ELSE 0 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 26) / 3.8)::int)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 24) / 3.8)::int + CASE WHEN p.position IN ('ST','CF','AM') THEN 2 ELSE 0 END)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 26) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + CASE WHEN p.position IN ('LW','RW','LB','RB','ST') THEN 2 WHEN p.position = 'GK' THEN -4 ELSE 0 END)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + CASE WHEN p.position IN ('LW','RW','LB','RB') THEN 2 ELSE 0 END)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 21) / 3.8)::int + CASE WHEN p.position IN ('CB','ST','DM') THEN 2 ELSE 0 END)),
  GREATEST(4, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + 1)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 22) / 3.8)::int + CASE WHEN p.position IN ('CB','GK','ST') THEN 2 ELSE 0 END)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 21) / 3.8)::int)),
  GREATEST(4, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + 1)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + 1)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int + 1)),
  GREATEST(2, LEAST(20, ROUND((p.overall - 24) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 21) / 3.8)::int + CASE WHEN p.position IN ('AM','CM') THEN 2 ELSE 0 END)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 22) / 3.8)::int + CASE WHEN p.position IN ('AM','LW','RW') THEN 2 ELSE 0 END)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 22) / 3.8)::int)),
  GREATEST(3, LEAST(20, ROUND((p.overall - 20) / 3.8)::int)),
  CASE WHEN p.position = 'GK' THEN GREATEST(6, LEAST(20, ROUND((p.overall - 18) / 3.6)::int)) ELSE 2 END,
  CASE WHEN p.position = 'GK' THEN GREATEST(6, LEAST(20, ROUND((p.overall - 18) / 3.6)::int + 1)) ELSE 2 END,
  CASE WHEN p.position = 'GK' THEN GREATEST(6, LEAST(20, ROUND((p.overall - 18) / 3.6)::int)) ELSE 2 END,
  CASE WHEN p.position = 'GK' THEN GREATEST(5, LEAST(20, ROUND((p.overall - 20) / 3.6)::int)) ELSE 2 END,
  CASE WHEN p.position = 'GK' THEN GREATEST(6, LEAST(20, ROUND((p.overall - 19) / 3.6)::int)) ELSE 2 END,
  CASE WHEN p.position = 'GK' THEN GREATEST(5, LEAST(20, ROUND((p.overall - 20) / 3.6)::int)) ELSE 2 END,
  CASE WHEN p.position = 'GK' THEN GREATEST(6, LEAST(20, ROUND((p.overall - 19) / 3.6)::int)) ELSE 2 END,
  CASE WHEN p.position = 'GK' THEN GREATEST(5, LEAST(20, ROUND((p.overall - 20) / 3.6)::int)) ELSE 2 END,
  CASE WHEN p.position = 'GK' THEN GREATEST(6, LEAST(20, ROUND((p.overall - 18) / 3.6)::int)) ELSE 2 END
FROM public.players p
LEFT JOIN public.player_attributes pa ON pa.player_id = p.id
WHERE pa.player_id IS NULL
ON CONFLICT (player_id) DO NOTHING;

-- 2. Sincroniza todos os novos clubes em save_clubs de TODAS as carreiras ativas
INSERT INTO public.save_clubs (save_id, club_id, finance_balance, stadium_capacity)
SELECT s.id, c.id, COALESCE(c.finance_balance, 5000000), COALESCE(c.stadium_capacity, 15000)
FROM public.saves s
CROSS JOIN public.clubs c
ON CONFLICT (save_id, club_id) DO NOTHING;

-- 3. Sincroniza todos os novos jogadores reais em save_players de TODAS as carreiras ativas
-- (ficam imediatamente disponíveis no Mercado Global para compra, empréstimo ou Pré-Contrato Lei Bosman!)
INSERT INTO public.save_players (save_id, player_id, club_id, current_overall, wage, squad_status, morale, fitness)
SELECT s.id, p.id, p.club_id, p.overall, COALESCE(p.wage, 5000), 'RESERVE', 80, 100
FROM public.saves s
CROSS JOIN public.players p
WHERE p.is_active = true
  AND p.club_id IS NOT NULL
  AND COALESCE(p.is_fictional, false) = false
ON CONFLICT (save_id, player_id) DO NOTHING;

COMMIT;
