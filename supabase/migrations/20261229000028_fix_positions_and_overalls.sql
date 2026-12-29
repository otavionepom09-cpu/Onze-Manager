-- ============================================================================
-- ONZE MANAGER — CORREÇÃO DE POSIÇÕES REAIS E OVERALLS (CORINTHIANS + SÉRIE A)
-- Atualiza `public.players` e sincroniza `public.save_players` das carreiras ativas.
-- ============================================================================

BEGIN;

-- 1. CORINTHIANS — Posições e Overalls reais 100% revisados
UPDATE public.players SET position = 'ST', overall = 83, potential = 83 WHERE first_name = 'Memphis' AND last_name = 'Depay';
UPDATE public.players SET position = 'AM', overall = 82, potential = 83 WHERE first_name = 'Rodrigo' AND last_name = 'Garro';
UPDATE public.players SET position = 'GK', overall = 80, potential = 83 WHERE first_name = 'Hugo' AND last_name = 'Souza';
UPDATE public.players SET position = 'CB', overall = 78, potential = 78 WHERE first_name = 'André' AND last_name = 'Ramalho';
UPDATE public.players SET position = 'CB', overall = 78, potential = 78 WHERE first_name = 'Gabriel' AND last_name = 'Paulista';
UPDATE public.players SET position = 'CM', overall = 78, potential = 78 WHERE first_name = 'André' AND last_name = 'Carrillo';
UPDATE public.players SET position = 'DM', overall = 77, potential = 78 WHERE first_name = 'Raniele';
UPDATE public.players SET position = 'RB', overall = 77, potential = 79 WHERE first_name = 'Matheuzinho';
UPDATE public.players SET position = 'AM', overall = 77, potential = 77 WHERE first_name = 'Jesse' AND last_name = 'Lingard';
UPDATE public.players SET position = 'LB', overall = 76, potential = 78 WHERE first_name = 'Matheus' AND last_name = 'Bidu';
UPDATE public.players SET position = 'LB', overall = 76, potential = 76 WHERE first_name = 'Fabrizio' AND last_name = 'Angileri';
UPDATE public.players SET position = 'CB', overall = 76, potential = 76 WHERE first_name = 'Gustavo' AND last_name = 'Henrique';
UPDATE public.players SET position = 'DM', overall = 76, potential = 86 WHERE first_name = 'Breno' AND last_name = 'Bidon';
UPDATE public.players SET position = 'DM', overall = 75, potential = 76 WHERE first_name = 'Allan' AND age >= 27;
UPDATE public.players SET position = 'AM', overall = 75, potential = 75 WHERE first_name = 'Zakaria' AND last_name = 'Labyad';
UPDATE public.players SET position = 'LW', overall = 75, potential = 75 WHERE first_name = 'Vitinho' AND age >= 30;
UPDATE public.players SET position = 'CM', overall = 75, potential = 76 WHERE first_name = 'André' AND last_name = 'Gomes';
UPDATE public.players SET position = 'DM', overall = 75, potential = 75 WHERE first_name = 'Alex' AND last_name = 'Santana';
UPDATE public.players SET position = 'LB', overall = 74, potential = 74 WHERE first_name = 'Hugo' AND last_name = 'Farias';
UPDATE public.players SET position = 'ST', overall = 74, potential = 75 WHERE first_name = 'Pedro' AND last_name = 'Raul';
UPDATE public.players SET position = 'RW', overall = 74, potential = 82 WHERE first_name = 'Kaio' AND last_name = 'César';
UPDATE public.players SET position = 'RB', overall = 74, potential = 79 WHERE first_name = 'Pedro' AND last_name = 'Milans';
UPDATE public.players SET position = 'CM', overall = 74, potential = 75 WHERE first_name = 'Charles' AND age >= 28;
UPDATE public.players SET position = 'CB', overall = 73, potential = 79 WHERE first_name = 'João' AND last_name = 'Pedro' AND age <= 23;
UPDATE public.players SET position = 'LW', overall = 72, potential = 81 WHERE first_name = 'Kayke' AND age <= 23;
UPDATE public.players SET position = 'GK', overall = 72, potential = 83 WHERE first_name = 'Felipe' AND last_name = 'Longo';
UPDATE public.players SET position = 'GK', overall = 71, potential = 78 WHERE first_name = 'Kauê' AND age <= 23;
UPDATE public.players SET position = 'RW', overall = 71, potential = 84 WHERE first_name = 'Dieguinho' AND age <= 20;
UPDATE public.players SET position = 'ST', overall = 71, potential = 84 WHERE first_name = 'Gui' AND last_name = 'Negão';

-- 2. PRINCIPAIS LATERAIS E CRAQUES DA SÉRIE A (corrige mapeamentos genéricos de DF -> CB)
UPDATE public.players SET position = 'LB' WHERE (first_name = 'Joaquín' AND last_name = 'Piquerez') OR (first_name = 'Guilherme' AND last_name = 'Arana') OR (first_name = 'Ayrton' AND last_name = 'Lucas') OR (first_name = 'Alex' AND last_name = 'Sandro') OR (first_name = 'Lucas' AND last_name = 'Piton') OR (first_name = 'Alexandro' AND last_name = 'Bernabei') OR (first_name = 'Juninho' AND last_name = 'Capixaba') OR (first_name = 'Marlon' AND position = 'CB' AND age BETWEEN 25 AND 30);
UPDATE public.players SET position = 'RB' WHERE (first_name = 'Marcos' AND last_name = 'Rocha') OR (first_name = 'Mayke' AND position = 'CB') OR (first_name = 'Wesley' AND position = 'CB' AND age <= 23) OR (first_name = 'William' AND position = 'CB' AND age BETWEEN 27 AND 31) OR (first_name = 'Paulo' AND last_name = 'Henrique' AND position = 'CB') OR (first_name = 'Samuel' AND last_name = 'Xavier');
UPDATE public.players SET position = 'AM', overall = GREATEST(overall, 82) WHERE (first_name = 'Giorgian' AND last_name ILIKE '%Arrascaeta%') OR (first_name = 'Raphael' AND last_name = 'Veiga') OR (first_name = 'Lucas' AND last_name = 'Moura') OR (first_name = 'Neymar');
UPDATE public.players SET position = 'ST', overall = GREATEST(overall, 81) WHERE (first_name = 'Pedro' AND last_name = 'Guilherme') OR (first_name = 'Hulk') OR (first_name = 'Yuri' AND last_name = 'Alberto') OR (first_name = 'Germán' AND last_name = 'Cano') OR (first_name = 'Jonathan' AND last_name = 'Calleri');

-- 3. RECALIBRAÇÃO GLOBAL DE COERÊNCIA (jovens <= 20 anos não superam veteranos consolidados sem fama mundial)
UPDATE public.players
SET overall = LEAST(overall, 73)
WHERE age <= 20
  AND overall > 73
  AND potential < 89;

-- 4. SINCRONIZA TODAS AS CARREIRAS ATIVAS COM OS OVERALLS RECALIBRADOS
UPDATE public.save_players sp
SET current_overall = p.overall
FROM public.players p
WHERE sp.player_id = p.id
  AND ABS(sp.current_overall - p.overall) >= 2;

COMMIT;
