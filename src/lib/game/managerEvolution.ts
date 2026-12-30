import { decodeManager3DConfig, MANAGER_ARCHETYPES } from '@/lib/avatar/managerAvatar'

export interface ManagerDNAStats {
  tat: number // Tática
  ges: number // Gestão de Vestiário
  bas: number // Base & Formação
  neg: number // Negociação & Mercado
}

export interface ManagerEvolutionResult {
  archetypeLabel: string
  base: ManagerDNAStats
  current: ManagerDNAStats
  delta: ManagerDNAStats
  overall: number
  rankTitle: string
  metrics: {
    wins: number
    losses: number
    cleanSheets: number
    finalsWon: number
    finalsLost: number
    titles: number
    buys: number
    sales: number
    bosmanFree: number
    youthStarters: number
    promisesKept: number
    promisesBroken: number
    avgMorale: number
  }
}

function clamp(v: number, min = 45, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(v)))
}

export function computeDynamicManagerEvolution(input: {
  avatarKey?: string | null
  appearanceConfig?: any
  wins: number
  draws: number
  losses: number
  cleanSheets: number
  finalsWon: number
  finalsLost: number
  titles: number
  buys: number
  sales: number
  bosmanFree: number
  clubBalanceEur: number
  avgMorale: number
  youthStarters: number
  youthPromotions: number
  promisesKept: number
  promisesBroken: number
  lockerMeetings: number
}): ManagerEvolutionResult {
  // Resolve arquétipo inicial escolhido na criação (padrão Equilibrado 75/75/75/75 se índice 4)
  let archIdx = 4
  if (input.appearanceConfig && typeof input.appearanceConfig === 'object' && typeof input.appearanceConfig.archetype === 'number') {
    archIdx = input.appearanceConfig.archetype
  } else if (input.avatarKey) {
    const decoded = decodeManager3DConfig(input.avatarKey)
    if (decoded && typeof decoded.archetype === 'number') {
      archIdx = decoded.archetype
    }
  }
  const arch = MANAGER_ARCHETYPES[archIdx] || MANAGER_ARCHETYPES[4]
  const base: ManagerDNAStats = { ...arch.stats }

  // 1. TÁTICA (T): vitórias, derrotas, finais ganhas/perdidas, títulos e solidez defensiva (clean sheets)
  const tatRaw =
    base.tat +
    input.wins * 0.45 -
    input.losses * 0.3 +
    input.cleanSheets * 0.15 +
    input.finalsWon * 3.0 -
    input.finalsLost * 1.5 +
    input.titles * 2.5

  // 2. GESTÃO (G): moral do vestiário, reuniões, promessas cumpridas/quebradas e títulos
  const moraleBonus =
    input.avgMorale >= 86 ? 4 : input.avgMorale >= 78 ? 2 : input.avgMorale < 65 ? -4 : 0
  const gesRaw =
    base.ges +
    moraleBonus +
    input.lockerMeetings * 0.8 +
    input.promisesKept * 2.0 -
    input.promisesBroken * 3.0 +
    input.finalsWon * 2.0 +
    input.titles * 1.5 -
    input.losses * 0.15

  // 3. BASE (B): jovens Sub-21 titulares + promoções da base
  const basRaw =
    base.bas +
    input.youthStarters * 2.0 +
    input.youthPromotions * 2.2 +
    input.wins * 0.1

  // 4. NEGOCIAÇÃO (N): contratações, vendas, pré-contratos Lei Bosman e saúde financeira
  const financeBonus = input.clubBalanceEur >= 20_000_000 ? 3 : input.clubBalanceEur < 0 ? -4 : 1
  const negRaw =
    base.neg +
    input.buys * 1.2 +
    input.sales * 1.5 +
    input.bosmanFree * 2.5 +
    financeBonus

  const current: ManagerDNAStats = {
    tat: clamp(tatRaw),
    ges: clamp(gesRaw),
    bas: clamp(basRaw),
    neg: clamp(negRaw),
  }

  const delta: ManagerDNAStats = {
    tat: current.tat - base.tat,
    ges: current.ges - base.ges,
    bas: current.bas - base.bas,
    neg: current.neg - base.neg,
  }

  const overall = Math.round((current.tat + current.ges + current.bas + current.neg) / 4)
  const rankTitle =
    overall >= 92
      ? 'Lenda Mundial'
      : overall >= 86
      ? 'Elite Internacional'
      : overall >= 80
      ? 'Treinador Consagrado'
      : overall >= 74
      ? 'Técnico em Ascensão'
      : 'Treinador Promissor'

  return {
    archetypeLabel: arch.label,
    base,
    current,
    delta,
    overall,
    rankTitle,
    metrics: {
      wins: input.wins,
      losses: input.losses,
      cleanSheets: input.cleanSheets,
      finalsWon: input.finalsWon,
      finalsLost: input.finalsLost,
      titles: input.titles,
      buys: input.buys,
      sales: input.sales,
      bosmanFree: input.bosmanFree,
      youthStarters: input.youthStarters,
      promisesKept: input.promisesKept,
      promisesBroken: input.promisesBroken,
      avgMorale: input.avgMorale,
    },
  }
}
