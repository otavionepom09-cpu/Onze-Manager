import type { PlayerAttributesFM } from '@/lib/constants/football'
import { calculatePositionOverall } from '@/engine/players/overall'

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
  | 'OFFSIDE'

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
  xg?: number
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
  const posOverall = calculatePositionOverall(p.position, p.attributes)
  const normalized = Math.min(98, Math.max(30, posOverall * 0.85 + p.overall * 0.15))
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

/**
 * Calcula o choque tático real entre ataque e defesa (Pedra-Papel-Tesoura tático):
 *  - Contra-ataque / Direto pune severamente times Muito Ofensivos / Linha Alta / Posse!
 *  - Pressão Alta / Gegenpress pune saída de bola de times de Posse!
 *  - Jogo pelas Pontas quebra retrancas (Defensiva / Linha Baixa)!
 *  - Posse sufoca times passivos (Pressão Baixa)!
 */
function getTacticalMatchupBonus(
  atk?: TeamTactics | null,
  def?: TeamTactics | null
): { onTargetBonus: number; goalBonus: number; isCounterPunish: boolean } {
  let onTargetBonus = 0
  let goalBonus = 0
  let isCounterPunish = false

  const atkStyle = atk?.play_style || 'BALANCED'
  const defStyle = def?.play_style || 'BALANCED'
  const defMent = def?.mentality || 'BALANCED'
  const defLine = def?.defensive_line || 'NORMAL'
  const atkPress = atk?.pressing || 'MEDIUM'
  const defPress = def?.pressing || 'MEDIUM'
  const atkMent = atk?.mentality || 'BALANCED'

  // 1. Contra-ataque / Direto punindo time adiantado ou muito ofensivo
  if (
    (atkStyle === 'COUNTER' || atkStyle === 'DIRECT') &&
    (defMent === 'ATTACKING' || defMent === 'VERY_ATTACKING' || defLine === 'HIGH' || defStyle === 'POSSESSION')
  ) {
    onTargetBonus += 0.08
    goalBonus += defMent === 'VERY_ATTACKING' || defLine === 'HIGH' ? 0.12 : 0.08
    isCounterPunish = true
  }

  // 2. Gegenpress / Pressão Alta roubando bola na saída de time de Posse
  if ((atkPress === 'GEGENPRESS' || atkPress === 'HIGH') && defStyle === 'POSSESSION') {
    onTargetBonus += 0.05
    goalBonus += 0.07
  }

  // 3. Jogo pelas Pontas furando retranca fechada
  if (atkStyle === 'WING_PLAY' && (defMent === 'DEFENSIVE' || defMent === 'VERY_DEFENSIVE' || defLine === 'DEEP')) {
    onTargetBonus += 0.06
    goalBonus += 0.08
  }

  // 4. Posse de bola envolvendo time que marca baixo demais sem contra-ataque
  if (atkStyle === 'POSSESSION' && defPress === 'LOW' && defStyle !== 'COUNTER') {
    onTargetBonus += 0.05
    goalBonus += 0.06
  }

  // 5. Time muito ofensivo cria mais volume, mas retranca bem fechada contra ataque central segura mais
  if (atkMent === 'VERY_ATTACKING') {
    onTargetBonus += 0.04
    goalBonus += 0.04
  } else if (atkMent === 'VERY_DEFENSIVE' && atkStyle !== 'COUNTER') {
    goalBonus -= 0.06
  }

  return { onTargetBonus, goalBonus, isCounterPunish }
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

  const openGameBoost =
    homeTeam.tactics?.mentality === 'ATTACKING' ||
    homeTeam.tactics?.mentality === 'VERY_ATTACKING' ||
    awayTeam.tactics?.mentality === 'ATTACKING' ||
    awayTeam.tactics?.mentality === 'VERY_ATTACKING'
      ? 0.04
      : 0

  for (let min = 1; min <= 90; min++) {
    const roll = Math.random()
    if (roll > 0.33 + openGameBoost) continue

    const isHomeAction = Math.random() < homePossession / 100
    const atkTeam = isHomeAction ? homeTeam : awayTeam
    const defTeam = isHomeAction ? awayTeam : homeTeam
    const atkStats = isHomeAction ? homeStats : awayStats
    const defStats = isHomeAction ? awayStats : homeStats
    const teamDiff = isHomeAction ? diff : -diff
    const matchup = getTacticalMatchupBonus(atkTeam.tactics, defTeam.tactics)

    const actionRoll = Math.random()

    // Finalização / Chance
    if (actionRoll < 0.58) {
      atkStats.shots += 1
      const onTargetChance = Math.max(
        0.26,
        Math.min(0.68, 0.44 + teamDiff / 135 + weatherPacePenalty + matchup.onTargetBonus)
      )

      if (Math.random() < onTargetChance) {
        atkStats.shotsOnTarget += 1
        const goalChance = Math.max(
          0.18,
          Math.min(0.54, 0.32 + teamDiff / 150 + matchup.goalBonus)
        )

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

// ============================================================================
// MOTOR AO VIVO (MINUTO A MINUTO, xG, MOMENTO, SUBSTITUIÇÕES E PALESTRA)
// ============================================================================

export interface LiveMatchState {
  minute: number
  weather: MatchReport['weather']
  homeTeam: Team
  awayTeam: Team
  homeBench: Player[]
  awayBench: Player[]
  homeSubsUsed: number
  awaySubsUsed: number
  homeScore: number
  awayScore: number
  homeStats: TeamMatchStats
  awayStats: TeamMatchStats
  ballZone: number // 0 = área casa, 50 = meio, 100 = área visitante
  momentum: number // -100..100 (positivo = pressão casa)
  homeMoraleBoost: number
  awayMoraleBoost: number
  events: MatchEvent[]
  performances: Record<string, PlayerPerformance>
  isDerby?: boolean
  derbyName?: string | null
}

export function createLiveMatchState(
  homeTeam: Team,
  awayTeam: Team,
  homeBench: Player[],
  awayBench: Player[],
  options?: { isDerby?: boolean; derbyName?: string | null }
): LiveMatchState {
  const weathers: MatchReport['weather'][] = ['CLEAR', 'CLEAR', 'RAIN', 'HOT', 'COLD']
  const weather = weathers[Math.floor(Math.random() * weathers.length)]

  const performances: Record<string, PlayerPerformance> = {}
  for (const p of homeTeam.players.slice(0, 11)) {
    performances[p.id] = {
      player_id: p.id,
      name: `${p.first_name} ${p.last_name}`,
      team_id: homeTeam.id,
      rating: 6.5,
      goals: 0,
      assists: 0,
    }
  }
  for (const p of awayTeam.players.slice(0, 11)) {
    performances[p.id] = {
      player_id: p.id,
      name: `${p.first_name} ${p.last_name}`,
      team_id: awayTeam.id,
      rating: 6.5,
      goals: 0,
      assists: 0,
    }
  }

  return {
    minute: 0,
    weather,
    homeTeam: { ...homeTeam, players: homeTeam.players.slice(0, 11).map((p) => ({ ...p })) },
    awayTeam: { ...awayTeam, players: awayTeam.players.slice(0, 11).map((p) => ({ ...p })) },
    homeBench: homeBench.map((p) => ({ ...p })),
    awayBench: awayBench.map((p) => ({ ...p })),
    homeSubsUsed: 0,
    awaySubsUsed: 0,
    homeScore: 0,
    awayScore: 0,
    homeStats: {
      possession: 50,
      shots: 0,
      shotsOnTarget: 0,
      corners: 0,
      fouls: 0,
      yellowCards: 0,
      redCards: 0,
      offsides: 0,
      xg: 0,
    },
    awayStats: {
      possession: 50,
      shots: 0,
      shotsOnTarget: 0,
      corners: 0,
      fouls: 0,
      yellowCards: 0,
      redCards: 0,
      offsides: 0,
      xg: 0,
    },
    ballZone: 50,
    momentum: 0,
    homeMoraleBoost: 0,
    awayMoraleBoost: 0,
    events: options?.isDerby
      ? [
          {
            minute: 1,
            type: 'CHANCE',
            team_id: homeTeam.id,
            player_id: 'derby-kickoff',
            description: `🔥 DIA DE CLÁSSICO (${options.derbyName || 'Rivalidade Histórica'})! Estádio pulsando, jogadores no limite e arbitragem atenta!`,
          },
        ]
      : [],
    performances,
    isDerby: Boolean(options?.isDerby),
    derbyName: options?.derbyName || null,
  }
}

export function stepLiveMatchMinute(prev: LiveMatchState): LiveMatchState {
  if (prev.minute >= 90) return prev

  const nextMin = prev.minute + 1
  const derbyDrain = prev.isDerby ? 1.28 : 1.0
  const homePlayers = prev.homeTeam.players.map((p) => ({
    ...p,
    fitness: Math.max(40, (p.fitness ?? 95) - (prev.homeTeam.tactics?.pressing === 'GEGENPRESS' ? 0.28 : 0.16) * derbyDrain),
  }))
  const awayPlayers = prev.awayTeam.players.map((p) => ({
    ...p,
    fitness: Math.max(40, (p.fitness ?? 95) - (prev.awayTeam.tactics?.pressing === 'GEGENPRESS' ? 0.28 : 0.16)),
  }))

  const homeBase =
    homePlayers.length > 0
      ? homePlayers.reduce((acc, p) => acc + getEffectivePlayerRating(p), 0) / homePlayers.length
      : 60
  const awayBase =
    awayPlayers.length > 0
      ? awayPlayers.reduce((acc, p) => acc + getEffectivePlayerRating(p), 0) / awayPlayers.length
      : 60

  const homeTac = getTacticalModifiers(prev.homeTeam.tactics)
  const awayTac = getTacticalModifiers(prev.awayTeam.tactics)

  const homeStrength =
    homeBase + 3.0 + homeTac.attackMod + homeTac.defenseMod * 0.5 + prev.homeMoraleBoost
  const awayStrength =
    awayBase + awayTac.attackMod + awayTac.defenseMod * 0.5 + prev.awayMoraleBoost
  const diff = homeStrength - awayStrength

  const targetHomePoss = Math.max(
    28,
    Math.min(72, Math.round(50 + diff * 0.55 + (homeTac.possessionMod - awayTac.possessionMod)))
  )
  // Suaviza posse ao longo do jogo
  const homePoss = Math.round(prev.homeStats.possession * 0.88 + targetHomePoss * 0.12)
  const awayPoss = 100 - homePoss

  const homeStats: TeamMatchStats = { ...prev.homeStats, possession: homePoss }
  const awayStats: TeamMatchStats = { ...prev.awayStats, possession: awayPoss }
  const events = [...prev.events]
  const performances = { ...prev.performances }

  let homeScore = prev.homeScore
  let awayScore = prev.awayScore
  let ballZone = Math.max(
    10,
    Math.min(90, Math.round(50 + (homePoss - 50) * 0.8 + (Math.random() * 34 - 17)))
  )
  let momentum = Math.max(-100, Math.min(100, Math.round(prev.momentum * 0.8 + (ballZone - 50) * 0.6)))

  const weatherPenalty = prev.weather === 'RAIN' || prev.weather === 'HOT' ? -0.02 : 0
  const openGameBoost =
    prev.homeTeam.tactics?.mentality === 'ATTACKING' ||
    prev.homeTeam.tactics?.mentality === 'VERY_ATTACKING' ||
    prev.awayTeam.tactics?.mentality === 'ATTACKING' ||
    prev.awayTeam.tactics?.mentality === 'VERY_ATTACKING'
      ? 0.04
      : 0

  // Leitura tática dinâmica durante a partida (60' e 74'): quem está perdendo abre linhas; quem vence fora fecha para contra-atacar!
  let nextHomeTactics = prev.homeTeam.tactics
  let nextAwayTactics = prev.awayTeam.tactics
  if (nextMin === 60 || nextMin === 74) {
    if (homeScore < awayScore && nextHomeTactics?.mentality !== 'VERY_ATTACKING') {
      nextHomeTactics = { ...(nextHomeTactics || {}), mentality: 'ATTACKING', defensive_line: 'HIGH' }
      events.push({
        minute: nextMin,
        type: 'CHANCE',
        team_id: prev.homeTeam.id,
        player_id: 'tactics',
        description: `📋 Leitura tática: ${prev.homeTeam.name} adianta as linhas em busca do gol (cuidado com contra-ataques!).`,
      })
    } else if (awayScore < homeScore && nextAwayTactics?.mentality !== 'VERY_ATTACKING') {
      nextAwayTactics = { ...(nextAwayTactics || {}), mentality: 'ATTACKING', defensive_line: 'HIGH' }
      events.push({
        minute: nextMin,
        type: 'CHANCE',
        team_id: prev.awayTeam.id,
        player_id: 'tactics',
        description: `📋 Leitura tática: ${prev.awayTeam.name} vai para cima buscar o resultado — espaço aberto para contra-ataques!`,
      })
    } else if (nextMin === 74 && awayScore > homeScore) {
      nextAwayTactics = { ...(nextAwayTactics || {}), mentality: 'DEFENSIVE', play_style: 'COUNTER', defensive_line: 'DEEP' }
      events.push({
        minute: nextMin,
        type: 'CHANCE',
        team_id: prev.awayTeam.id,
        player_id: 'tactics',
        description: `📋 Leitura tática: ${prev.awayTeam.name} fecha a casinha e aposta no contra-ataque rápido!`,
      })
    }
  }

  if (Math.random() < 0.33 + openGameBoost) {
    const isHomeAction = Math.random() < homePoss / 100
    const atkTeam = isHomeAction ? prev.homeTeam : prev.awayTeam
    const defTeam = isHomeAction ? prev.awayTeam : prev.homeTeam
    const atkPlayers = isHomeAction ? homePlayers : awayPlayers
    const defPlayers = isHomeAction ? awayPlayers : homePlayers
    const atkStats = isHomeAction ? homeStats : awayStats
    const defStats = isHomeAction ? awayStats : homeStats
    const teamDiff = isHomeAction ? diff : -diff
    const matchup = getTacticalMatchupBonus(
      isHomeAction ? nextHomeTactics : nextAwayTactics,
      isHomeAction ? nextAwayTactics : nextHomeTactics
    )

    const actionRoll = Math.random()

    if (actionRoll < 0.58) {
      ballZone = isHomeAction ? 86 : 14
      atkStats.shots += 1
      const shotXG = Number(
        (0.08 + Math.random() * 0.28 + Math.max(0, teamDiff / 260) + Math.max(0, matchup.goalBonus)).toFixed(2)
      )
      atkStats.xg = Number(((atkStats.xg || 0) + shotXG).toFixed(2))

      const onTargetChance = Math.max(
        0.26,
        Math.min(0.68, 0.44 + teamDiff / 135 + weatherPenalty + matchup.onTargetBonus)
      )
      if (Math.random() < onTargetChance) {
        atkStats.shotsOnTarget += 1
        const goalChance = Math.max(
          0.18,
          Math.min(0.54, 0.32 + teamDiff / 150 + matchup.goalBonus)
        )

        if (Math.random() < goalChance) {
          if (Math.random() < 0.06) {
            atkStats.offsides += 1
            const scorer = pickPlayer(atkPlayers, ['ST', 'CF', 'LW', 'RW'])
            events.push({
              minute: nextMin,
              type: 'DISALLOWED_GOAL',
              team_id: atkTeam.id,
              player_id: scorer?.id || 'unknown',
              player_name: scorer ? `${scorer.first_name} ${scorer.last_name}` : 'Atacante',
              description: `VAR anula gol de ${scorer?.last_name || 'atacante'} por impedimento!`,
            })
          } else {
            if (isHomeAction) homeScore++
            else awayScore++
            momentum = isHomeAction ? 90 : -90

            const scorer = pickPlayer(atkPlayers, ['ST', 'CF', 'LW', 'RW', 'AM', 'CM'])
            const assister = pickPlayer(
              atkPlayers.filter((p) => p.id !== scorer?.id),
              ['AM', 'CM', 'LW', 'RW', 'LB', 'RB']
            )

            if (scorer && performances[scorer.id]) {
              performances[scorer.id] = {
                ...performances[scorer.id],
                goals: performances[scorer.id].goals + 1,
                rating: Number(Math.min(10, performances[scorer.id].rating + 1.1).toFixed(1)),
              }
            }
            if (assister && performances[assister.id]) {
              performances[assister.id] = {
                ...performances[assister.id],
                assists: performances[assister.id].assists + 1,
                rating: Number(Math.min(10, performances[assister.id].rating + 0.6).toFixed(1)),
              }
            }

            const counterPrefix = matchup.isCounterPunish
              ? '⚡ CONTRA-ATAQUE FULMINANTE! Defesa adiantada pega no contrapé — '
              : ''
            events.push({
              minute: nextMin,
              type: 'GOAL',
              team_id: atkTeam.id,
              player_id: scorer?.id || 'unknown',
              player_name: scorer ? `${scorer.first_name} ${scorer.last_name}` : 'Jogador',
              assist_player_id: assister?.id,
              assist_player_name: assister ? `${assister.first_name} ${assister.last_name}` : undefined,
              description: assister
                ? `${counterPrefix}GOL! ${scorer?.first_name} ${scorer?.last_name} (assistência de ${assister.last_name})`
                : `${counterPrefix}GOL! ${scorer?.first_name} ${scorer?.last_name}`,
            })
          }
        } else {
          const gk = pickPlayer(defPlayers, ['GK'])
          if (gk && performances[gk.id]) {
            performances[gk.id] = {
              ...performances[gk.id],
              rating: Number(Math.min(10, performances[gk.id].rating + 0.25).toFixed(1)),
            }
          }
          if (Math.random() < 0.45) {
            events.push({
              minute: nextMin,
              type: 'SAVE',
              team_id: defTeam.id,
              player_id: gk?.id || 'unknown',
              player_name: gk ? `${gk.first_name} ${gk.last_name}` : 'Goleiro',
              description: `Grande defesa de ${gk?.last_name || 'goleiro'}!`,
            })
          }
          if (Math.random() < 0.35) atkStats.corners += 1
        }
      }
    } else if (actionRoll < 0.70) {
      atkStats.corners += 1
      ballZone = isHomeAction ? 88 : 12
      if (Math.random() < 0.55) {
        const taker = pickPlayer(atkPlayers, ['LW', 'RW', 'AM', 'CM'])
        events.push({
          minute: nextMin,
          type: 'CORNER',
          team_id: atkTeam.id,
          player_id: taker?.id || 'unknown',
          player_name: taker ? `${taker.first_name} ${taker.last_name}` : 'Jogador',
          description: `Escanteio para o ${atkTeam.name} cobrado por ${taker?.last_name || 'meia'}.`,
        })
      }
    } else if (actionRoll < (prev.isDerby ? 0.91 : 0.89)) {
      defStats.fouls += 1
      const offender = pickPlayer(defPlayers, ['CB', 'DM', 'LB', 'RB', 'CM'])
      const cardRoll = Math.random()
      const yellowThreshold = prev.isDerby ? 0.36 : 0.22
      const redThreshold = prev.isDerby ? 0.392 : 0.235
      if (cardRoll < yellowThreshold) {
        defStats.yellowCards += 1
        if (offender && performances[offender.id]) {
          performances[offender.id] = {
            ...performances[offender.id],
            rating: Number(Math.max(4.0, performances[offender.id].rating - 0.3).toFixed(1)),
          }
        }
        events.push({
          minute: nextMin,
          type: 'YELLOW_CARD',
          team_id: defTeam.id,
          player_id: offender?.id || 'unknown',
          player_name: offender ? `${offender.first_name} ${offender.last_name}` : 'Jogador',
          description: prev.isDerby
            ? `🔥 Entrada duríssima no clássico! Cartão amarelo para ${offender?.last_name || 'jogador'} e clima quente em campo!`
            : `Cartão amarelo para ${offender?.last_name || 'jogador'}.`,
        })
      } else if (cardRoll < redThreshold) {
        defStats.redCards += 1
        if (offender && performances[offender.id]) {
          performances[offender.id] = {
            ...performances[offender.id],
            rating: Number(Math.max(3.5, performances[offender.id].rating - 1.2).toFixed(1)),
          }
        }
        events.push({
          minute: nextMin,
          type: 'RED_CARD',
          team_id: defTeam.id,
          player_id: offender?.id || 'unknown',
          player_name: offender ? `${offender.first_name} ${offender.last_name}` : 'Jogador',
          description: prev.isDerby
            ? `🟥 EXPULSÃO NO CLÁSSICO! ${offender?.last_name || 'Jogador'} perde a cabeça em dividida forte e leva vermelho direto!`
            : `Cartão vermelho! ${offender?.last_name || 'Jogador'} expulso!`,
        })
      }
    } else {
      atkStats.offsides += 1
      const offPlayer = pickPlayer(atkPlayers, ['ST', 'CF', 'LW', 'RW'])
      events.push({
        minute: nextMin,
        type: 'OFFSIDE',
        team_id: atkTeam.id,
        player_id: offPlayer?.id || 'unknown',
        player_name: offPlayer ? `${offPlayer.first_name} ${offPlayer.last_name}` : 'Atacante',
        description: `${atkTeam.name}: ${offPlayer ? `${offPlayer.first_name} ${offPlayer.last_name}` : 'Atacante'} está impedido.`,
      })
    }
  }

  return {
    ...prev,
    minute: nextMin,
    homeTeam: { ...prev.homeTeam, players: homePlayers, tactics: nextHomeTactics },
    awayTeam: { ...prev.awayTeam, players: awayPlayers, tactics: nextAwayTactics },
    homeScore,
    awayScore,
    homeStats,
    awayStats,
    ballZone,
    momentum,
    events,
    performances,
  }
}

export function applyLiveSubstitution(
  state: LiveMatchState,
  side: 'home' | 'away',
  outPlayerId: string,
  inPlayerId: string
): LiveMatchState {
  const subsUsed = side === 'home' ? state.homeSubsUsed : state.awaySubsUsed
  if (subsUsed >= 5) return state

  const team = side === 'home' ? state.homeTeam : state.awayTeam
  const bench = side === 'home' ? state.homeBench : state.awayBench

  const outIdx = team.players.findIndex((p) => p.id === outPlayerId)
  const inIdx = bench.findIndex((p) => p.id === inPlayerId)
  if (outIdx === -1 || inIdx === -1) return state

  const outPlayer = team.players[outIdx]
  const inPlayer = bench[inIdx]

  const nextPlayers = [...team.players]
  nextPlayers[outIdx] = inPlayer
  const nextBench = bench.filter((p) => p.id !== inPlayerId)

  const performances = {
    ...state.performances,
    [inPlayer.id]: state.performances[inPlayer.id] || {
      player_id: inPlayer.id,
      name: `${inPlayer.first_name} ${inPlayer.last_name}`,
      team_id: team.id,
      rating: 6.6,
      goals: 0,
      assists: 0,
    },
  }

  const subEvent: MatchEvent = {
    minute: Math.max(1, state.minute),
    type: 'SUBSTITUTION',
    team_id: team.id,
    player_id: inPlayer.id,
    player_name: `${inPlayer.first_name} ${inPlayer.last_name}`,
    description: `Substituição (${team.name}): entra ${inPlayer.first_name} ${inPlayer.last_name}, sai ${outPlayer.first_name} ${outPlayer.last_name}.`,
  }

  if (side === 'home') {
    return {
      ...state,
      homeTeam: { ...team, players: nextPlayers },
      homeBench: nextBench,
      homeSubsUsed: state.homeSubsUsed + 1,
      events: [...state.events, subEvent],
      performances,
    }
  }

  return {
    ...state,
    awayTeam: { ...team, players: nextPlayers },
    awayBench: nextBench,
    awaySubsUsed: state.awaySubsUsed + 1,
    events: [...state.events, subEvent],
    performances,
  }
}

export function buildFinalMatchResult(state: LiveMatchState): MatchResult {
  const allPerfs = Object.values(state.performances).sort((a, b) => b.rating - a.rating)
  const mvp = allPerfs[0] ? { ...allPerfs[0], rating: Number(allPerfs[0].rating.toFixed(1)) } : null
  const worst =
    allPerfs.length > 0
      ? {
          ...allPerfs[allPerfs.length - 1],
          rating: Number(allPerfs[allPerfs.length - 1].rating.toFixed(1)),
        }
      : null

  const tacticalSummary =
    state.homeScore > state.awayScore
      ? `${state.homeTeam.name} impôs seu jogo (${state.homeStats.possession}% de posse, ${state.homeStats.xg ?? 0} xG) e venceu com autoridade.`
      : state.awayScore > state.homeScore
      ? `${state.awayTeam.name} foi eficiente fora de casa (${state.awayStats.xg ?? 0} xG) e superou ${state.homeTeam.name}.`
      : `Duelo equilibrado entre ${state.homeTeam.name} e ${state.awayTeam.name} (${state.homeStats.possession}% x ${state.awayStats.possession}% de posse).`

  return {
    homeScore: state.homeScore,
    awayScore: state.awayScore,
    events: state.events,
    report: {
      weather: state.weather,
      homeStats: state.homeStats,
      awayStats: state.awayStats,
      mvp,
      worstPlayer: worst,
      tacticalSummary,
    },
  }
}
