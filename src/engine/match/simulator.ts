export interface Player {
  id: string
  first_name: string
  last_name: string
  position: string
  overall: number
}

export interface Team {
  id: string
  name: string
  players: Player[]
  isHome: boolean
}

export interface MatchEvent {
  minute: number
  type: 'GOAL' | 'CARD' | 'INJURY'
  team_id: string
  player_id: string
  player_name?: string
  description?: string
}

export interface MatchResult {
  homeScore: number
  awayScore: number
  events: MatchEvent[]
}

function calculateTeamStrength(players: Player[]): number {
  if (!players || players.length === 0) return 50
  const sorted = [...players].sort((a, b) => b.overall - a.overall)
  const top11 = sorted.slice(0, 11)
  return top11.reduce((acc, p) => acc + p.overall, 0) / top11.length
}

export function simulateMatch(homeTeam: Team, awayTeam: Team): MatchResult {
  let homeScore = 0
  let awayScore = 0
  const events: MatchEvent[] = []

  const homeAvg = calculateTeamStrength(homeTeam.players)
  const awayAvg = calculateTeamStrength(awayTeam.players)

  // Fator Casa
  const homeAdvantage = 3
  const effectiveHomeStrength = homeAvg + homeAdvantage
  const effectiveAwayStrength = awayAvg

  const diff = effectiveHomeStrength - effectiveAwayStrength
  
  // Base chance of event per minute (e.g. 5%)
  const eventChance = 0.05
  
  const rand = () => Math.random()

  for (let min = 1; min <= 90; min++) {
    if (rand() < eventChance) {
      // Who attacks?
      const homeAttackChance = 0.5 + (diff / 100)
      const isHomeAttack = rand() < homeAttackChance

      const attackingTeam = isHomeAttack ? homeTeam : awayTeam
      const defendingTeam = isHomeAttack ? awayTeam : homeTeam

      // Does it result in a goal?
      const goalChance = 0.15 + (isHomeAttack ? diff/200 : -diff/200)
      
      if (rand() < goalChance) {
        if (isHomeAttack) homeScore++
        else awayScore++

        // Pick a random scorer (favoring attackers)
        let scorer = attackingTeam.players[0]
        if (attackingTeam.players.length > 0) {
          const attackers = attackingTeam.players.filter(p => ['ST', 'RW', 'LW', 'AM', 'CM', 'CF'].includes(p.position))
          const pool = attackers.length > 0 ? attackers : attackingTeam.players
          scorer = pool[Math.floor(Math.random() * pool.length)]
        }

        events.push({
          minute: min,
          type: 'GOAL',
          team_id: attackingTeam.id,
          player_id: scorer?.id || 'unknown',
          player_name: scorer ? `${scorer.first_name} ${scorer.last_name}` : 'Jogador Desconhecido',
          description: `GOL! ${scorer ? scorer.first_name + ' ' + scorer.last_name : ''}`
        })
      } else if (rand() < 0.2) { 
        // 20% chance of a card if no goal
        let carded = defendingTeam.players[0]
        if (defendingTeam.players.length > 0) {
          const defenders = defendingTeam.players.filter(p => ['CB', 'LB', 'RB', 'DM'].includes(p.position))
          const pool = defenders.length > 0 ? defenders : defendingTeam.players
          carded = pool[Math.floor(Math.random() * pool.length)]
        }
        
        events.push({
          minute: min,
          type: 'CARD',
          team_id: defendingTeam.id,
          player_id: carded?.id || 'unknown',
          player_name: carded ? `${carded.first_name} ${carded.last_name}` : 'Jogador Desconhecido',
          description: `Cartão para ${carded ? carded.last_name : 'jogador'}.`
        })
      }
    }
  }

  return {
    homeScore,
    awayScore,
    events
  }
}
