-- ============================================================================
-- ONZE MANAGER — DESBLOQUEIO GLOBAL DE TODOS OS 16 PAÍSES JOGÁVEIS
-- Torna jogáveis Itália, Alemanha, França, Portugal, Holanda, Argentina,
-- México, EUA (MLS), Arábia Saudita, Japão, Colômbia, Uruguai e Chile,
-- cria suas Copas Nacionais oficiais e completa ligas com poucos clubes.
-- ============================================================================

BEGIN;

-- 1. Marca TODOS os 16 países e suas ligas nacionais como jogáveis
UPDATE public.countries SET is_playable = true;
UPDATE public.competitions SET is_playable = true WHERE scope = 'NATIONAL';

-- 2. Cria as Copas Nacionais oficiais dos 13 países recém-desbloqueados
INSERT INTO public.competitions (id, country_id, name, slug, type, scope, tier, reputation, is_playable) VALUES
  ('99999999-9999-4999-b999-000000000001', '11111111-1111-1111-1111-111111111105', 'Coppa Italia', 'it-coppa-italia', 'CUP', 'NATIONAL', 1, 84, true),
  ('99999999-9999-4999-b999-000000000002', '11111111-1111-1111-1111-111111111104', 'DFB-Pokal', 'de-dfb-pokal', 'CUP', 'NATIONAL', 1, 84, true),
  ('99999999-9999-4999-b999-000000000003', '11111111-1111-1111-1111-111111111106', 'Coupe de France', 'fr-coupe-de-france', 'CUP', 'NATIONAL', 1, 80, true),
  ('99999999-9999-4999-b999-000000000004', '11111111-1111-1111-1111-111111111107', 'Taça de Portugal', 'pt-taca-de-portugal', 'CUP', 'NATIONAL', 1, 76, true),
  ('99999999-9999-4999-b999-000000000005', '11111111-1111-1111-1111-111111111108', 'KNVB Beker', 'nl-knvb-beker', 'CUP', 'NATIONAL', 1, 75, true),
  ('99999999-9999-4999-b999-000000000006', '22222222-2222-2222-2222-222222222222', 'Copa Argentina', 'ar-copa-argentina', 'CUP', 'NATIONAL', 1, 76, true),
  ('99999999-9999-4999-b999-000000000007', '11111111-1111-1111-1111-111111111114', 'Copa MX', 'mx-copa-mx', 'CUP', 'NATIONAL', 1, 72, true),
  ('99999999-9999-4999-b999-000000000008', '11111111-1111-1111-1111-111111111113', 'US Open Cup', 'us-open-cup', 'CUP', 'NATIONAL', 1, 70, true),
  ('99999999-9999-4999-b999-000000000009', '11111111-1111-1111-1111-111111111116', 'King''s Cup', 'sa-kings-cup', 'CUP', 'NATIONAL', 1, 74, true),
  ('99999999-9999-4999-b999-000000000010', '11111111-1111-1111-1111-111111111115', 'Emperor''s Cup', 'jp-emperors-cup', 'CUP', 'NATIONAL', 1, 70, true),
  ('99999999-9999-4999-b999-000000000011', '11111111-1111-1111-1111-111111111110', 'Copa Colombia', 'co-copa-colombia', 'CUP', 'NATIONAL', 1, 69, true),
  ('99999999-9999-4999-b999-000000000012', '11111111-1111-1111-1111-111111111109', 'Copa AUF Uruguay', 'uy-copa-uruguay', 'CUP', 'NATIONAL', 1, 68, true),
  ('99999999-9999-4999-b999-000000000013', '11111111-1111-1111-1111-111111111112', 'Copa Chile', 'cl-copa-chile', 'CUP', 'NATIONAL', 1, 68, true)
ON CONFLICT (id) DO UPDATE SET is_playable = true;

-- 3. Completa clubes reais nas ligas com menos de 4 equipes (Chile, Colômbia, Japão, Uruguai, Arábia, México, EUA)
INSERT INTO public.clubs (id, country_id, default_competition_id, name, short_name, city, stadium_name, stadium_capacity, reputation, finance_balance) VALUES
  -- Chile (Primera División)
  ('c1000000-0000-4000-a000-000000000001', '11111111-1111-1111-1111-111111111112', '11630f2e-9fea-4ea8-a305-edeec451877d', 'Universidad de Chile', 'UCH', 'Santiago', 'Estadio Nacional', 48665, 72, 12000000),
  ('c1000000-0000-4000-a000-000000000002', '11111111-1111-1111-1111-111111111112', '11630f2e-9fea-4ea8-a305-edeec451877d', 'Universidad Católica', 'UCA', 'Santiago', 'Claro Arena', 20000, 71, 11000000),
  ('c1000000-0000-4000-a000-000000000003', '11111111-1111-1111-1111-111111111112', '11630f2e-9fea-4ea8-a305-edeec451877d', 'Palestino', 'PAL', 'Santiago', 'Municipal de La Cisterna', 12000, 66, 6500000),
  -- Colômbia (Categoría Primera A)
  ('c2000000-0000-4000-a000-000000000001', '11111111-1111-1111-1111-111111111110', '0d163314-8ee2-4d7a-a61c-d170d40cad4b', 'Millonarios', 'MIL', 'Bogotá', 'El Campín', 39512, 74, 14000000),
  ('c2000000-0000-4000-a000-000000000002', '11111111-1111-1111-1111-111111111110', '0d163314-8ee2-4d7a-a61c-d170d40cad4b', 'América de Cali', 'AMC', 'Cali', 'Pascual Guerrero', 37899, 73, 12000000),
  ('c2000000-0000-4000-a000-000000000003', '11111111-1111-1111-1111-111111111110', '0d163314-8ee2-4d7a-a61c-d170d40cad4b', 'Junior Barranquilla', 'JUN', 'Barranquilla', 'Metropolitano', 46692, 73, 13000000),
  -- Japão (J1 League)
  ('c3000000-0000-4000-a000-000000000001', '11111111-1111-1111-1111-111111111115', '7cad0322-040f-406b-af02-e55dac10f865', 'Yokohama F. Marinos', 'YFM', 'Yokohama', 'Nissan Stadium', 72327, 73, 22000000),
  ('c3000000-0000-4000-a000-000000000002', '11111111-1111-1111-1111-111111111115', '7cad0322-040f-406b-af02-e55dac10f865', 'Kawasaki Frontale', 'KAW', 'Kawasaki', 'Todoroki Stadium', 26827, 73, 20000000),
  ('c3000000-0000-4000-a000-000000000003', '11111111-1111-1111-1111-111111111115', '7cad0322-040f-406b-af02-e55dac10f865', 'Urawa Red Diamonds', 'URA', 'Saitama', 'Saitama Stadium 2002', 63700, 74, 24000000),
  -- Uruguai (Primera División)
  ('c4000000-0000-4000-a000-000000000001', '11111111-1111-1111-1111-111111111109', '239fc07d-4c28-4377-affc-67f2e4b3e979', 'Defensor Sporting', 'DEF', 'Montevideo', 'Luis Franzini', 18000, 68, 7000000),
  ('c4000000-0000-4000-a000-000000000002', '11111111-1111-1111-1111-111111111109', '239fc07d-4c28-4377-affc-67f2e4b3e979', 'Liverpool Montevideo', 'LIV', 'Montevideo', 'Belvedere', 8500, 67, 6500000),
  -- Arábia Saudita (Saudi Pro League)
  ('c5000000-0000-4000-a000-000000000001', '11111111-1111-1111-1111-111111111116', '3bb352a7-8612-4a9e-a3b0-3bd4ba6845ad', 'Al-Ahli Saudi', 'AHL', 'Jeddah', 'King Abdullah Sports City', 62345, 79, 85000000),
  -- México (Liga MX)
  ('c6000000-0000-4000-a000-000000000001', '11111111-1111-1111-1111-111111111114', '0c37d0d8-b3d2-4c69-ad2d-e674c1c4087a', 'Cruz Azul', 'CAZ', 'Ciudad de México', 'Estadio Ciudad de los Deportes', 36681, 76, 30000000),
  ('c6000000-0000-4000-a000-000000000002', '11111111-1111-1111-1111-111111111114', '0c37d0d8-b3d2-4c69-ad2d-e674c1c4087a', 'Chivas Guadalajara', 'GDL', 'Guadalajara', 'Estadio Akron', 49850, 75, 28000000),
  -- EUA (MLS)
  ('c7000000-0000-4000-a000-000000000001', '11111111-1111-1111-1111-111111111113', '76d0fc05-35fd-4f98-ad7b-1c4bb85e60cb', 'LA Galaxy', 'LAG', 'Los Angeles', 'Dignity Health Sports Park', 27000, 75, 32000000),
  ('c7000000-0000-4000-a000-000000000002', '11111111-1111-1111-1111-111111111113', '76d0fc05-35fd-4f98-ad7b-1c4bb85e60cb', 'Columbus Crew', 'CLB', 'Columbus', 'Lower.com Field', 20371, 74, 24000000)
ON CONFLICT (id) DO NOTHING;

COMMIT;
