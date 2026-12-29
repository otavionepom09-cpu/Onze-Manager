/**
 * Catálogo Oficial de Seleções Nacionais (Masculino & Feminino) + Torneios de Seleções 2026.
 * Permite comando simultâneo de Clube + Seleção Nacional.
 */

export type GenderCategory = 'MEN' | 'WOMEN'

export interface NationalTeamInfo {
  code: string
  name: string
  confederation: 'CONMEBOL' | 'UEFA' | 'CONCACAF' | 'AFC'
  menRep: number
  womenRep: number
  minManagerRep: number
}

export interface NationalTournament {
  id: string
  slug: string
  name: string
  gender: GenderCategory
  confederation: 'WORLD' | 'CONMEBOL' | 'UEFA'
  reputation: number
  rounds: ('Oitavas de Final' | 'Quartas de Final' | 'Semifinal' | 'Grande Final')[]
  description: string
}

export interface WomenStarPlayer {
  id: string
  name: string
  pos: string
  age: number
  ovr: number
}

export const NATIONAL_TEAMS: NationalTeamInfo[] = [
  { code: 'BRA', name: 'Brasil', confederation: 'CONMEBOL', menRep: 93, womenRep: 91, minManagerRep: 15 },
  { code: 'ARG', name: 'Argentina', confederation: 'CONMEBOL', menRep: 95, womenRep: 78, minManagerRep: 20 },
  { code: 'ESP', name: 'Espanha', confederation: 'UEFA', menRep: 94, womenRep: 96, minManagerRep: 20 },
  { code: 'ENG', name: 'Inglaterra', confederation: 'UEFA', menRep: 92, womenRep: 93, minManagerRep: 20 },
  { code: 'FRA', name: 'França', confederation: 'UEFA', menRep: 94, womenRep: 90, minManagerRep: 20 },
  { code: 'GER', name: 'Alemanha', confederation: 'UEFA', menRep: 90, womenRep: 91, minManagerRep: 18 },
  { code: 'ITA', name: 'Itália', confederation: 'UEFA', menRep: 87, womenRep: 84, minManagerRep: 15 },
  { code: 'POR', name: 'Portugal', confederation: 'UEFA', menRep: 90, womenRep: 81, minManagerRep: 18 },
  { code: 'NED', name: 'Países Baixos', confederation: 'UEFA', menRep: 88, womenRep: 89, minManagerRep: 15 },
  { code: 'URU', name: 'Uruguai', confederation: 'CONMEBOL', menRep: 86, womenRep: 74, minManagerRep: 12 },
  { code: 'COL', name: 'Colômbia', confederation: 'CONMEBOL', menRep: 85, womenRep: 85, minManagerRep: 12 },
  { code: 'CHI', name: 'Chile', confederation: 'CONMEBOL', menRep: 78, womenRep: 76, minManagerRep: 10 },
  { code: 'USA', name: 'Estados Unidos', confederation: 'CONCACAF', menRep: 82, womenRep: 95, minManagerRep: 12 },
  { code: 'MEX', name: 'México', confederation: 'CONCACAF', menRep: 81, womenRep: 80, minManagerRep: 10 },
  { code: 'JPN', name: 'Japão', confederation: 'AFC', menRep: 84, womenRep: 89, minManagerRep: 12 },
  { code: 'KSA', name: 'Arábia Saudita', confederation: 'AFC', menRep: 76, womenRep: 68, minManagerRep: 10 },
]

export const NATIONAL_TOURNAMENTS: NationalTournament[] = [
  {
    id: 'fifa-world-cup-men',
    slug: 'fifa-world-cup',
    name: 'Copa do Mundo da FIFA',
    gender: 'MEN',
    confederation: 'WORLD',
    reputation: 100,
    rounds: ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'O maior torneio do planeta — edição 2026 nos EUA, México e Canadá.',
  },
  {
    id: 'fifa-world-cup-women',
    slug: 'fifa-womens-world-cup',
    name: 'Copa do Mundo Feminina da FIFA',
    gender: 'WOMEN',
    confederation: 'WORLD',
    reputation: 100,
    rounds: ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'A maior competição do futebol feminino mundial.',
  },
  {
    id: 'copa-america-men',
    slug: 'copa-america',
    name: 'Copa América',
    gender: 'MEN',
    confederation: 'CONMEBOL',
    reputation: 94,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'O torneio de seleções mais antigo do mundo (CONMEBOL).',
  },
  {
    id: 'copa-america-women',
    slug: 'copa-america-feminina',
    name: 'Copa América Feminina',
    gender: 'WOMEN',
    confederation: 'CONMEBOL',
    reputation: 92,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'O título máximo das seleções sul-americanas femininas.',
  },
  {
    id: 'uefa-euro-men',
    slug: 'uefa-euro',
    name: 'UEFA Euro',
    gender: 'MEN',
    confederation: 'UEFA',
    reputation: 96,
    rounds: ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'Campeonato Europeu de Seleções da UEFA.',
  },
  {
    id: 'uefa-euro-women',
    slug: 'uefa-womens-euro',
    name: 'UEFA Euro Feminina',
    gender: 'WOMEN',
    confederation: 'UEFA',
    reputation: 94,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'Campeonato Europeu Feminino de Seleções da UEFA.',
  },
  {
    id: 'uefa-nations-league',
    slug: 'uefa-nations-league',
    name: 'UEFA Nations League',
    gender: 'MEN',
    confederation: 'UEFA',
    reputation: 90,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'Liga das Nações da UEFA entre as potências europeias.',
  },
  {
    id: 'confederations-cup',
    slug: 'copa-das-confederacoes',
    name: 'Copa das Confederações',
    gender: 'MEN',
    confederation: 'WORLD',
    reputation: 91,
    rounds: ['Semifinal', 'Grande Final'],
    description: 'Torneio dos campeões continentais da FIFA.',
  },
  {
    id: 'finalissima',
    slug: 'finalissima',
    name: 'Finalíssima (CONMEBOL × UEFA)',
    gender: 'MEN',
    confederation: 'WORLD',
    reputation: 92,
    rounds: ['Grande Final'],
    description: 'Duelo único entre o campeão da Copa América e o campeão da Euro.',
  },
]

/** Elencos reais de seleções femininas (principais estrelas mundiais de 2026) */
const REAL_WOMEN_SQUADS: Record<string, Omit<WomenStarPlayer, 'id'>[]> = {
  BRA: [
    { name: 'Lorena', pos: 'GK', age: 29, ovr: 86 },
    { name: 'Tainá', pos: 'GK', age: 30, ovr: 81 },
    { name: 'Tarciane', pos: 'CB', age: 23, ovr: 86 },
    { name: 'Rafaelle Souza', pos: 'CB', age: 34, ovr: 85 },
    { name: 'Lauren', pos: 'CB', age: 23, ovr: 82 },
    { name: 'Antônia', pos: 'RB', age: 31, ovr: 82 },
    { name: 'Tamires', pos: 'LB', age: 38, ovr: 83 },
    { name: 'Yasmim', pos: 'LB', age: 29, ovr: 83 },
    { name: 'Duda Sampaio', pos: 'CM', age: 24, ovr: 85 },
    { name: 'Angelina', pos: 'DM', age: 26, ovr: 84 },
    { name: 'Vitória Yaya', pos: 'CM', age: 24, ovr: 83 },
    { name: 'Marta', pos: 'AM', age: 40, ovr: 87 },
    { name: 'Kerolin', pos: 'RW', age: 26, ovr: 88 },
    { name: 'Gabi Portilho', pos: 'RW', age: 30, ovr: 86 },
    { name: 'Adriana', pos: 'LW', age: 29, ovr: 86 },
    { name: 'Debinha', pos: 'ST', age: 34, ovr: 86 },
    { name: 'Ludmila', pos: 'ST', age: 31, ovr: 84 },
    { name: 'Gabi Nunes', pos: 'ST', age: 29, ovr: 84 },
    { name: 'Amanda Gutierres', pos: 'ST', age: 25, ovr: 84 },
    { name: 'Priscila', pos: 'LW', age: 21, ovr: 82 },
    { name: 'Thaís Ferreira', pos: 'CB', age: 29, ovr: 81 },
    { name: 'Ary Borges', pos: 'CM', age: 26, ovr: 83 },
    { name: 'Ana Vitória', pos: 'CM', age: 26, ovr: 82 },
    { name: 'Jheniffer', pos: 'ST', age: 24, ovr: 82 },
    { name: 'Fê Palermo', pos: 'RB', age: 29, ovr: 81 },
  ],
  ESP: [
    { name: 'Cata Coll', pos: 'GK', age: 25, ovr: 88 },
    { name: 'Misa Rodríguez', pos: 'GK', age: 26, ovr: 84 },
    { name: 'Irene Paredes', pos: 'CB', age: 34, ovr: 89 },
    { name: 'Laia Aleixandri', pos: 'CB', age: 25, ovr: 86 },
    { name: 'Laia Codina', pos: 'CB', age: 26, ovr: 84 },
    { name: 'Ona Batlle', pos: 'RB', age: 26, ovr: 89 },
    { name: 'Olga Carmona', pos: 'LB', age: 25, ovr: 87 },
    { name: 'Patri Guijarro', pos: 'DM', age: 27, ovr: 90 },
    { name: 'Aitana Bonmatí', pos: 'CM', age: 28, ovr: 93 },
    { name: 'Alexia Putellas', pos: 'AM', age: 32, ovr: 91 },
    { name: 'Tere Abelleira', pos: 'CM', age: 26, ovr: 85 },
    { name: 'Vicky López', pos: 'AM', age: 19, ovr: 84 },
    { name: 'Mariona Caldentey', pos: 'LW', age: 30, ovr: 89 },
    { name: 'Salma Paralluelo', pos: 'ST', age: 22, ovr: 89 },
    { name: 'Athenea del Castillo', pos: 'RW', age: 25, ovr: 85 },
    { name: 'Jenni Hermoso', pos: 'AM', age: 35, ovr: 86 },
    { name: 'Alba Redondo', pos: 'ST', age: 29, ovr: 85 },
    { name: 'Lucía García', pos: 'RW', age: 27, ovr: 84 },
    { name: 'Claudia Pina', pos: 'LW', age: 24, ovr: 86 },
    { name: 'Jana Fernández', pos: 'RB', age: 24, ovr: 83 },
    { name: 'María Méndez', pos: 'CB', age: 25, ovr: 83 },
    { name: 'Maite Oroz', pos: 'CM', age: 28, ovr: 83 },
    { name: 'Esther González', pos: 'ST', age: 33, ovr: 84 },
    { name: 'Eva Navarro', pos: 'RW', age: 25, ovr: 83 },
  ],
  ENG: [
    { name: 'Mary Earps', pos: 'GK', age: 33, ovr: 87 },
    { name: 'Hannah Hampton', pos: 'GK', age: 25, ovr: 86 },
    { name: 'Leah Williamson', pos: 'CB', age: 29, ovr: 89 },
    { name: 'Millie Bright', pos: 'CB', age: 32, ovr: 87 },
    { name: 'Alex Greenwood', pos: 'CB', age: 32, ovr: 87 },
    { name: 'Lucy Bronze', pos: 'RB', age: 34, ovr: 88 },
    { name: 'Niamh Charles', pos: 'LB', age: 26, ovr: 84 },
    { name: 'Keira Walsh', pos: 'DM', age: 29, ovr: 89 },
    { name: 'Georgia Stanway', pos: 'CM', age: 27, ovr: 87 },
    { name: 'Ella Toone', pos: 'AM', age: 26, ovr: 86 },
    { name: 'Grace Clinton', pos: 'CM', age: 23, ovr: 84 },
    { name: 'Lauren James', pos: 'RW', age: 24, ovr: 89 },
    { name: 'Lauren Hemp', pos: 'LW', age: 25, ovr: 89 },
    { name: 'Beth Mead', pos: 'RW', age: 31, ovr: 88 },
    { name: 'Chloe Kelly', pos: 'RW', age: 28, ovr: 86 },
    { name: 'Alessia Russo', pos: 'ST', age: 27, ovr: 88 },
    { name: 'Aggie Beever-Jones', pos: 'ST', age: 22, ovr: 83 },
    { name: 'Jess Carter', pos: 'CB', age: 28, ovr: 84 },
    { name: 'Esme Morgan', pos: 'CB', age: 25, ovr: 83 },
    { name: 'Jess Park', pos: 'AM', age: 24, ovr: 84 },
    { name: 'Fran Kirby', pos: 'AM', age: 32, ovr: 84 },
    { name: 'Maya Le Tissier', pos: 'RB', age: 24, ovr: 84 },
    { name: 'Lotte Wubben-Moy', pos: 'CB', age: 27, ovr: 83 },
    { name: 'Khiara Keating', pos: 'GK', age: 21, ovr: 82 },
  ],
  USA: [
    { name: 'Alyssa Naeher', pos: 'GK', age: 38, ovr: 87 },
    { name: 'Casey Murphy', pos: 'GK', age: 30, ovr: 84 },
    { name: 'Naomi Girma', pos: 'CB', age: 25, ovr: 91 },
    { name: 'Tierna Davidson', pos: 'CB', age: 27, ovr: 86 },
    { name: 'Emily Fox', pos: 'RB', age: 27, ovr: 87 },
    { name: 'Crystal Dunn', pos: 'LB', age: 33, ovr: 85 },
    { name: 'Jenna Nighswonger', pos: 'LB', age: 25, ovr: 84 },
    { name: 'Sam Coffey', pos: 'DM', age: 27, ovr: 86 },
    { name: 'Lindsey Horan', pos: 'CM', age: 31, ovr: 89 },
    { name: 'Rose Lavelle', pos: 'AM', age: 31, ovr: 88 },
    { name: 'Korbin Albert', pos: 'CM', age: 22, ovr: 83 },
    { name: 'Trinity Rodman', pos: 'RW', age: 24, ovr: 90 },
    { name: 'Sophia Smith', pos: 'ST', age: 25, ovr: 91 },
    { name: 'Mallory Swanson', pos: 'LW', age: 28, ovr: 90 },
    { name: 'Catarina Macario', pos: 'AM', age: 26, ovr: 87 },
    { name: 'Jaedyn Shaw', pos: 'AM', age: 21, ovr: 85 },
    { name: 'Lynn Williams', pos: 'RW', age: 33, ovr: 84 },
    { name: 'Emily Sonnett', pos: 'CB', age: 32, ovr: 85 },
    { name: 'Casey Krueger', pos: 'RB', age: 35, ovr: 83 },
    { name: 'Lily Yohannes', pos: 'CM', age: 18, ovr: 84 },
    { name: 'Alyssa Thompson', pos: 'LW', age: 21, ovr: 84 },
    { name: 'Emma Sears', pos: 'RW', age: 25, ovr: 82 },
    { name: 'Jane Campbell', pos: 'GK', age: 31, ovr: 83 },
    { name: 'Hal Hershfelt', pos: 'DM', age: 23, ovr: 82 },
  ],
}

export function getWomenSquadForCountry(countryCode: string): WomenStarPlayer[] {
  const code = countryCode.toUpperCase()
  const base = REAL_WOMEN_SQUADS[code]
  if (base) {
    return base.map((p, idx) => ({ ...p, id: `w-${code}-${idx}` }))
  }
  const team = NATIONAL_TEAMS.find((t) => t.code === code)
  const baseOvr = Math.max(70, Math.min(86, (team?.womenRep || 78) - 4))
  const positions = [
    'GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'RB', 'RB', 'LB', 'LB',
    'DM', 'DM', 'CM', 'CM', 'CM', 'AM', 'AM', 'RW', 'RW', 'LW', 'LW', 'ST', 'ST', 'ST',
  ]
  const femaleFirst = [
    'Sofia', 'Elena', 'Camila', 'Valentina', 'Lucia', 'Clara', 'Hanna', 'Lina',
    'Maya', 'Yuki', 'Sara', 'Nadia', 'Emma', 'Julia', 'Laura', 'Paula',
    'Carla', 'Ines', 'Beatriz', 'Mariana', 'Renata', 'Amina', 'Hana', 'Noa',
  ]
  const lastSuffix = [
    'Silva', 'Morales', 'Vargas', 'Keller', 'Moreau', 'Rossi', 'Sato', 'Rojas',
    'Mendes', 'Vidal', 'Castro', 'Duarte', 'Pinto', 'Navarro', 'Conti', 'Weber',
    'Tanaka', 'Benitez', 'Sosa', 'Molina', 'Reyes', 'Bauer', 'Lopes', 'Cruz',
  ]
  return positions.map((pos, idx) => ({
    id: `w-${code}-${idx}`,
    name: `${femaleFirst[idx % femaleFirst.length]} ${lastSuffix[(idx * 3 + code.charCodeAt(0)) % lastSuffix.length]}`,
    pos,
    age: 20 + ((idx * 5) % 13),
    ovr: Math.max(66, Math.min(90, baseOvr + (idx % 5) - 2)),
  }))
}
