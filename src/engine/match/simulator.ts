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
  type: 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | 'INJURY'
  teamId: string
  playerId: string
  description: string
}

export interface MatchResult {
  homeScore: number
  awayScore: number
  events: MatchEvent[]
}

export function simulateMatch(homeTeam: Team, awayTeam: Team): MatchResult {
  // 1. Calculate Team Strengths (Top 11 players for now)
  const getStrength = (team: Team) => {
    if (!team.players || team.players.length === 0) return 50 // fallback
    const sorted = [...team.players].sort((a, b) => b.overall - a.overall)
    const top11 = sorted.slice(0, 11)
    const avg = top11.reduce((acc, p) => acc + p.overall, 0) / top11.length
    // Home advantage
    return team.isHome ? avg * 1.05 : avg
  }

  const homeStrength = getStrength(homeTeam)
  const awayStrength = getStrength(awayTeam)

  // 2. Base probabilities
  // A higher difference in strength means higher chance to score.
  const diff = homeStrength - awayStrength
  
  // Base chance per minute to have a dangerous attack (approx 5-10 per game per team)
  let homeScore = 0
  let awayScore = 0
  const events: MatchEvent[] = []

  // Random number helper
  const rand = () => Math.random()

  // 3. Simulate 90 minutes
  for (let min = 1; min <= 90; min++) {
    // Chance of an event happening in this minute
    if (rand() < 0.05) { // 5% chance of something happening
      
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

        // Pick a random scorer (favoring forwards/midfielders)
        let scorer = attackingTeam.players[0]
        if (attackingTeam.players.length > 0) {
          const attackers = attackingTeam.players.filter(p => ['ST', 'RW', 'LW', 'AM', 'CM'].includes(p.position))
          const pool = attackers.length > 0 ? attackers : attackingTeam.players
          scorer = pool[Math.floor(Math.random() * pool.length)]
        }

        events.push({
          minute: min,
          type: 'GOAL',
          teamId: attackingTeam.id,
          playerId: scorer?.id || 'unknown',
          description: `GOL do ${attackingTeam.name}! ${scorer ? scorer.first_name + ' ' + scorer.last_name : ''}`
        })
      } else if (rand() < 0.2) { // 20% chance of a card if no goal
        // Card event
        let carded = defendingTeam.players[0]
        if (defendingTeam.players.length > 0) {
          const defenders = defendingTeam.players.filter(p => ['CB', 'LB', 'RB', 'DM'].includes(p.position))
          const pool = defenders.length > 0 ? defenders : defendingTeam.players
          carded = pool[Math.floor(Math.random() * pool.length)]
        }
        
        events.push({
          minute: min,
          type: 'YELLOW_CARD',
          teamId: defendingTeam.id,
          playerId: carded?.id || 'unknown',
          description: `Cartão amarelo para ${carded ? carded.last_name : 'jogador'} do ${defendingTeam.name}.`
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
