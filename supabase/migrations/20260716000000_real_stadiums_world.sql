-- =====================================================================
-- ONZE MANAGER — ESTÁDIOS REAIS E CAPACIDADES OFICIAIS (756 CLUBES)
-- =====================================================================
-- Preenche nomes reais oficiais e capacidades dos estádios das ligas
-- mundiais (Itália, Alemanha, França, Portugal, Holanda, Argentina,
-- México, EUA, Arábia Saudita, Colômbia, Uruguai, Chile, Japão, Brasil
-- e clubes continentais).
-- =====================================================================

BEGIN;

-- BRASIL (Principais arenas oficiais)
UPDATE public.clubs SET stadium_name = 'Neo Química Arena', stadium_capacity = 49205 WHERE name = 'Corinthians';
UPDATE public.clubs SET stadium_name = 'Allianz Parque', stadium_capacity = 43713 WHERE name = 'Palmeiras';
UPDATE public.clubs SET stadium_name = 'Morumbis', stadium_capacity = 66795 WHERE name = 'São Paulo';
UPDATE public.clubs SET stadium_name = 'Vila Belmiro', stadium_capacity = 16068 WHERE name = 'Santos';
UPDATE public.clubs SET stadium_name = 'Maracanã', stadium_capacity = 78838 WHERE name IN ('Flamengo', 'Fluminense');
UPDATE public.clubs SET stadium_name = 'Estádio Nilton Santos', stadium_capacity = 44661 WHERE name = 'Botafogo';
UPDATE public.clubs SET stadium_name = 'São Januário', stadium_capacity = 21880 WHERE name IN ('Vasco', 'Vasco da Gama');
UPDATE public.clubs SET stadium_name = 'Arena MRV', stadium_capacity = 46000 WHERE name IN ('Atlético Mineiro', 'Atlético-MG');
UPDATE public.clubs SET stadium_name = 'Mineirão', stadium_capacity = 61927 WHERE name = 'Cruzeiro';
UPDATE public.clubs SET stadium_name = 'Arena do Grêmio', stadium_capacity = 55662 WHERE name = 'Grêmio';
UPDATE public.clubs SET stadium_name = 'Estádio Beira-Rio', stadium_capacity = 50842 WHERE name = 'Internacional';
UPDATE public.clubs SET stadium_name = 'Arena Fonte Nova', stadium_capacity = 47915 WHERE name = 'Bahia';
UPDATE public.clubs SET stadium_name = 'Arena Castelão', stadium_capacity = 63903 WHERE name IN ('Fortaleza', 'Ceará');
UPDATE public.clubs SET stadium_name = 'Estádio Nabi Abi Chedid', stadium_capacity = 15010 WHERE name IN ('Red Bull Bragantino', 'RB Bragantino');

-- ITÁLIA (Serie A & B)
UPDATE public.clubs SET stadium_name = 'San Siro (Giuseppe Meazza)', stadium_capacity = 75817 WHERE name IN ('Inter Milan', 'AC Milan');
UPDATE public.clubs SET stadium_name = 'Allianz Stadium', stadium_capacity = 41507 WHERE name = 'Juventus';
UPDATE public.clubs SET stadium_name = 'Stadio Diego Armando Maradona', stadium_capacity = 54726 WHERE name = 'Napoli';
UPDATE public.clubs SET stadium_name = 'Stadio Olimpico', stadium_capacity = 70634 WHERE name IN ('AS Roma', 'Lazio');
UPDATE public.clubs SET stadium_name = 'Gewiss Stadium', stadium_capacity = 24950 WHERE name = 'Atalanta';
UPDATE public.clubs SET stadium_name = 'Stadio Artemio Franchi', stadium_capacity = 43147 WHERE name = 'Fiorentina';
UPDATE public.clubs SET stadium_name = 'Stadio Renato Dall''Ara', stadium_capacity = 36532 WHERE name = 'Bologna';
UPDATE public.clubs SET stadium_name = 'Stadio Olimpico Grande Torino', stadium_capacity = 28177 WHERE name = 'Torino';
UPDATE public.clubs SET stadium_name = 'Bluenergy Stadium', stadium_capacity = 25132 WHERE name = 'Udinese';
UPDATE public.clubs SET stadium_name = 'Stadio Luigi Ferraris', stadium_capacity = 33205 WHERE name IN ('Genoa', 'Sampdoria');
UPDATE public.clubs SET stadium_name = 'Unipol Domus', stadium_capacity = 16416 WHERE name = 'Cagliari';
UPDATE public.clubs SET stadium_name = 'Stadio Via del Mare', stadium_capacity = 31461 WHERE name = 'Lecce';
UPDATE public.clubs SET stadium_name = 'Stadio Ennio Tardini', stadium_capacity = 22352 WHERE name = 'Parma';
UPDATE public.clubs SET stadium_name = 'Stadio Marcantonio Bentegodi', stadium_capacity = 31713 WHERE name = 'Hellas Verona';
UPDATE public.clubs SET stadium_name = 'Stadio Giuseppe Sinigaglia', stadium_capacity = 13602 WHERE name = 'Como';
UPDATE public.clubs SET stadium_name = 'Stadio Pier Luigi Penzo', stadium_capacity = 12048 WHERE name = 'Venezia';
UPDATE public.clubs SET stadium_name = 'Stadio Carlo Castellani', stadium_capacity = 16284 WHERE name = 'Empoli';
UPDATE public.clubs SET stadium_name = 'U-Power Stadium', stadium_capacity = 17102 WHERE name = 'Monza';
UPDATE public.clubs SET stadium_name = 'Mapei Stadium', stadium_capacity = 21525 WHERE name = 'Sassuolo';
UPDATE public.clubs SET stadium_name = 'Stadio Renzo Barbera', stadium_capacity = 36365 WHERE name = 'Palermo';

-- ALEMANHA (Bundesliga 1 & 2)
UPDATE public.clubs SET stadium_name = 'Allianz Arena', stadium_capacity = 75024 WHERE name = 'Bayern Munich';
UPDATE public.clubs SET stadium_name = 'Signal Iduna Park', stadium_capacity = 81365 WHERE name = 'Borussia Dortmund';
UPDATE public.clubs SET stadium_name = 'BayArena', stadium_capacity = 30210 WHERE name = 'Bayer Leverkusen';
UPDATE public.clubs SET stadium_name = 'Red Bull Arena (Leipzig)', stadium_capacity = 47069 WHERE name = 'RB Leipzig';
UPDATE public.clubs SET stadium_name = 'Deutsche Bank Park', stadium_capacity = 58000 WHERE name = 'Eintracht Frankfurt';
UPDATE public.clubs SET stadium_name = 'MHPArena', stadium_capacity = 60058 WHERE name = 'VfB Stuttgart';
UPDATE public.clubs SET stadium_name = 'Europa-Park Stadion', stadium_capacity = 34700 WHERE name = 'SC Freiburg';
UPDATE public.clubs SET stadium_name = 'Volkswagen Arena', stadium_capacity = 28917 WHERE name = 'VfL Wolfsburg';
UPDATE public.clubs SET stadium_name = 'Borussia-Park', stadium_capacity = 54042 WHERE name = 'Borussia Mönchengladbach';
UPDATE public.clubs SET stadium_name = 'Weserstadion', stadium_capacity = 42100 WHERE name = 'Werder Bremen';
UPDATE public.clubs SET stadium_name = 'PreZero Arena', stadium_capacity = 30150 WHERE name = 'TSG Hoffenheim';
UPDATE public.clubs SET stadium_name = 'MEWA Arena', stadium_capacity = 33305 WHERE name IN ('Mainz 05', '1. FSV Mainz 05');
UPDATE public.clubs SET stadium_name = 'Stadion An der Alten Försterei', stadium_capacity = 22012 WHERE name = 'Union Berlin';
UPDATE public.clubs SET stadium_name = 'WWK Arena', stadium_capacity = 30660 WHERE name = 'FC Augsburg';
UPDATE public.clubs SET stadium_name = 'Millerntor-Stadion', stadium_capacity = 29546 WHERE name = 'FC St. Pauli';
UPDATE public.clubs SET stadium_name = 'Volksparkstadion', stadium_capacity = 57000 WHERE name IN ('Hamburger SV', 'Hamburgo');
UPDATE public.clubs SET stadium_name = 'Veltins-Arena', stadium_capacity = 62271 WHERE name = 'FC Schalke 04';
UPDATE public.clubs SET stadium_name = 'Olympiastadion Berlin', stadium_capacity = 74475 WHERE name = 'Hertha BSC';
UPDATE public.clubs SET stadium_name = 'RheinEnergieStadion', stadium_capacity = 50000 WHERE name = '1. FC Köln';

-- FRANÇA (Ligue 1 & 2)
UPDATE public.clubs SET stadium_name = 'Parc des Princes', stadium_capacity = 47929 WHERE name = 'Paris Saint-Germain';
UPDATE public.clubs SET stadium_name = 'Stade Vélodrome', stadium_capacity = 67394 WHERE name = 'Olympique de Marseille';
UPDATE public.clubs SET stadium_name = 'Stade Louis-II', stadium_capacity = 18523 WHERE name = 'AS Monaco';
UPDATE public.clubs SET stadium_name = 'Groupama Stadium', stadium_capacity = 59186 WHERE name = 'Olympique Lyonnais';
UPDATE public.clubs SET stadium_name = 'Stade Pierre-Mauroy', stadium_capacity = 50186 WHERE name = 'Lille OSC';
UPDATE public.clubs SET stadium_name = 'Allianz Riviera', stadium_capacity = 36178 WHERE name = 'OGC Nice';
UPDATE public.clubs SET stadium_name = 'Stade Bollaert-Delelis', stadium_capacity = 38223 WHERE name = 'RC Lens';
UPDATE public.clubs SET stadium_name = 'Roazhon Park', stadium_capacity = 29778 WHERE name = 'Stade Rennais';
UPDATE public.clubs SET stadium_name = 'Stade de la Beaujoire', stadium_capacity = 35322 WHERE name = 'FC Nantes';
UPDATE public.clubs SET stadium_name = 'Stade de la Meinau', stadium_capacity = 26109 WHERE name = 'RC Strasbourg';
UPDATE public.clubs SET stadium_name = 'Stadium de Toulouse', stadium_capacity = 33150 WHERE name = 'Toulouse FC';
UPDATE public.clubs SET stadium_name = 'Stade Geoffroy-Guichard', stadium_capacity = 41965 WHERE name = 'AS Saint-Étienne';

-- PORTUGAL & PAÍSES BAIXOS
UPDATE public.clubs SET stadium_name = 'Estádio da Luz', stadium_capacity = 64642 WHERE name = 'Benfica';
UPDATE public.clubs SET stadium_name = 'Estádio José Alvalade', stadium_capacity = 50095 WHERE name = 'Sporting CP';
UPDATE public.clubs SET stadium_name = 'Estádio do Dragão', stadium_capacity = 50033 WHERE name = 'FC Porto';
UPDATE public.clubs SET stadium_name = 'Estádio Municipal de Braga', stadium_capacity = 30286 WHERE name = 'SC Braga';
UPDATE public.clubs SET stadium_name = 'Estádio D. Afonso Henriques', stadium_capacity = 30029 WHERE name = 'Vitória SC';
UPDATE public.clubs SET stadium_name = 'Johan Cruyff Arena', stadium_capacity = 55865 WHERE name = 'Ajax';
UPDATE public.clubs SET stadium_name = 'Philips Stadion', stadium_capacity = 35000 WHERE name = 'PSV Eindhoven';
UPDATE public.clubs SET stadium_name = 'De Kuip', stadium_capacity = 47500 WHERE name = 'Feyenoord';
UPDATE public.clubs SET stadium_name = 'AFAS Stadion', stadium_capacity = 19478 WHERE name = 'AZ Alkmaar';
UPDATE public.clubs SET stadium_name = 'De Grolsch Veste', stadium_capacity = 30205 WHERE name = 'FC Twente';

-- ARGENTINA, MÉXICO, EUA, ARÁBIA SAUDITA, COLÔMBIA, URUGUAI, CHILE, JAPÃO
UPDATE public.clubs SET stadium_name = 'Estadio Mâs Monumental', stadium_capacity = 84567 WHERE name = 'River Plate';
UPDATE public.clubs SET stadium_name = 'La Bombonera', stadium_capacity = 54000 WHERE name = 'Boca Juniors';
UPDATE public.clubs SET stadium_name = 'El Cilindro de Avellaneda', stadium_capacity = 55880 WHERE name = 'Racing Club';
UPDATE public.clubs SET stadium_name = 'Estadio Libertadores de América', stadium_capacity = 42069 WHERE name = 'Independiente';
UPDATE public.clubs SET stadium_name = 'Nuevo Gasómetro', stadium_capacity = 47964 WHERE name = 'San Lorenzo';
UPDATE public.clubs SET stadium_name = 'Estadio José Amalfitani', stadium_capacity = 49540 WHERE name = 'Vélez Sarsfield';
UPDATE public.clubs SET stadium_name = 'Estadio UNO Jorge Luis Hirschi', stadium_capacity = 32530 WHERE name = 'Estudiantes';
UPDATE public.clubs SET stadium_name = 'Estadio Azteca', stadium_capacity = 87523 WHERE name IN ('Club América', 'Cruz Azul');
UPDATE public.clubs SET stadium_name = 'Estadio BBVA', stadium_capacity = 53500 WHERE name = 'Monterrey';
UPDATE public.clubs SET stadium_name = 'Estadio Universitario (El Volcán)', stadium_capacity = 41886 WHERE name = 'Tigres UANL';
UPDATE public.clubs SET stadium_name = 'Estadio Akron', stadium_capacity = 46232 WHERE name = 'CD Guadalajara';
UPDATE public.clubs SET stadium_name = 'Chase Stadium', stadium_capacity = 21550 WHERE name = 'Inter Miami';
UPDATE public.clubs SET stadium_name = 'BMO Stadium', stadium_capacity = 22000 WHERE name = 'Los Angeles FC';
UPDATE public.clubs SET stadium_name = 'Dignity Health Sports Park', stadium_capacity = 27000 WHERE name = 'LA Galaxy';
UPDATE public.clubs SET stadium_name = 'Lumen Field', stadium_capacity = 68740 WHERE name = 'Seattle Sounders';
UPDATE public.clubs SET stadium_name = 'Mercedes-Benz Stadium', stadium_capacity = 71000 WHERE name = 'Atlanta United';
UPDATE public.clubs SET stadium_name = 'Kingdom Arena', stadium_capacity = 26000 WHERE name = 'Al-Hilal';
UPDATE public.clubs SET stadium_name = 'Al-Awwal Park', stadium_capacity = 25000 WHERE name = 'Al-Nassr';
UPDATE public.clubs SET stadium_name = 'King Abdullah Sports City', stadium_capacity = 62345 WHERE name IN ('Al-Ittihad', 'Al-Ahli');
UPDATE public.clubs SET stadium_name = 'Estadio Atanasio Girardot', stadium_capacity = 44863 WHERE name IN ('Atlético Nacional', 'Independiente Medellín');
UPDATE public.clubs SET stadium_name = 'Estadio El Campín', stadium_capacity = 39000 WHERE name IN ('Millonarios', 'Independiente Santa Fe');
UPDATE public.clubs SET stadium_name = 'Estadio Metropolitano Roberto Meléndez', stadium_capacity = 46692 WHERE name = 'Junior de Barranquilla';
UPDATE public.clubs SET stadium_name = 'Gran Parque Central', stadium_capacity = 34000 WHERE name = 'Nacional';
UPDATE public.clubs SET stadium_name = 'Estadio Campeón del Siglo', stadium_capacity = 40700 WHERE name = 'Peñarol';
UPDATE public.clubs SET stadium_name = 'Estadio Monumental David Arellano', stadium_capacity = 43667 WHERE name = 'Colo-Colo';
UPDATE public.clubs SET stadium_name = 'Estadio Nacional Julio Martínez Prádanos', stadium_capacity = 48665 WHERE name = 'Universidad de Chile';
UPDATE public.clubs SET stadium_name = 'Saitama Stadium 2002', stadium_capacity = 63700 WHERE name = 'Urawa Red Diamonds';
UPDATE public.clubs SET stadium_name = 'Noevir Stadium Kobe', stadium_capacity = 30132 WHERE name = 'Vissel Kobe';
UPDATE public.clubs SET stadium_name = 'Nissan Stadium', stadium_capacity = 72327 WHERE name = 'Yokohama F. Marinos';
UPDATE public.clubs SET stadium_name = 'Panasonic Stadium Suita', stadium_capacity = 39694 WHERE name = 'Gamba Osaka';
UPDATE public.clubs SET stadium_name = 'Kashima Soccer Stadium', stadium_capacity = 40728 WHERE name = 'Kashima Antlers';

-- Fallback limpo para qualquer clube menor que ainda estivesse com stadium_name NULL
UPDATE public.clubs
SET stadium_name = 'Arena ' || name,
    stadium_capacity = COALESCE(NULLIF(stadium_capacity, 0), 14000)
WHERE stadium_name IS NULL OR TRIM(stadium_name) = '';

COMMIT;
