-- ============================================================================
-- ONZE MANAGER — RECALIBRAÇÃO REALISTA DE OVERALLS (CURRÍCULO, HISTÓRICO E IMPORTÂNCIA)
-- Corrige distorções da fórmula baseada apenas em valor de mercado:
--   1) Contém jovens sub-21/sub-22 sem fama mundial que estavam com OVR inflado
--      (preservando o potencial alto para evoluírem em campo).
--   2) Valoriza craques, veteranos com passagem europeia/Seleção e ídolos de clube
--      (ex: Arthur Melo > Gabriel Menino no Santos, Neymar, Thiago Silva, Hulk,
--      Lucas Moura, Arboleda, Memphis Depay, Garro, Paquetá, Jorginho, Danilo,
--      Gustavo Gómez, Alan Patrick, Donnarumma, Courtois, Van Dijk, etc.).
--   3) Aplica regra global para veteranos/goleiros de clubes grandes e sincroniza
--      automaticamente com as carreiras ativas (`save_players`).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. CONTENÇÃO GLOBAL DE JOVENS INFLADOS (preserva potencial alto!)
-- Jovens <= 21 anos que não são fenômenos mundiais já consolidados (valor < €30M)
-- não devem começar acima de titulares consagrados e veteranos de Seleção.
-- ----------------------------------------------------------------------------

-- Sub-19 com valor abaixo de €25M: teto 72 (Europa elite) / 70 (demais)
UPDATE public.players p
SET
  overall = LEAST(p.overall, CASE WHEN c.reputation >= 86 THEN 72 ELSE 70 END),
  potential = GREATEST(p.potential, p.overall)
FROM public.clubs c
WHERE p.club_id = c.id
  AND p.is_active = true
  AND p.age <= 19
  AND COALESCE(p.value, 0) < 25000000
  AND p.overall > CASE WHEN c.reputation >= 86 THEN 72 ELSE 70 END;

-- 20 a 21 anos com valor abaixo de €22M: teto 75 (Europa elite) / 72 (demais)
UPDATE public.players p
SET
  overall = LEAST(p.overall, CASE WHEN c.reputation >= 86 THEN 75 ELSE 72 END),
  potential = GREATEST(p.potential, p.overall)
FROM public.clubs c
WHERE p.club_id = c.id
  AND p.is_active = true
  AND p.age BETWEEN 20 AND 21
  AND COALESCE(p.value, 0) < 22000000
  AND p.overall > CASE WHEN c.reputation >= 86 THEN 75 ELSE 72 END;

-- 22 a 23 anos com valor abaixo de €12M em clubes de rep < 84: teto 74
UPDATE public.players p
SET
  overall = LEAST(p.overall, 74),
  potential = GREATEST(p.potential, p.overall)
FROM public.clubs c
WHERE p.club_id = c.id
  AND p.is_active = true
  AND p.age BETWEEN 22 AND 23
  AND c.reputation < 84
  AND COALESCE(p.value, 0) < 12000000
  AND p.overall > 74;

-- ----------------------------------------------------------------------------
-- 2. REGRA GLOBAL DE CURRÍCULO PARA VETERANOS E GOLEIROS EM CLUBES GRANDES
-- Corrige a queda artificial do Transfermarkt após os 29-30 anos e em goleiros.
-- ----------------------------------------------------------------------------

-- Veteranos (30 a 36 anos) em clubes de peso (rep >= 78) com valor >= €1.5M
UPDATE public.players p
SET overall = LEAST(80, p.overall + 3)
FROM public.clubs c
WHERE p.club_id = c.id
  AND p.is_active = true
  AND p.age BETWEEN 30 AND 36
  AND c.reputation >= 78
  AND COALESCE(p.value, 0) >= 1500000
  AND p.overall BETWEEN 68 AND 76;

-- Goleiros consolidados (26 a 36 anos) em gigantes europeus (rep >= 85)
UPDATE public.players p
SET overall = LEAST(87, p.overall + 3)
FROM public.clubs c
WHERE p.club_id = c.id
  AND p.is_active = true
  AND p.position = 'GK'
  AND p.age BETWEEN 26 AND 36
  AND c.reputation >= 85
  AND COALESCE(p.value, 0) >= 8000000
  AND p.overall BETWEEN 77 AND 83;

-- ----------------------------------------------------------------------------
-- 3. REVISÃO NOMINAL — BRASIL SÉRIE A (CURRÍCULO EUROPEU, SELEÇÃO E IMPORTÂNCIA)
-- ----------------------------------------------------------------------------

-- SANTOS (destaque solicitado: Arthur Melo vs Gabriel Menino + núcleo do elenco)
UPDATE public.players SET overall = 84, potential = GREATEST(potential, 84) WHERE full_name ILIKE 'Neymar%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Arthur Henrique Ramos de Oliveira Melo%' OR (first_name = 'Arthur' AND last_name ILIKE '%Melo%');
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Gabigol%' OR full_name ILIKE 'Gabriel Barbosa%';
UPDATE public.players SET overall = 77, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Gabriel Brazão%';
UPDATE public.players SET overall = 77, potential = GREATEST(potential, 77) WHERE full_name ILIKE 'Lucas Veríssimo%';
UPDATE public.players SET overall = 76, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Benjamín Rollheiser%';
UPDATE public.players SET overall = 76, potential = GREATEST(potential, 76) WHERE full_name ILIKE 'Willian Arão%';
UPDATE public.players SET overall = 75, potential = GREATEST(potential, 76) WHERE full_name ILIKE 'Gabriel Menino%';
UPDATE public.players SET overall = 75, potential = GREATEST(potential, 75) WHERE full_name ILIKE 'Rodinei%';
UPDATE public.players SET overall = 71, potential = GREATEST(potential, 81) WHERE full_name ILIKE 'Gustavo Henrique%' AND age <= 22;

-- FLAMENGO
UPDATE public.players SET overall = 84, potential = GREATEST(potential, 84) WHERE full_name ILIKE '%Arrascaeta%';
UPDATE public.players SET overall = 83, potential = GREATEST(potential, 83) WHERE full_name ILIKE 'Lucas Tolentino Coelho de Lima%' OR full_name ILIKE 'Lucas Paquetá%';
UPDATE public.players SET overall = 82, potential = GREATEST(potential, 82) WHERE full_name ILIKE 'Pedro Guilherme%';
UPDATE public.players SET overall = 82, potential = GREATEST(potential, 82) WHERE full_name ILIKE 'Jorge Luiz Frello Filho%' OR (full_name ILIKE 'Jorginho%' AND age >= 32);
UPDATE public.players SET overall = 81, potential = GREATEST(potential, 81) WHERE full_name ILIKE 'Léo Ortiz%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Danilo Luiz da Silva%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 81) WHERE full_name ILIKE 'Samuel Dias Lino%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Saúl Ñíguez%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Alex Sandro Lobo Silva%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Bruno Henrique%' AND age >= 33;
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Nicolás De La Cruz%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Agustín Rossi%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Léo Pereira%';
UPDATE public.players SET overall = 71, potential = GREATEST(potential, 88) WHERE full_name ILIKE 'Joaquín Freitas%' AND age <= 21;

-- PALMEIRAS
UPDATE public.players SET overall = 82, potential = GREATEST(potential, 82) WHERE full_name ILIKE 'Gustavo Gómez%';
UPDATE public.players SET overall = 81, potential = GREATEST(potential, 81) WHERE full_name ILIKE 'Andreas Hugo Hoelgebaum Pereira%' OR full_name ILIKE 'Andreas Pereira%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Joaquín Piquerez%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Jhon Arias%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 81) WHERE full_name ILIKE 'Paulo Henrique Sampaio Filho%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Felipe Anderson%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 85) WHERE full_name ILIKE 'Vitor Roque%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Carlos Miguel%';
UPDATE public.players SET overall = 77, potential = GREATEST(potential, 77) WHERE full_name ILIKE 'Murilo Cerqueira%';

-- CORINTHIANS
UPDATE public.players SET overall = 83, potential = GREATEST(potential, 83) WHERE full_name ILIKE 'Memphis Depay%';
UPDATE public.players SET overall = 82, potential = GREATEST(potential, 83) WHERE full_name ILIKE 'Rodrigo Garro%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 83) WHERE full_name ILIKE 'Hugo Souza%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Jesse Ellis Lingard%' OR full_name ILIKE 'Jesse Lingard%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Andre Ramalho%' OR full_name ILIKE 'André Ramalho%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Gabriel Paulista%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'André Martín Carrillo%' OR full_name ILIKE 'André Carrillo%';
UPDATE public.players SET overall = 77, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Raniele%';
UPDATE public.players SET overall = 77, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Matheus França Silva%' OR full_name ILIKE 'Matheuzinho%';
UPDATE public.players SET overall = 75, potential = GREATEST(potential, 86) WHERE full_name ILIKE 'Breno Bidon%';

-- SÃO PAULO
UPDATE public.players SET overall = 82, potential = GREATEST(potential, 82) WHERE full_name ILIKE 'Lucas Rodrigues Moura%' OR full_name ILIKE 'Lucas Moura%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Jonathan Calleri%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Luciano da Rocha Neves%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Robert Arboleda%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Rafael Pires Monteiro%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Wendell Nascimento Borges%';
UPDATE public.players SET overall = 77, potential = GREATEST(potential, 77) WHERE full_name ILIKE 'Cédric Ricardo Alves Soares%';
UPDATE public.players SET overall = 77, potential = GREATEST(potential, 77) WHERE full_name = 'Alisson' AND age >= 30;
UPDATE public.players SET overall = 71, potential = GREATEST(potential, 84) WHERE full_name ILIKE 'Gustavo Santana%' AND age <= 22;

-- FLUMINENSE / ATLÉTICO-MG / BOTAFOGO / CRUZEIRO / INTER / GRÊMIO
UPDATE public.players SET overall = 81, potential = GREATEST(potential, 81) WHERE full_name ILIKE 'Givanildo Vieira de Sousa%' OR full_name = 'Hulk';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Thiago Emiliano da Silva%' OR full_name ILIKE 'Thiago Silva%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Germán Ezequiel Cano%' OR full_name ILIKE 'Germán Cano%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Guilherme Arana%';
UPDATE public.players SET overall = 76, potential = GREATEST(potential, 77) WHERE full_name ILIKE 'Julián Millán%';
UPDATE public.players SET overall = 81, potential = GREATEST(potential, 81) WHERE full_name ILIKE 'Frederico Rodrigues de Paula Santos%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Renan Augusto Lodi%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Éverson%' AND position = 'GK';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Alex Nicolao Telles%' OR full_name ILIKE 'Alex Telles%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Hakim Ziyech%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Arthur Mendonça Cabral%';
UPDATE public.players SET overall = 82, potential = GREATEST(potential, 82) WHERE full_name = 'Gerson' AND age >= 27;
UPDATE public.players SET overall = 82, potential = GREATEST(potential, 82) WHERE full_name ILIKE 'Matheus Fellipe Costa Pereira%' OR full_name ILIKE 'Matheus Pereira%';
UPDATE public.players SET overall = 80, potential = GREATEST(potential, 80) WHERE full_name ILIKE 'Fabrício Bruno%';
UPDATE public.players SET overall = 81, potential = GREATEST(potential, 81) WHERE full_name ILIKE 'Alan Patrick%';
UPDATE public.players SET overall = 73, potential = GREATEST(potential, 73) WHERE full_name ILIKE 'Gabriel Iván Mercado%';
UPDATE public.players SET overall = 79, potential = GREATEST(potential, 79) WHERE full_name ILIKE 'Martin Christensen Braithwaite%';
UPDATE public.players SET overall = 78, potential = GREATEST(potential, 78) WHERE full_name ILIKE 'Mathías Villasanti%';

-- ----------------------------------------------------------------------------
-- 4. REVISÃO NOMINAL — ELITE EUROPEIA (CRAQUES E GOLEIROS SUBAVALIADOS)
-- ----------------------------------------------------------------------------
UPDATE public.players SET overall = 89, potential = GREATEST(potential, 89) WHERE full_name ILIKE 'Gianluigi Donnarumma%';
UPDATE public.players SET overall = 89, potential = GREATEST(potential, 89) WHERE full_name ILIKE 'Thibaut%Courtois%';
UPDATE public.players SET overall = 88, potential = GREATEST(potential, 88) WHERE full_name ILIKE 'Virgil van Dijk%';
UPDATE public.players SET overall = 87, potential = GREATEST(potential, 87) WHERE full_name ILIKE 'Mike%Maignan%';
UPDATE public.players SET overall = 88, potential = GREATEST(potential, 88) WHERE full_name ILIKE 'Bernardo Silva%';
UPDATE public.players SET overall = 87, potential = GREATEST(potential, 87) WHERE full_name ILIKE 'Antonio Rüdiger%';
UPDATE public.players SET overall = 86, potential = GREATEST(potential, 87) WHERE full_name ILIKE 'Éder%Militão%';
UPDATE public.players SET overall = 87, potential = GREATEST(potential, 87) WHERE full_name ILIKE 'Frenkie de Jong%';
UPDATE public.players SET overall = 85, potential = GREATEST(potential, 85) WHERE full_name ILIKE 'João%Cancelo%';
UPDATE public.players SET overall = 85, potential = GREATEST(potential, 85) WHERE full_name ILIKE 'Mateo Kovačić%';
UPDATE public.players SET overall = 85, potential = GREATEST(potential, 86) WHERE full_name ILIKE 'Reece%James%';
UPDATE public.players SET overall = 87, potential = GREATEST(potential, 87) WHERE full_name ILIKE 'Marcos Aoás Corrêa%';
UPDATE public.players SET overall = 89, potential = GREATEST(potential, 89) WHERE full_name ILIKE '%Ousmane Dembélé%';
UPDATE public.players SET overall = 86, potential = GREATEST(potential, 86) WHERE full_name ILIKE 'John Stones%';
UPDATE public.players SET overall = 86, potential = GREATEST(potential, 86) WHERE full_name ILIKE 'David Raya%';

-- Corrige garotos europeus que estavam acima de estrelas mundiais (preserva potencial 90+)
UPDATE public.players SET overall = 75, potential = GREATEST(potential, 91) WHERE full_name ILIKE 'Nico O''Reilly%';
UPDATE public.players SET overall = 73, potential = GREATEST(potential, 92) WHERE full_name ILIKE 'Jessi Bisiwu%';
UPDATE public.players SET overall = 73, potential = GREATEST(potential, 91) WHERE full_name ILIKE 'Thiago Pitarch%';
UPDATE public.players SET overall = 72, potential = GREATEST(potential, 91) WHERE full_name ILIKE 'Enzo Duarte%';
UPDATE public.players SET overall = 72, potential = GREATEST(potential, 90) WHERE full_name ILIKE 'Quentin Ndjantou%';
UPDATE public.players SET overall = 72, potential = GREATEST(potential, 91) WHERE full_name ILIKE 'Ifeanyi Ndukwe%';
UPDATE public.players SET overall = 72, potential = GREATEST(potential, 90) WHERE full_name ILIKE 'Gabriel Mec%';

-- ----------------------------------------------------------------------------
-- 5. SINCRONIZA TODAS AS CARREIRAS ATIVAS (`save_players`) COM OS NOVOS OVERALLS
-- ----------------------------------------------------------------------------
UPDATE public.save_players sp
SET
  current_overall = p.overall,
  current_potential = p.potential
FROM public.players p
WHERE sp.player_id = p.id
  AND (sp.current_overall <> p.overall OR sp.current_potential <> p.potential);

COMMIT;
