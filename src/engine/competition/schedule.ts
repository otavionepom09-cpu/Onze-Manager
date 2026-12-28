import { addDaysISO } from '@/lib/formatters'

export interface ScheduledFixture {
  round: number
  leg: 1 | 2
  homeTeamId: string
  awayTeamId: string
  matchDate: string
}

/**
 * Gera uma tabela turno e returno balanceada usando o Algoritmo de Berger (circle method).
 * Todos os clubes disputam exatamente 1 jogo por rodada (com folga caso o total seja ímpar).
 */
export function generateRoundRobinSchedule(
  clubIds: string[],
  startDateISO: string,
  options?: { legs?: 1 | 2; daysBetweenRounds?: number }
): ScheduledFixture[] {
  const legs = options?.legs ?? 2
  const daysBetweenRounds = options?.daysBetweenRounds ?? 7

  if (clubIds.length < 2) return []

  const teams: (string | null)[] = [...clubIds]
  if (teams.length % 2 === 1) {
    teams.push(null)
  }

  const n = teams.length
  const rounds = n - 1
  const half = n / 2
  const fixtures: ScheduledFixture[] = []

  const rotation = [...teams]

  for (let r = 0; r < rounds; r++) {
    const firstLegDate = addDaysISO(startDateISO, r * daysBetweenRounds)
    const secondLegDate = addDaysISO(startDateISO, (r + rounds) * daysBetweenRounds)

    for (let i = 0; i < half; i++) {
      const a = rotation[i]
      const b = rotation[n - 1 - i]
      if (!a || !b) continue

      const swapHome = r % 2 === 1 && i === 0
      const home = swapHome ? b : a
      const away = swapHome ? a : b

      fixtures.push({
        round: r + 1,
        leg: 1,
        homeTeamId: home,
        awayTeamId: away,
        matchDate: firstLegDate,
      })

      if (legs === 2) {
        fixtures.push({
          round: r + 1 + rounds,
          leg: 2,
          homeTeamId: away,
          awayTeamId: home,
          matchDate: secondLegDate,
        })
      }
    }

    // Rotaciona mantendo o índice 0 fixo
    const last = rotation.pop()!
    rotation.splice(1, 0, last)
  }

  return fixtures
}
