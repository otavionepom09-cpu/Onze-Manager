import type { PlayerAttributesFM } from '@/lib/constants/football'

export interface Player {
  id: string
  first_name: string
  last_name: string
  position: string
  overall: number
  morale?: number
  fitness?: number
  attributes?: PlayerAttributesFM | null
}

export interface TeamTactics {
  formation?: string
  mentality?: 'VERY_DEFENSIVE' | 'DEFENSIVE' | 'BALANCED' | 'ATTACKING' | 'VERY_ATTACKING'
  play_style?: 'POSSESSION' | 'COUNTER' | 'DIRECT' | 'WING_PLAY' | 'BALANCED'
  pressing?: 'LOW' | 'MEDIUM' | 'HIGH' | 'GEGENPRESS'
  defensive_line?: 'DEEP' | 'NORMAL' | 'HIGH'
}

export interface Team {
  id: string
  name: string
  players: Player[]
  isHome: boolean
  tactics?: TeamTactics | null
}

export type MatchEventType =
  | 'GOAL'
  | 'SAVE'
  | 'CHANCE'
  | 'CORNER'
  | 'FOUL'
  | 'YELLOW_CARD'
  | 'RED_CARD'
  | 'INJURY'
  | 'SUBSTITUTION'
  | 'PENALTY'
  | 'DISALLOWED_GOAL'

export interface MatchEvent {
  minute: number
  type: MatchEventType
  team_id: string
  player_id: string
  player_name?: string
  assist_player_id?: string
  assist_player_name?: string
  description?: string
}

export interface TeamMatchStats {
  possession: number
  shots: number
  shotsOnTarget: number
  corners: number
  fouls: number
  yellowCards: number
  redCards: number
  offsides: number
}

export interface PlayerPerformance {
  player_id: string
  name: string
  team_id: string
  rating: number
  goals: number
  assists: number
}

export interface MatchReport {
  weather: 'CLEAR' | 'RAIN' | 'HOT' | 'COLD'
  homeStats: TeamMatchStats
  awayStats: TeamMatchStats
  mvp: PlayerPerformance | null
  worstPlayer: PlayerPerformance | null
  tacticalSummary: string
}

export interface MatchResult {
  homeScore: number
  awayScore: number
  events: MatchEvent[]
  report: MatchReport
}

function getEffectivePlayerRating(p: Player): number {
  const moraleFactor = ((p.morale ?? 80) - 70) * 0.06
  const fitnessFactor = ((p.fitness ?? 90) - 80) * 0.08
  if (!p.attributes) {
    return p.overall + moraleFactor + fitnessFactor
  }
  const a = p.attributes
  const attrScore =
    p.position === 'GK'
      ? a.goalkeeping * 3.1 + a.positioning * 1.1 + a.concentration * 0.9
      : ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position)
      ? a.marking * 1.2 + a.tackling * 1.2 + a.positioning * 1.1 + a.pace * 0.8 + a.decisions * 0.8
      : ['DM', 'CM', 'AM', 'LM', 'RM'].includes(p.position)
      ? a.passing * 1.3 + a.vision * 1.1 + a.technique * 1.0 + a.decisions * 1.0 + a.stamina * 0.7
      : a.finishing * 1.4 + a.dribbling * 1.0 + a.pace * 1.0 + a.composure * 0.9 + a.anticipation * 0.8
  // Normaliza para escala ~45..95 combinando com overall
  const normalized = Math.min(98, Math.max(35, attrScore * 0.95 + p.overall * 0.15))
  return normalized + moraleFactor + fitnessFactor
}

function getTacticalModifiers(tactics?: TeamTactics | null) {
  let attackMod = 0
  let defenseMod = 0
  let possessionMod = 0
  let foulMod = 0

  switch (tactics?.mentality) {
    case 'VERY_ATTACKING':
      attackMod += 4.5
      defenseMod -= 3.5
      break
    case 'ATTACKING':
      attackMod += 2.5
      defenseMod -= 1.5
      break
    case 'DEFENSIVE':
      attackMod -= 2.0
      defenseMod += 2.5
      break
    case 'VERY_DEFENSIVE':
      attackMod -= 4.0
      defenseMod += 4.5
      break
  }

  switch (tactics?.play_style) {
    case 'POSSESSION':
      possessionMod += 6
      break
    case 'COUNTER':
      possessionMod -= 4
      attackMod += 1.5
      break
    case 'DIRECT':
      possessionMod -= 3
      attackMod += 1.0
      break
    case 'WING_PLAY':
      attackMod += 1.2
      break
  }

  switch (tactics?.pressing) {
    case 'GEGENPRESS':
      possessionMod += 4
      foulMod += 0.25
      attackMod += 1.5
      break
    case 'HIGH':
      possessionMod += 2
      foulMod += 0.12
      break
    case 'LOW':
      foulMod -= 0.1
      break
  }

  return { attackMod, defenseMod, possessionMod, foulMod }
}

function pickPlayer(players: Player[], preferredPositions: string[]): Player | undefined {
  if (!players.length) return undefined
  const pool = players.filter((p) => preferredPositions.includes(p.position))
  const list = pool.length > 0 ? pool : players
  return list[Math.floor(Math.random() * list.length)]
}

export function simulateMatch(homeTeam: Team, awayTeam: Team): MatchResult {
  const weathers: MatchReport['weather'][] = ['CLEAR', 'CLEAR', 'RAIN', 'HOT', 'COLD']
  const weather = weathers[Math.floor(Math.random() * weathers.length)]

  const homeBase =
    homeTeam.players.length > 0
      ? homeTeam.players.slice(0, 11).reduce((acc, p) => acc + getEffectivePlayerRating(p), 0) /
        Math.min(11, homeTeam.players.length)
      : 60
  const awayBase =
    awayTeam.players.length > 0
      ? awayTeam.players.slice(0, 11).reduce((acc, p) => acc + getEffectivePlayerRating(p), 0) /
        Math.min(11, awayTeam.players.length)
      : 60

  const homeTac = getTacticalModifiers(homeTeam.tactics)
  const awayTac = getTacticalModifiers(awayTeam.tactics)

  const homeStrength = homeBase + 3.0 + homeTac.attackMod + homeTac.defenseMod * 0.5
  const awayStrength = awayBase + awayTac.attackMod + awayTac.defenseMod * 0.5
  const diff = homeStrength - awayStrength

  const rawHomePoss = 50 + diff * 0.55 + (homeTac.possessionMod - awayTac.possessionMod)
  const homePossession = Math.max(28, Math.min(72, Math.round(rawHomePoss)))
  const awayPossession = 100 - homePossession

  const homeStats: TeamMatchStats = {
    possession: homePossession,
    shots: 0,
    shotsOnTarget: 0,
    corners: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
    offsides: 0,
  }
  const awayStats: TeamMatchStats = {
    possession: awayPossession,
    shots: 0,
    shotsOnTarget: 0,
    corners: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
    offsides: 0,
  }

  const perfMap = new Map<string, PlayerPerformance>()
  for (const p of homeTeam.players.slice(0, 11)) {
    perfMap.set(p.id, {
      player_id: p.id,
      name: `${p.first_name} ${p.last_name}`,
      team_id: homeTeam.id,
      rating: 6.4 + Math.random() * 0.6,
      goals: 0,
      assists: 0,
    })
  }
  for (const p of awayTeam.players.slice(0, 11)) {
    perfMap.set(p.id, {
      player_id: p.id,
      name: `${p.first_name} ${p.last_name}`,
      team_id: awayTeam.id,
      rating: 6.4 + Math.random() * 0.6,
      goals: 0,
      assists: 0,
    })
  }

  let homeScore = 0
  let awayScore = 0
  const events: MatchEvent[] = []
  const weatherPacePenalty = weather === 'RAIN' || weather === 'HOT' ? -0.02 : 0

  for (let min = 1; min <= 90; min++) {
    const roll = Math.random()
    if (roll > 0.24) continue

    const isHomeAction = Math.random() < homePossession / 100
    const atkTeam = isHomeAction ? homeTeam : awayTeam
    const defTeam = isHomeAction ? awayTeam : homeTeam
    const atkStats = isHomeAction ? homeStats : awayStats
    const defStats = isHomeAction ? awayStats : homeStats
    const teamDiff = isHomeAction ? diff : -diff

    const actionRoll = Math.random()

    // Finalização / Chance
    if (actionRoll < 0.52) {
      atkStats.shots += 1
      const onTargetChance = Math.max(0.22, Math.min(0.62, 0.38 + teamDiff / 140 + weatherPacePenalty))

      if (Math.random() < onTargetChance) {
        atkStats.shotsOnTarget += 1
        const goalChance = Math.max(0.14, Math.min(0.45, 0.25 + teamDiff / 160))

        if (Math.random() < goalChance) {
          // Pequena chance de gol anulado por impedimento
          if (Math.random() < 0.06) {
            atkStats.offsides += 1
            const scorer = pickPlayer(atkTeam.players, ['ST', 'CF', 'LW', 'RW'])
            events.push({
              minute: min,
              type: 'DISALLOWED_GOAL',
              team_id: atkTeam.id,
              player_id: scorer?.id || 'unknown',
              player_name: scorer ? `${scorer.first_name} ${scorer.last_name}` : 'Atacante',
              description: `Gol anulado por impedimento de ${scorer?.last_name || 'atacante'}.`,
            })
            continue
          }

          if (isHomeAction) homeScore++
          else awayScore++

          const scorer = pickPlayer(atkTeam.players, ['ST', 'CF', 'LW', 'RW', 'AM', 'CM'])
          const assister = pickPlayer(
            atkTeam.players.filter((p) => p.id !== scorer?.id),
            ['AM', 'CM', 'LW', 'RW', 'LB', 'RB']
          )

          if (scorer) {
            const sp = perfMap.get(scorer.id)
            if (sp) {
              sp.goals += 1
              sp.rating = Math.min(10, sp.rating + 1.1)
            }
          }
          if (assister) {
            const ap = perfMap.get(assister.id)
            if (ap) {
              ap.assists += 1
              ap.rating = Math.min(10, ap.rating + 0.6)
            }
          }

          events.push({
            minute: min,
            type: 'GOAL',
            team_id: atkTeam.id,
            player_id: scorer?.id || 'unknown',
            player_name: scorer ? `${scorer.first_name} ${scorer.last_name}` : 'Jogador',
            assist_player_id: assister?.id,
            assist_player_name: assister ? `${assister.first_name} ${assister.last_name}` : undefined,
            description: assister
              ? `GOL! ${scorer?.first_name} ${scorer?.last_name} (assistência de ${assister.last_name})`
              : `GOL! ${scorer?.first_name} ${scorer?.last_name}`,
          })
        } else {
          const gk = pickPlayer(defTeam.players, ['GK'])
          if (gk) {
            const gp = perfMap.get(gk.id)
            if (gp) gp.rating = Math.min(10, gp.rating + 0.25)
          }
          if (Math.random() < 0.35) {
            atkStats.corners += 1
          }
        }
      }
    } else if (actionRoll < 0.72) {
      // Escanteio
      atkStats.corners += 1
    } else if (actionRoll < 0.94) {
      // Falta / Cartão
      defStats.fouls += 1
      const offender = pickPlayer(defTeam.players, ['CB', 'DM', 'LB', 'RB', 'CM'])
      const cardRoll = Math.random()
      if (cardRoll < 0.22) {
        defStats.yellowCards += 1
        if (offender) {
          const op = perfMap.get(offender.id)
          if (op) op.rating = Math.max(4.0, op.rating - 0.3)
        }
        events.push({
          minute: min,
          type: 'YELLOW_CARD',
          team_id: defTeam.id,
          player_id: offender?.id || 'unknown',
          player_name: offender ? `${offender.first_name} ${offender.last_name}` : 'Jogador',
          description: `Cartão amarelo para ${offender?.last_name || 'jogador'}.`,
        })
      } else if (cardRoll < 0.24) {
        defStats.redCards += 1
        if (offender) {
          const op = perfMap.get(offender.id)
          if (op) op.rating = Math.max(3.5, op.rating - 1.2)
        }
        events.push({
          minute: min,
          type: 'RED_CARD',
          team_id: defTeam.id,
          player_id: offender?.id || 'unknown',
          player_name: offender ? `${offender.first_name} ${offender.last_name}` : 'Jogador',
          description: `Cartão vermelho! ${offender?.last_name || 'Jogador'} expulso.`,
        })
      }
    } else {
      // Impedimento
      atkStats.offsides += 1
    }
  }

  const allPerfs = Array.from(perfMap.values()).sort((a, b) => b.rating - a.rating)
  const mvp = allPerfs[0] ? { ...allPerfs[0], rating: Number(allPerfs[0].rating.toFixed(1)) } : null
  const worst =
    allPerfs.length > 0
      ? {
          ...allPerfs[allPerfs.length - 1],
          rating: Number(allPerfs[allPerfs.length - 1].rating.toFixed(1)),
        }
      : null

  const tacticalSummary =
    homeScore > awayScore
      ? `${homeTeam.name} impôs seu jogo (${homePossession}% de posse) e venceu com eficiência.`
      : awayScore > homeScore
      ? `${awayTeam.name} foi letal fora de casa e superou ${homeTeam.name}.`
      : `Partida equilibrada entre ${homeTeam.name} e ${awayTeam.name} (${homePossession}% x ${awayPossession}% de posse).`

  return {
    homeScore,
    awayScore,
    events,
    report: {
      weather,
      homeStats,
      awayStats,
      mvp,
      worstPlayer: worst,
      tacticalSummary,
    },
  }
}
