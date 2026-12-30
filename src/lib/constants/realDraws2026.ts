/**
 * Confrontos e participantes REAIS da temporada 2026 (mundo real):
 *  - Supercopa Rei 2026: Flamengo x Corinthians (01/02/2026)
 *  - Copa Libertadores 2026: confrontos reais baseados nos grupos sorteados pela CONMEBOL
 *  - UEFA Champions League 2025/26: oitavas de final oficiais sorteadas em Nyon (10/03/2026)
 *  - Copa do Brasil 2026: chaveamento com os clubes reais da edição 2026
 *
 * A partir da temporada 2027 (seasonYear >= 2027), todas as competições passam
 * a ser sorteadas e classificadas 100% dinamicamente conforme a carreira!
 */

export const SUPERCOPA_BRASIL_2026: [string, string] = ['Flamengo', 'Corinthians']

// Oitavas / Confrontos diretos baseados nos grupos reais da Libertadores 2026
export const LIBERTADORES_2026_PAIRS: [string, string][] = [
  ['Flamengo', 'Estudiantes'],
  ['Fluminense', 'Bolívar'],
  ['Cruzeiro', 'Boca Juniors'],
  ['Corinthians', 'Peñarol'],
  ['Palmeiras', 'Cerro Porteño'],
  ['Mirassol', 'LDU Quito'],
  ['Botafogo', 'Independiente Santa Fe'],
  ['Bahia', 'Sporting Cristal'],
]

// Oitavas de final oficiais da UEFA Champions League 2025/26 (sorteio de Nyon)
export const UCL_2025_26_R16_PAIRS: [string, string][] = [
  ['Paris Saint-Germain', 'Chelsea'],
  ['Galatasaray', 'Liverpool'],
  ['Real Madrid', 'Manchester City'],
  ['Atalanta', 'Bayern Munich'],
  ['Newcastle United', 'Barcelona'],
  ['Atlético de Madrid', 'Tottenham Hotspur'],
  ['Bodø/Glimt', 'Sporting CP'],
  ['Bayer Leverkusen', 'Arsenal'],
]

// Clubes reais de destaque da Copa do Brasil 2026
export const COPA_DO_BRASIL_2026_CLUBS: string[] = [
  'Corinthians',
  'Flamengo',
  'Palmeiras',
  'São Paulo',
  'Santos',
  'Botafogo',
  'Fluminense',
  'Cruzeiro',
  'Atlético Mineiro',
  'Internacional',
  'Grêmio',
  'Bahia',
  'Vasco da Gama',
  'Athletico Paranaense',
  'Fortaleza',
  'Red Bull Bragantino',
]

function normClub(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function findClubIdByName(
  clubs: Array<{ id: string; name: string }>,
  targetName: string,
  usedIds: Set<string>
): string | null {
  const target = normClub(targetName)
  // 1. Match exato
  for (const c of clubs) {
    if (usedIds.has(c.id)) continue
    if (normClub(c.name) === target) return c.id
  }
  // 2. Match por inclusão (ex: "Sporting CP" -> "Sporting", "LDU Quito" -> "LDU")
  const firstWord = target.split(' ')[0]
  for (const c of clubs) {
    if (usedIds.has(c.id)) continue
    const cn = normClub(c.name)
    if (cn.includes(target) || target.includes(cn) || (firstWord.length >= 4 && cn.includes(firstWord))) {
      return c.id
    }
  }
  return null
}
