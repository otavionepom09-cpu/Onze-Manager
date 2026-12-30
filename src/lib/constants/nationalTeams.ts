/**
 * Catálogo Oficial de 91 Seleções Nacionais FIFA (6 Confederações — Masculino & Feminino)
 * + Todos os Torneios Internacionais (Copa do Mundo 2026, Copa América, Euro, Nations League,
 * Copa Africana de Nações, Copa da Ásia, Copa Ouro, Copa da OFC, Confederações e Finalíssima).
 */

import { REAL_MEN_NATIONAL_SQUADS } from './nationalSquadsData'

export type GenderCategory = 'MEN' | 'WOMEN'
export type Confederation = 'CONMEBOL' | 'UEFA' | 'CAF' | 'CONCACAF' | 'AFC' | 'OFC'

export interface NationalTeamInfo {
  code: string
  name: string
  confederation: Confederation
  menRep: number
  womenRep: number
  minManagerRep: number
}

export interface NationalTournament {
  id: string
  slug: string
  name: string
  gender: GenderCategory
  confederation: 'WORLD' | Confederation
  reputation: number
  baseYear: number      // Ex: 2026 para Copa do Mundo (2026, 2030, 2034...)
  intervalYears: number // Ex: 4 (quadrienal) ou 2 (bienal)
  startMM: number
  startDD: number
  endMM: number
  endDD: number
  rounds: ('Oitavas de Final' | 'Quartas de Final' | 'Semifinal' | 'Grande Final')[]
  description: string
}

export interface TournamentScheduleStatus {
  canPlayNow: boolean
  isEditionYear: boolean
  nextEditionYear: number
  nextStartFormatted: string
  periodLabel: string
  statusText: string
}

export function getTournamentScheduleStatus(
  t: NationalTournament,
  currentDateISO = '2026-01-01',
  alreadyPlayedInYear = false
): TournamentScheduleStatus {
  const [yStr, mStr, dStr] = currentDateISO.split('-')
  const year = Number(yStr) || 2026
  const month = Number(mStr) || 1
  const day = Number(dStr) || 1
  const currMs = Date.UTC(year, month - 1, day)

  const periodLabel = t.intervalYears === 4 ? 'A cada 4 anos' : `A cada ${t.intervalYears} anos`

  // Encontra o próximo ano oficial >= year
  let nextYear = t.baseYear
  while (nextYear < year) nextYear += t.intervalYears

  const isEditionYear = nextYear === year
  const startMs = Date.UTC(nextYear, t.startMM - 1, t.startDD)
  const endMs = Date.UTC(nextYear, t.endMM - 1, t.endDD)

  const fmt = (y: number, m: number, d: number) =>
    `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`

  if (isEditionYear && !alreadyPlayedInYear && currMs >= startMs && currMs <= endMs) {
    return {
      canPlayNow: true,
      isEditionYear: true,
      nextEditionYear: nextYear,
      nextStartFormatted: fmt(nextYear, t.startMM, t.startDD),
      periodLabel,
      statusText: `Aberto agora (${fmt(nextYear, t.startMM, t.startDD)} – ${fmt(nextYear, t.endMM, t.endDD)})`,
    }
  }

  // Se já passou da data final deste ano ou já foi disputado este ano, aponta para a próxima edição
  const upcomingYear =
    !isEditionYear || alreadyPlayedInYear || currMs > endMs
      ? isEditionYear
        ? nextYear + t.intervalYears
        : nextYear
      : nextYear

  const upcomingFormatted = fmt(upcomingYear, t.startMM, t.startDD)

  return {
    canPlayNow: false,
    isEditionYear: upcomingYear === year,
    nextEditionYear: upcomingYear,
    nextStartFormatted: upcomingFormatted,
    periodLabel,
    statusText: alreadyPlayedInYear
      ? `Edição ${year} concluída • Próxima em ${upcomingFormatted}`
      : `Próxima edição: ${upcomingFormatted}`,
  }
}

export interface NationalStarPlayer {
  id: string
  name: string
  pos: string
  age: number
  ovr: number
}

export const NATIONAL_TEAMS: NationalTeamInfo[] = [
  // CONMEBOL (10/10)
  { code: 'ARG', name: 'Argentina', confederation: 'CONMEBOL', menRep: 95, womenRep: 78, minManagerRep: 55 },
  { code: 'BRA', name: 'Brasil', confederation: 'CONMEBOL', menRep: 93, womenRep: 91, minManagerRep: 50 },
  { code: 'URU', name: 'Uruguai', confederation: 'CONMEBOL', menRep: 86, womenRep: 74, minManagerRep: 35 },
  { code: 'COL', name: 'Colômbia', confederation: 'CONMEBOL', menRep: 85, womenRep: 85, minManagerRep: 35 },
  { code: 'ECU', name: 'Equador', confederation: 'CONMEBOL', menRep: 82, womenRep: 73, minManagerRep: 25 },
  { code: 'PAR', name: 'Paraguai', confederation: 'CONMEBOL', menRep: 78, womenRep: 74, minManagerRep: 18 },
  { code: 'CHI', name: 'Chile', confederation: 'CONMEBOL', menRep: 78, womenRep: 76, minManagerRep: 18 },
  { code: 'PER', name: 'Peru', confederation: 'CONMEBOL', menRep: 76, womenRep: 70, minManagerRep: 15 },
  { code: 'VEN', name: 'Venezuela', confederation: 'CONMEBOL', menRep: 76, womenRep: 74, minManagerRep: 15 },
  { code: 'BOL', name: 'Bolívia', confederation: 'CONMEBOL', menRep: 71, womenRep: 66, minManagerRep: 5 },

  // UEFA (36)
  { code: 'ESP', name: 'Espanha', confederation: 'UEFA', menRep: 94, womenRep: 96, minManagerRep: 55 },
  { code: 'FRA', name: 'França', confederation: 'UEFA', menRep: 94, womenRep: 90, minManagerRep: 55 },
  { code: 'ENG', name: 'Inglaterra', confederation: 'UEFA', menRep: 92, womenRep: 93, minManagerRep: 50 },
  { code: 'GER', name: 'Alemanha', confederation: 'UEFA', menRep: 90, womenRep: 91, minManagerRep: 48 },
  { code: 'POR', name: 'Portugal', confederation: 'UEFA', menRep: 90, womenRep: 82, minManagerRep: 45 },
  { code: 'NED', name: 'Países Baixos', confederation: 'UEFA', menRep: 88, womenRep: 89, minManagerRep: 42 },
  { code: 'ITA', name: 'Itália', confederation: 'UEFA', menRep: 87, womenRep: 85, minManagerRep: 40 },
  { code: 'BEL', name: 'Bélgica', confederation: 'UEFA', menRep: 86, womenRep: 82, minManagerRep: 35 },
  { code: 'CRO', name: 'Croácia', confederation: 'UEFA', menRep: 85, womenRep: 74, minManagerRep: 32 },
  { code: 'SUI', name: 'Suíça', confederation: 'UEFA', menRep: 83, womenRep: 82, minManagerRep: 28 },
  { code: 'AUT', name: 'Áustria', confederation: 'UEFA', menRep: 82, womenRep: 81, minManagerRep: 25 },
  { code: 'DEN', name: 'Dinamarca', confederation: 'UEFA', menRep: 82, womenRep: 84, minManagerRep: 25 },
  { code: 'NOR', name: 'Noruega', confederation: 'UEFA', menRep: 82, womenRep: 85, minManagerRep: 25 },
  { code: 'TUR', name: 'Turquia', confederation: 'UEFA', menRep: 82, womenRep: 72, minManagerRep: 24 },
  { code: 'SWE', name: 'Suécia', confederation: 'UEFA', menRep: 81, womenRep: 90, minManagerRep: 24 },
  { code: 'UKR', name: 'Ucrânia', confederation: 'UEFA', menRep: 81, womenRep: 75, minManagerRep: 22 },
  { code: 'SRB', name: 'Sérvia', confederation: 'UEFA', menRep: 81, womenRep: 74, minManagerRep: 22 },
  { code: 'POL', name: 'Polônia', confederation: 'UEFA', menRep: 80, womenRep: 76, minManagerRep: 20 },
  { code: 'CZE', name: 'República Tcheca', confederation: 'UEFA', menRep: 79, womenRep: 77, minManagerRep: 18 },
  { code: 'HUN', name: 'Hungria', confederation: 'UEFA', menRep: 79, womenRep: 72, minManagerRep: 18 },
  { code: 'GRE', name: 'Grécia', confederation: 'UEFA', menRep: 79, womenRep: 71, minManagerRep: 18 },
  { code: 'SCO', name: 'Escócia', confederation: 'UEFA', menRep: 79, womenRep: 78, minManagerRep: 18 },
  { code: 'SVK', name: 'Eslováquia', confederation: 'UEFA', menRep: 78, womenRep: 71, minManagerRep: 15 },
  { code: 'SVN', name: 'Eslovênia', confederation: 'UEFA', menRep: 78, womenRep: 72, minManagerRep: 15 },
  { code: 'ROU', name: 'Romênia', confederation: 'UEFA', menRep: 77, womenRep: 71, minManagerRep: 15 },
  { code: 'WAL', name: 'País de Gales', confederation: 'UEFA', menRep: 77, womenRep: 76, minManagerRep: 14 },
  { code: 'GEO', name: 'Geórgia', confederation: 'UEFA', menRep: 77, womenRep: 66, minManagerRep: 12 },
  { code: 'IRL', name: 'Irlanda', confederation: 'UEFA', menRep: 76, womenRep: 78, minManagerRep: 12 },
  { code: 'ALB', name: 'Albânia', confederation: 'UEFA', menRep: 76, womenRep: 67, minManagerRep: 10 },
  { code: 'BIH', name: 'Bósnia e Herzegovina', confederation: 'UEFA', menRep: 75, womenRep: 68, minManagerRep: 10 },
  { code: 'FIN', name: 'Finlândia', confederation: 'UEFA', menRep: 74, womenRep: 77, minManagerRep: 8 },
  { code: 'ISL', name: 'Islândia', confederation: 'UEFA', menRep: 74, womenRep: 81, minManagerRep: 8 },
  { code: 'MKD', name: 'Macedônia do Norte', confederation: 'UEFA', menRep: 74, womenRep: 64, minManagerRep: 5 },
  { code: 'KOS', name: 'Kosovo', confederation: 'UEFA', menRep: 74, womenRep: 65, minManagerRep: 5 },
  { code: 'NIR', name: 'Irlanda do Norte', confederation: 'UEFA', menRep: 73, womenRep: 71, minManagerRep: 5 },
  { code: 'MNE', name: 'Montenegro', confederation: 'UEFA', menRep: 73, womenRep: 65, minManagerRep: 5 },

  // CAF — África (20)
  { code: 'MAR', name: 'Marrocos', confederation: 'CAF', menRep: 85, womenRep: 78, minManagerRep: 32 },
  { code: 'SEN', name: 'Senegal', confederation: 'CAF', menRep: 84, womenRep: 72, minManagerRep: 30 },
  { code: 'NGA', name: 'Nigéria', confederation: 'CAF', menRep: 84, womenRep: 82, minManagerRep: 28 },
  { code: 'CIV', name: 'Costa do Marfim', confederation: 'CAF', menRep: 83, womenRep: 71, minManagerRep: 26 },
  { code: 'EGY', name: 'Egito', confederation: 'CAF', menRep: 82, womenRep: 68, minManagerRep: 24 },
  { code: 'ALG', name: 'Argélia', confederation: 'CAF', menRep: 81, womenRep: 70, minManagerRep: 22 },
  { code: 'CMR', name: 'Camarões', confederation: 'CAF', menRep: 80, womenRep: 75, minManagerRep: 20 },
  { code: 'GHA', name: 'Gana', confederation: 'CAF', menRep: 79, womenRep: 74, minManagerRep: 18 },
  { code: 'MLI', name: 'Mali', confederation: 'CAF', menRep: 79, womenRep: 70, minManagerRep: 15 },
  { code: 'TUN', name: 'Tunísia', confederation: 'CAF', menRep: 78, womenRep: 69, minManagerRep: 15 },
  { code: 'COD', name: 'RD Congo', confederation: 'CAF', menRep: 78, womenRep: 70, minManagerRep: 5 },
  { code: 'RSA', name: 'África do Sul', confederation: 'CAF', menRep: 76, womenRep: 78, minManagerRep: 5 },
  { code: 'BFA', name: 'Burkina Faso', confederation: 'CAF', menRep: 76, womenRep: 66, minManagerRep: 5 },
  { code: 'GUI', name: 'Guiné', confederation: 'CAF', menRep: 76, womenRep: 66, minManagerRep: 5 },
  { code: 'CPV', name: 'Cabo Verde', confederation: 'CAF', menRep: 74, womenRep: 65, minManagerRep: 5 },
  { code: 'ANG', name: 'Angola', confederation: 'CAF', menRep: 74, womenRep: 65, minManagerRep: 5 },
  { code: 'GAB', name: 'Gabão', confederation: 'CAF', menRep: 74, womenRep: 64, minManagerRep: 5 },
  { code: 'ZAM', name: 'Zâmbia', confederation: 'CAF', menRep: 73, womenRep: 77, minManagerRep: 5 },
  { code: 'UGA', name: 'Uganda', confederation: 'CAF', menRep: 71, womenRep: 65, minManagerRep: 5 },
  { code: 'MOZ', name: 'Moçambique', confederation: 'CAF', menRep: 70, womenRep: 64, minManagerRep: 5 },

  // CONCACAF (12)
  { code: 'USA', name: 'Estados Unidos', confederation: 'CONCACAF', menRep: 82, womenRep: 95, minManagerRep: 28 },
  { code: 'MEX', name: 'México', confederation: 'CONCACAF', menRep: 81, womenRep: 81, minManagerRep: 25 },
  { code: 'CAN', name: 'Canadá', confederation: 'CONCACAF', menRep: 81, womenRep: 89, minManagerRep: 22 },
  { code: 'JAM', name: 'Jamaica', confederation: 'CONCACAF', menRep: 76, womenRep: 77, minManagerRep: 10 },
  { code: 'PAN', name: 'Panamá', confederation: 'CONCACAF', menRep: 75, womenRep: 72, minManagerRep: 8 },
  { code: 'CRC', name: 'Costa Rica', confederation: 'CONCACAF', menRep: 75, womenRep: 74, minManagerRep: 8 },
  { code: 'HON', name: 'Honduras', confederation: 'CONCACAF', menRep: 72, womenRep: 66, minManagerRep: 5 },
  { code: 'HAI', name: 'Haiti', confederation: 'CONCACAF', menRep: 71, womenRep: 73, minManagerRep: 5 },
  { code: 'CUW', name: 'Curaçao', confederation: 'CONCACAF', menRep: 71, womenRep: 64, minManagerRep: 5 },
  { code: 'GUA', name: 'Guatemala', confederation: 'CONCACAF', menRep: 70, womenRep: 66, minManagerRep: 5 },
  { code: 'SLV', name: 'El Salvador', confederation: 'CONCACAF', menRep: 69, womenRep: 65, minManagerRep: 5 },
  { code: 'TRI', name: 'Trinidad e Tobago', confederation: 'CONCACAF', menRep: 69, womenRep: 67, minManagerRep: 5 },

  // AFC — Ásia (12)
  { code: 'JPN', name: 'Japão', confederation: 'AFC', menRep: 84, womenRep: 89, minManagerRep: 28 },
  { code: 'KOR', name: 'Coreia do Sul', confederation: 'AFC', menRep: 83, womenRep: 81, minManagerRep: 26 },
  { code: 'IRN', name: 'Irã', confederation: 'AFC', menRep: 80, womenRep: 68, minManagerRep: 20 },
  { code: 'AUS', name: 'Austrália', confederation: 'AFC', menRep: 80, womenRep: 87, minManagerRep: 20 },
  { code: 'KSA', name: 'Arábia Saudita', confederation: 'AFC', menRep: 76, womenRep: 66, minManagerRep: 12 },
  { code: 'UZB', name: 'Uzbequistão', confederation: 'AFC', menRep: 76, womenRep: 71, minManagerRep: 10 },
  { code: 'QAT', name: 'Catar', confederation: 'AFC', menRep: 75, womenRep: 64, minManagerRep: 10 },
  { code: 'IRQ', name: 'Iraque', confederation: 'AFC', menRep: 74, womenRep: 64, minManagerRep: 8 },
  { code: 'JOR', name: 'Jordânia', confederation: 'AFC', menRep: 74, womenRep: 68, minManagerRep: 8 },
  { code: 'IDN', name: 'Indonésia', confederation: 'AFC', menRep: 73, womenRep: 65, minManagerRep: 5 },
  { code: 'CHN', name: 'China', confederation: 'AFC', menRep: 72, womenRep: 80, minManagerRep: 5 },
  { code: 'THA', name: 'Tailândia', confederation: 'AFC', menRep: 70, womenRep: 72, minManagerRep: 5 },

  // OFC — Oceania (1 principal com elenco 100% real Transfermarkt)
  { code: 'NZL', name: 'Nova Zelândia', confederation: 'OFC', menRep: 74, womenRep: 78, minManagerRep: 5 },
]

export const NATIONAL_TOURNAMENTS: NationalTournament[] = [
  // MUNDIAIS FIFA
  {
    id: 'fifa-world-cup-men',
    slug: 'fifa-world-cup',
    name: 'Copa do Mundo da FIFA',
    gender: 'MEN',
    confederation: 'WORLD',
    reputation: 100,
    baseYear: 2026,
    intervalYears: 4,
    startMM: 6,
    startDD: 11,
    endMM: 7,
    endDD: 19,
    rounds: ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2026, 2030, 2034...) — Junho/Julho.',
  },
  {
    id: 'fifa-world-cup-women',
    slug: 'fifa-womens-world-cup',
    name: 'Copa do Mundo Feminina da FIFA',
    gender: 'WOMEN',
    confederation: 'WORLD',
    reputation: 100,
    baseYear: 2027,
    intervalYears: 4,
    startMM: 6,
    startDD: 24,
    endMM: 7,
    endDD: 25,
    rounds: ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2027, 2031, 2035...) — Junho/Julho.',
  },
  {
    id: 'confederations-cup',
    slug: 'copa-das-confederacoes',
    name: 'Copa das Confederações',
    gender: 'MEN',
    confederation: 'WORLD',
    reputation: 91,
    baseYear: 2029,
    intervalYears: 4,
    startMM: 6,
    startDD: 14,
    endMM: 6,
    endDD: 30,
    rounds: ['Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos, 1 ano antes da Copa (2029, 2033...) — Junho.',
  },
  {
    id: 'finalissima',
    slug: 'finalissima',
    name: 'Finalíssima (CONMEBOL × UEFA)',
    gender: 'MEN',
    confederation: 'WORLD',
    reputation: 92,
    baseYear: 2026,
    intervalYears: 4,
    startMM: 3,
    startDD: 20,
    endMM: 3,
    endDD: 31,
    rounds: ['Grande Final'],
    description: 'De 4 em 4 anos (2026, 2030, 2034...) — Março.',
  },
  {
    id: 'finalissima-women',
    slug: 'finalissima-feminina',
    name: 'Finalíssima Feminina (CONMEBOL × UEFA)',
    gender: 'WOMEN',
    confederation: 'WORLD',
    reputation: 92,
    baseYear: 2026,
    intervalYears: 4,
    startMM: 4,
    startDD: 1,
    endMM: 4,
    endDD: 15,
    rounds: ['Grande Final'],
    description: 'De 4 em 4 anos (2026, 2030, 2034...) — Abril.',
  },

  // CONMEBOL
  {
    id: 'copa-america-men',
    slug: 'copa-america',
    name: 'Copa América',
    gender: 'MEN',
    confederation: 'CONMEBOL',
    reputation: 94,
    baseYear: 2028,
    intervalYears: 4,
    startMM: 6,
    startDD: 15,
    endMM: 7,
    endDD: 14,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2028, 2032, 2036...) — Junho/Julho.',
  },
  {
    id: 'copa-america-women',
    slug: 'copa-america-feminina',
    name: 'Copa América Feminina',
    gender: 'WOMEN',
    confederation: 'CONMEBOL',
    reputation: 92,
    baseYear: 2026,
    intervalYears: 4,
    startMM: 7,
    startDD: 10,
    endMM: 8,
    endDD: 2,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2026, 2030, 2034...) — Julho.',
  },

  // UEFA
  {
    id: 'uefa-euro-men',
    slug: 'uefa-euro',
    name: 'UEFA Euro',
    gender: 'MEN',
    confederation: 'UEFA',
    reputation: 96,
    baseYear: 2028,
    intervalYears: 4,
    startMM: 6,
    startDD: 14,
    endMM: 7,
    endDD: 14,
    rounds: ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2028, 2032, 2036...) — Junho/Julho.',
  },
  {
    id: 'uefa-euro-women',
    slug: 'uefa-womens-euro',
    name: 'UEFA Euro Feminina',
    gender: 'WOMEN',
    confederation: 'UEFA',
    reputation: 94,
    baseYear: 2029,
    intervalYears: 4,
    startMM: 7,
    startDD: 2,
    endMM: 7,
    endDD: 27,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2029, 2033, 2037...) — Julho.',
  },
  {
    id: 'uefa-nations-league',
    slug: 'uefa-nations-league',
    name: 'UEFA Nations League',
    gender: 'MEN',
    confederation: 'UEFA',
    reputation: 90,
    baseYear: 2027,
    intervalYears: 2,
    startMM: 6,
    startDD: 4,
    endMM: 6,
    endDD: 15,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 2 em 2 anos (2027, 2029, 2031...) — Junho.',
  },

  // CAF — ÁFRICA
  {
    id: 'afcon-men',
    slug: 'afcon',
    name: 'Copa Africana de Nações (AFCON)',
    gender: 'MEN',
    confederation: 'CAF',
    reputation: 89,
    baseYear: 2027,
    intervalYears: 2,
    startMM: 6,
    startDD: 15,
    endMM: 7,
    endDD: 18,
    rounds: ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 2 em 2 anos (2027, 2029, 2031...) — Junho/Julho.',
  },
  {
    id: 'afcon-women',
    slug: 'wafcon',
    name: 'Copa Africana Feminina (WAFCON)',
    gender: 'WOMEN',
    confederation: 'CAF',
    reputation: 87,
    baseYear: 2026,
    intervalYears: 2,
    startMM: 7,
    startDD: 5,
    endMM: 7,
    endDD: 26,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 2 em 2 anos (2026, 2028, 2030...) — Julho.',
  },

  // CONCACAF
  {
    id: 'gold-cup-men',
    slug: 'concacaf-gold-cup',
    name: 'Copa Ouro da CONCACAF',
    gender: 'MEN',
    confederation: 'CONCACAF',
    reputation: 86,
    baseYear: 2027,
    intervalYears: 2,
    startMM: 6,
    startDD: 14,
    endMM: 7,
    endDD: 6,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 2 em 2 anos (2027, 2029, 2031...) — Junho/Julho.',
  },
  {
    id: 'gold-cup-women',
    slug: 'concacaf-w-gold-cup',
    name: 'Copa Ouro Feminina da CONCACAF',
    gender: 'WOMEN',
    confederation: 'CONCACAF',
    reputation: 88,
    baseYear: 2028,
    intervalYears: 4,
    startMM: 2,
    startDD: 20,
    endMM: 3,
    endDD: 10,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2028, 2032...) — Fevereiro/Março.',
  },

  // AFC — ÁSIA
  {
    id: 'afc-asian-cup-men',
    slug: 'afc-asian-cup',
    name: 'Copa da Ásia (AFC Asian Cup)',
    gender: 'MEN',
    confederation: 'AFC',
    reputation: 88,
    baseYear: 2027,
    intervalYears: 4,
    startMM: 1,
    startDD: 7,
    endMM: 2,
    endDD: 5,
    rounds: ['Oitavas de Final', 'Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2027, 2031, 2035...) — Janeiro/Fevereiro.',
  },
  {
    id: 'afc-asian-cup-women',
    slug: 'afc-womens-asian-cup',
    name: 'Copa da Ásia Feminina (AFC)',
    gender: 'WOMEN',
    confederation: 'AFC',
    reputation: 87,
    baseYear: 2026,
    intervalYears: 4,
    startMM: 3,
    startDD: 1,
    endMM: 3,
    endDD: 21,
    rounds: ['Quartas de Final', 'Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2026, 2030, 2034...) — Março.',
  },

  // OFC — OCEANIA
  {
    id: 'ofc-nations-cup-men',
    slug: 'ofc-nations-cup',
    name: 'Copa das Nações da OFC',
    gender: 'MEN',
    confederation: 'OFC',
    reputation: 78,
    baseYear: 2028,
    intervalYears: 4,
    startMM: 6,
    startDD: 15,
    endMM: 6,
    endDD: 30,
    rounds: ['Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2028, 2032, 2036...) — Junho.',
  },
  {
    id: 'ofc-nations-cup-women',
    slug: 'ofc-womens-nations-cup',
    name: 'Copa das Nações Feminina da OFC',
    gender: 'WOMEN',
    confederation: 'OFC',
    reputation: 78,
    baseYear: 2026,
    intervalYears: 4,
    startMM: 7,
    startDD: 10,
    endMM: 7,
    endDD: 30,
    rounds: ['Semifinal', 'Grande Final'],
    description: 'De 4 em 4 anos (2026, 2030, 2034...) — Julho.',
  },
]

/** Retorna os jogadores reais do Transfermarkt para qualquer uma das 91 seleções masculinas */
export function getRealMenSquadForCountry(countryCode: string): NationalStarPlayer[] {
  const code = countryCode.toUpperCase()
  const raw = REAL_MEN_NATIONAL_SQUADS[code] || []
  return raw.map(([name, pos, age, ovr], idx) => ({
    id: `tm-${code}-${idx}`,
    name,
    pos,
    age,
    ovr,
  }))
}

/** Elencos reais de seleções femininas (principais estrelas mundiais de 2026) */
const REAL_WOMEN_SQUADS: Record<string, Omit<NationalStarPlayer, 'id'>[]> = {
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
  FRA: [
    { name: 'Pauline Peyraud-Magnin', pos: 'GK', age: 34, ovr: 85 },
    { name: 'Constance Picaud', pos: 'GK', age: 27, ovr: 82 },
    { name: 'Wendie Renard', pos: 'CB', age: 35, ovr: 89 },
    { name: 'Griedge Mbock', pos: 'CB', age: 31, ovr: 87 },
    { name: 'Maëlle Lakrar', pos: 'CB', age: 26, ovr: 85 },
    { name: 'Sakina Karchaoui', pos: 'LB', age: 30, ovr: 89 },
    { name: 'Selma Bacha', pos: 'LB', age: 25, ovr: 88 },
    { name: 'Elisa De Almeida', pos: 'RB', age: 28, ovr: 85 },
    { name: 'Grace Geyoro', pos: 'CM', age: 28, ovr: 88 },
    { name: 'Sandie Toletti', pos: 'DM', age: 30, ovr: 86 },
    { name: 'Kenza Dali', pos: 'AM', age: 34, ovr: 84 },
    { name: 'Kadidiatou Diani', pos: 'RW', age: 31, ovr: 89 },
    { name: 'Delphine Cascarino', pos: 'RW', age: 29, ovr: 87 },
    { name: 'Marie-Antoinette Katoto', pos: 'ST', age: 27, ovr: 89 },
    { name: 'Eugénie Le Sommer', pos: 'ST', age: 36, ovr: 85 },
    { name: 'Sandy Baltimore', pos: 'LW', age: 26, ovr: 85 },
    { name: 'Clara Matéo', pos: 'AM', age: 28, ovr: 85 },
    { name: 'Amel Majri', pos: 'CM', age: 33, ovr: 83 },
    { name: 'Oriane Jean-François', pos: 'DM', age: 24, ovr: 82 },
    { name: 'Vicki Becho', pos: 'RW', age: 22, ovr: 82 },
    { name: 'Louna Ribadeira', pos: 'ST', age: 21, ovr: 81 },
    { name: 'Estelle Cascarino', pos: 'CB', age: 29, ovr: 82 },
    { name: 'Eve Périsset', pos: 'RB', age: 31, ovr: 82 },
    { name: 'Solène Durand', pos: 'GK', age: 31, ovr: 81 },
  ],
  GER: [
    { name: 'Ann-Katrin Berger', pos: 'GK', age: 35, ovr: 87 },
    { name: 'Merle Frohms', pos: 'GK', age: 31, ovr: 86 },
    { name: 'Kathrin Hendrich', pos: 'CB', age: 34, ovr: 85 },
    { name: 'Marina Hegering', pos: 'CB', age: 36, ovr: 85 },
    { name: 'Bibiane Schulze', pos: 'CB', age: 27, ovr: 83 },
    { name: 'Giulia Gwinn', pos: 'RB', age: 26, ovr: 88 },
    { name: 'Sarai Linder', pos: 'LB', age: 26, ovr: 84 },
    { name: 'Lena Oberdorf', pos: 'DM', age: 24, ovr: 90 },
    { name: 'Sjoeke Nüsken', pos: 'CM', age: 25, ovr: 87 },
    { name: 'Sara Däbritz', pos: 'CM', age: 31, ovr: 85 },
    { name: 'Jule Brand', pos: 'AM', age: 23, ovr: 86 },
    { name: 'Klara Bühl', pos: 'LW', age: 25, ovr: 88 },
    { name: 'Lea Schüller', pos: 'ST', age: 28, ovr: 88 },
    { name: 'Alexandra Popp', pos: 'ST', age: 35, ovr: 87 },
    { name: 'Laura Freigang', pos: 'AM', age: 28, ovr: 85 },
    { name: 'Sydney Lohmann', pos: 'CM', age: 25, ovr: 84 },
    { name: 'Nicole Anyomi', pos: 'ST', age: 26, ovr: 83 },
    { name: 'Vivien Endemann', pos: 'RW', age: 24, ovr: 83 },
    { name: 'Janina Minge', pos: 'DM', age: 26, ovr: 83 },
    { name: 'Felicitas Rauch', pos: 'LB', age: 30, ovr: 84 },
    { name: 'Sophia Kleinherne', pos: 'RB', age: 26, ovr: 82 },
    { name: 'Elisa Senß', pos: 'CM', age: 28, ovr: 82 },
    { name: 'Stina Johannes', pos: 'GK', age: 26, ovr: 82 },
    { name: 'Carlotta Wamser', pos: 'RW', age: 22, ovr: 81 },
  ],
  JPN: [
    { name: 'Ayaka Yamashita', pos: 'GK', age: 30, ovr: 86 },
    { name: 'Chika Hirao', pos: 'GK', age: 29, ovr: 81 },
    { name: 'Saki Kumagai', pos: 'CB', age: 35, ovr: 86 },
    { name: 'Moeka Minami', pos: 'CB', age: 27, ovr: 85 },
    { name: 'Hana Takahashi', pos: 'CB', age: 26, ovr: 83 },
    { name: 'Risa Shimizu', pos: 'RB', age: 29, ovr: 85 },
    { name: 'Hikaru Kitagawa', pos: 'LB', age: 29, ovr: 83 },
    { name: 'Yui Hasegawa', pos: 'CM', age: 29, ovr: 89 },
    { name: 'Fuka Nagano', pos: 'DM', age: 27, ovr: 85 },
    { name: 'Hinata Miyazawa', pos: 'AM', age: 26, ovr: 86 },
    { name: 'Aoba Fujino', pos: 'RW', age: 22, ovr: 85 },
    { name: 'Maika Hamano', pos: 'ST', age: 21, ovr: 84 },
    { name: 'Mina Tanaka', pos: 'ST', age: 32, ovr: 85 },
    { name: 'Riko Ueki', pos: 'ST', age: 26, ovr: 84 },
    { name: 'Kiko Seike', pos: 'RW', age: 29, ovr: 84 },
    { name: 'Honoka Hayashi', pos: 'CM', age: 28, ovr: 83 },
    { name: 'Jun Endo', pos: 'LW', age: 26, ovr: 83 },
    { name: 'Momoko Tanikawa', pos: 'CM', age: 20, ovr: 83 },
    { name: 'Toko Koga', pos: 'CB', age: 20, ovr: 82 },
    { name: 'Miyu Moriya', pos: 'RB', age: 29, ovr: 81 },
    { name: 'Remina Chiba', pos: 'ST', age: 27, ovr: 81 },
    { name: 'Shu Ohba', pos: 'GK', age: 23, ovr: 80 },
    { name: 'Yuka Momiki', pos: 'AM', age: 30, ovr: 82 },
    { name: 'Narumi Miura', pos: 'DM', age: 28, ovr: 81 },
  ],
  COL: [
    { name: 'Katherine Tapia', pos: 'GK', age: 33, ovr: 83 },
    { name: 'Natalia Giraldo', pos: 'GK', age: 23, ovr: 80 },
    { name: 'Jorelyn Carabalí', pos: 'CB', age: 29, ovr: 84 },
    { name: 'Daniela Arias', pos: 'CB', age: 31, ovr: 83 },
    { name: 'Manuela Vanegas', pos: 'LB', age: 25, ovr: 85 },
    { name: 'Carolina Arias', pos: 'RB', age: 35, ovr: 81 },
    { name: 'Lorena Bedoya', pos: 'DM', age: 28, ovr: 82 },
    { name: 'Daniela Montoya', pos: 'CM', age: 35, ovr: 82 },
    { name: 'Leicy Santos', pos: 'AM', age: 30, ovr: 86 },
    { name: 'Catalina Usme', pos: 'AM', age: 36, ovr: 85 },
    { name: 'Linda Caicedo', pos: 'LW', age: 21, ovr: 88 },
    { name: 'Mayra Ramírez', pos: 'ST', age: 27, ovr: 88 },
    { name: 'Manuela Pavi', pos: 'RW', age: 25, ovr: 83 },
    { name: 'Marcela Restrepo', pos: 'CM', age: 30, ovr: 81 },
    { name: 'Ilana Izquierdo', pos: 'CM', age: 23, ovr: 81 },
    { name: 'Ángela Barón', pos: 'CB', age: 22, ovr: 80 },
    { name: 'Yirleidis Quejada', pos: 'LB', age: 23, ovr: 80 },
    { name: 'Liana Salazar', pos: 'DM', age: 33, ovr: 80 },
    { name: 'Wendy Bonilla', pos: 'RW', age: 23, ovr: 80 },
    { name: 'Karla Torres', pos: 'ST', age: 19, ovr: 79 },
    { name: 'Sandra Sepúlveda', pos: 'GK', age: 38, ovr: 79 },
    { name: 'Mary José Álvarez', pos: 'CB', age: 20, ovr: 79 },
    { name: 'Gabriela Rodríguez', pos: 'AM', age: 20, ovr: 80 },
    { name: 'Valerin Loboa', pos: 'ST', age: 18, ovr: 78 },
  ],
  NGA: [
    { name: 'Chiamaka Nnadozie', pos: 'GK', age: 25, ovr: 87 },
    { name: 'Tochukwu Oluehi', pos: 'GK', age: 38, ovr: 79 },
    { name: 'Osinachi Ohale', pos: 'CB', age: 34, ovr: 83 },
    { name: 'Ashleigh Plumptre', pos: 'LB', age: 28, ovr: 84 },
    { name: 'Michelle Alozie', pos: 'RB', age: 29, ovr: 83 },
    { name: 'Tosin Demehin', pos: 'CB', age: 24, ovr: 82 },
    { name: 'Halimatu Ayinde', pos: 'DM', age: 31, ovr: 82 },
    { name: 'Christy Ucheibe', pos: 'DM', age: 25, ovr: 83 },
    { name: 'Deborah Abiodun', pos: 'CM', age: 22, ovr: 82 },
    { name: 'Toni Payne', pos: 'AM', age: 31, ovr: 83 },
    { name: 'Jennifer Echegini', pos: 'AM', age: 25, ovr: 84 },
    { name: 'Rasheedat Ajibade', pos: 'RW', age: 26, ovr: 86 },
    { name: 'Asisat Oshoala', pos: 'ST', age: 31, ovr: 86 },
    { name: 'Uchenna Kanu', pos: 'ST', age: 28, ovr: 83 },
    { name: 'Chinwendu Ihezuo', pos: 'ST', age: 29, ovr: 82 },
    { name: 'Esther Okoronkwo', pos: 'LW', age: 29, ovr: 82 },
    { name: 'Ifeoma Onumonu', pos: 'ST', age: 32, ovr: 82 },
    { name: 'Chidinma Okeke', pos: 'LB', age: 25, ovr: 80 },
    { name: 'Nicole Payne', pos: 'RB', age: 25, ovr: 80 },
    { name: 'Rofiat Imuran', pos: 'LB', age: 21, ovr: 80 },
    { name: 'Folashade Ijamilusi', pos: 'LW', age: 24, ovr: 80 },
    { name: 'Gift Monday', pos: 'ST', age: 24, ovr: 81 },
    { name: 'Yewande Balogun', pos: 'GK', age: 36, ovr: 78 },
    { name: 'Blessing Demehin', pos: 'CB', age: 24, ovr: 79 },
  ],
}

export function getWomenSquadForCountry(countryCode: string): NationalStarPlayer[] {
  const code = countryCode.toUpperCase()
  const base = REAL_WOMEN_SQUADS[code]
  if (base) {
    return base.map((p, idx) => ({ ...p, id: `w-${code}-${idx}` }))
  }
  const team = NATIONAL_TEAMS.find((t) => t.code === code)
  const baseOvr = Math.max(66, Math.min(86, (team?.womenRep || 76) - 4))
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
    ovr: Math.max(62, Math.min(88, baseOvr + (idx % 5) - 2)),
  }))
}
