/**
 * Regras oficiais de inscrição / limite de estrangeiros, Direitos de TV por divisão
 * e cálculos do Departamento Médico para os 16 países jogáveis.
 */

export interface ForeignLimitRule {
  countryCode: string
  federation: string
  maxForeignInXI: number // limite de estrangeiros relacionados/titulares
  ruleLabel: string
}

const EU_CODES = new Set([
  'ESP', 'FRA', 'GER', 'ITA', 'POR', 'NED', 'BEL', 'AUT', 'GRE', 'CZE', 'CRO', 'DEN', 'SWE', 'POL', 'ROU', 'HUN',
])

export const FOREIGN_LIMIT_RULES: Record<string, ForeignLimitRule> = {
  BRA: { countryCode: 'BRA', federation: 'CBF', maxForeignInXI: 9, ruleLabel: 'Máx. 9 estrangeiros relacionados (Regra CBF)' },
  ESP: { countryCode: 'ESP', federation: 'RFEF', maxForeignInXI: 3, ruleLabel: 'Máx. 3 extracomunitários (fora da UE)' },
  ENG: { countryCode: 'ENG', federation: 'FA', maxForeignInXI: 8, ruleLabel: 'Mín. 3 atletas locais no XI (Homegrown FA)' },
  ITA: { countryCode: 'ITA', federation: 'FIGC', maxForeignInXI: 5, ruleLabel: 'Máx. 5 extracomunitários em campo (FIGC)' },
  GER: { countryCode: 'GER', federation: 'DFB', maxForeignInXI: 11, ruleLabel: 'Sem limite de estrangeiros em campo (DFB)' },
  FRA: { countryCode: 'FRA', federation: 'LFP', maxForeignInXI: 4, ruleLabel: 'Máx. 4 extracomunitários (LFP)' },
  POR: { countryCode: 'POR', federation: 'LPFP', maxForeignInXI: 9, ruleLabel: 'Máx. 9 estrangeiros em campo (Liga Portugal)' },
  NED: { countryCode: 'NED', federation: 'KNVB', maxForeignInXI: 11, ruleLabel: 'Inscrição livre de estrangeiros (KNVB)' },
  ARG: { countryCode: 'ARG', federation: 'AFA', maxForeignInXI: 5, ruleLabel: 'Máx. 5 estrangeiros em campo (Regra AFA)' },
  MEX: { countryCode: 'MEX', federation: 'FMF', maxForeignInXI: 7, ruleLabel: 'Máx. 7 estrangeiros em campo (Liga MX)' },
  USA: { countryCode: 'USA', federation: 'MLS', maxForeignInXI: 8, ruleLabel: 'Máx. 8 vagas internacionais (MLS)' },
  KSA: { countryCode: 'KSA', federation: 'SPL', maxForeignInXI: 8, ruleLabel: 'Máx. 8 estrangeiros relacionados (SPL)' },
  COL: { countryCode: 'COL', federation: 'Dimayor', maxForeignInXI: 3, ruleLabel: 'Máx. 3 estrangeiros em campo (Dimayor)' },
  URU: { countryCode: 'URU', federation: 'AUF', maxForeignInXI: 3, ruleLabel: 'Máx. 3 estrangeiros em campo (AUF)' },
  CHI: { countryCode: 'CHI', federation: 'ANFP', maxForeignInXI: 5, ruleLabel: 'Máx. 5 estrangeiros em campo (ANFP)' },
  JPN: { countryCode: 'JPN', federation: 'J.League', maxForeignInXI: 5, ruleLabel: 'Máx. 5 estrangeiros relacionados (J.League)' },
}

export function getForeignLimitRule(countryCode?: string | null): ForeignLimitRule {
  const code = (countryCode || 'BRA').toUpperCase()
  return FOREIGN_LIMIT_RULES[code] || FOREIGN_LIMIT_RULES.BRA
}

/**
 * Verifica se um jogador conta como estrangeiro para as regras da liga do clube.
 * Para ligas da União Europeia com regra extracomunitária (ESP, ITA, FRA), jogadores da UE não contam.
 */
export function isPlayerForeignForLeague(
  playerCountryCode?: string | null,
  clubCountryCode?: string | null
): boolean {
  const pCode = (playerCountryCode || '').toUpperCase()
  const cCode = (clubCountryCode || 'BRA').toUpperCase()
  if (!pCode || pCode === cCode) return false
  if (['ESP', 'ITA', 'FRA'].includes(cCode) && EU_CODES.has(pCode)) {
    return false
  }
  return true
}

/**
 * Direitos de Transmissão (TV) anuais realistas em EUR conforme país, divisão e reputação do clube.
 */
export function getAnnualTvRightsEur(
  countryCode?: string | null,
  tier = 1,
  clubReputation = 70
): number {
  const code = (countryCode || 'BRA').toUpperCase()
  const t = Math.max(1, Number(tier || 1))

  const tier1Base: Record<string, number> = {
    ENG: 115_000_000,
    ESP: 62_000_000,
    GER: 55_000_000,
    ITA: 48_000_000,
    FRA: 34_000_000,
    BRA: 26_000_000, // ≈ R$ 156M
    KSA: 28_000_000,
    USA: 18_000_000,
    POR: 16_000_000,
    NED: 15_000_000,
    MEX: 16_000_000,
    ARG: 12_000_000,
    JPN: 14_000_000,
    COL: 7_500_000,
    CHI: 6_500_000,
    URU: 5_000_000,
  }

  const base = tier1Base[code] || 12_000_000
  const tierFactor = t === 1 ? 1.0 : t === 2 ? 0.28 : t === 3 ? 0.1 : t === 4 ? 0.045 : 0.02
  const repFactor = 0.72 + Math.min(0.65, Math.max(0, (clubReputation - 55) / 60))
  return Math.max(300_000, Math.round((base * tierFactor * repFactor) / 100_000) * 100_000)
}

/**
 * Redução percentual do tempo de lesão e ganho de recuperação física pelo Departamento Médico (Níveis 1 a 5).
 */
export function getMedicalRecoveryBonusPct(medicalLevel = 1): number {
  const lvl = Math.max(1, Math.min(5, Number(medicalLevel || 1)))
  return (lvl - 1) * 11 // 0%, 11%, 22%, 33%, 44%
}
