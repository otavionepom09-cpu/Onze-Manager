'use client'

import { useEffect, useRef } from 'react'
import type { MatchEvent, Player } from '@/engine/match/simulator'
import { assignSquadJerseyNumbers } from '@/lib/constants/realJerseyNumbers'
import { getPositionOrder } from '@/lib/i18n/positions'

interface LivePitch2DProps {
  homeName: string
  awayName: string
  homeColor?: string | null
  awayColor?: string | null
  homePlayers: Player[]
  awayPlayers: Player[]
  minute: number
  isRunning: boolean
  speedMs?: number
  homeMentality?: string
  awayMentality?: string
  lastEvent?: MatchEvent | null
  homeTeamId: string
  homePossession: number
  onPossessionSideChange?: (side: 'home' | 'away') => void
}

// Formação 4-3-3 bem espaçada e 100% no próprio campo no pontapé inicial (x <= 48) — Casa ataca esq -> dir
const HOME_ANCHORS = [
  { x: 5.5, y: 50, role: 'GK' },
  { x: 18.5, y: 15, role: 'DEF' },
  { x: 16.5, y: 38, role: 'DEF' },
  { x: 16.5, y: 62, role: 'DEF' },
  { x: 18.5, y: 85, role: 'DEF' },
  { x: 32, y: 24, role: 'MID' },
  { x: 29, y: 50, role: 'MID' },
  { x: 32, y: 76, role: 'MID' },
  { x: 44.5, y: 18, role: 'ATT' },
  { x: 47.5, y: 50, role: 'ATT' },
  { x: 44.5, y: 82, role: 'ATT' },
]

// Visitante 100% no seu campo no pontapé inicial (x >= 52), respeitando o círculo central
const AWAY_ANCHORS = [
  { x: 94.5, y: 50, role: 'GK' },
  { x: 81.5, y: 85, role: 'DEF' },
  { x: 83.5, y: 62, role: 'DEF' },
  { x: 83.5, y: 38, role: 'DEF' },
  { x: 81.5, y: 15, role: 'DEF' },
  { x: 68, y: 76, role: 'MID' },
  { x: 71, y: 50, role: 'MID' },
  { x: 68, y: 24, role: 'MID' },
  { x: 55.5, y: 82, role: 'ATT' },
  { x: 59.5, y: 50, role: 'ATT' },
  { x: 55.5, y: 18, role: 'ATT' },
]

function orderSquadForPitch(list: Player[]): Player[] {
  return [...list].sort((a, b) => getPositionOrder(a.position) - getPositionOrder(b.position))
}

interface SimPlayer {
  x: number
  y: number
  vx: number
  vy: number
  anchorX: number
  anchorY: number
  role: string
  side: 'home' | 'away'
  index: number
  num: number
  name: string
  seed: number
}

interface BallState {
  x: number
  y: number
  z: number
  startX: number
  startY: number
  targetX: number
  targetY: number
  flightT: number // 0..1 progresso suave do passe/chute
  flightDuration: number
  inFlight: boolean
  isShot: boolean
  carrierSide: 'home' | 'away'
  carrierIdx: number
  prevCarrierIdx: number
  targetSide: 'home' | 'away'
  targetIdx: number
  holdTimer: number
  passCount: number
  trail: { x: number; y: number }[]
}

interface CanvasBanner {
  text: string
  bg: string
  fg: string
  border: string
  timer: number
}

interface OffsideState {
  timer: number
  lineX: number
  atkX: number
  atkY: number
}

interface VarState {
  timer: number
  phase: 'MONITOR' | 'DISALLOWED' | 'CONFIRMED'
  defX: number
  atkX: number
  refX: number
  refY: number
}

interface ScriptStep {
  kind: 'PASS' | 'SHOT' | 'OFFSIDE_PASS'
  toSide: 'home' | 'away'
  toIdx: number
  fixedTargetX?: number
  fixedTargetY?: number
  prepTargetX?: number
  prepTargetY?: number
  holdAfter?: number
  onLaunch?: () => void
  onArrive?: () => void
}

function shortSurname(p?: Player, fallback?: string): string {
  if (!p) return fallback || ''
  const last = (p.last_name || '').trim()
  const first = (p.first_name || '').trim()
  if (last) return last.split(' ')[0].slice(0, 12)
  return first.slice(0, 12)
}

export function LivePitch2D({
  homeName,
  awayName,
  homeColor,
  awayColor,
  homePlayers,
  awayPlayers,
  minute,
  isRunning,
  speedMs = 450,
  homeMentality = 'BALANCED',
  awayMentality = 'BALANCED',
  lastEvent,
  homeTeamId,
  homePossession,
  onPossessionSideChange,
}: LivePitch2DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sizeRef = useRef<{ w: number; h: number }>({ w: 640, h: 400 })

  const hFill = homeColor && homeColor !== '#000000' && homeColor !== '#111111' ? homeColor : '#f8fafc'
  const aFill = '#0f172a'
  const aBorder = awayColor && awayColor !== '#000000' ? awayColor : '#ffffff'

  const propsRef = useRef({
    isRunning,
    minute,
    speedMs,
    homeMentality,
    awayMentality,
    homePossession,
    hFill,
    aFill,
    aBorder,
    onPossessionSideChange,
  })
  propsRef.current = {
    isRunning,
    minute,
    speedMs,
    homeMentality,
    awayMentality,
    homePossession,
    hFill,
    aFill,
    aBorder,
    onPossessionSideChange,
  }

  const simRef = useRef<{
    players: SimPlayer[]
    ball: BallState
    attackPhase: number // -1 (visitante no ataque) .. +1 (casa no ataque)
    goalFlashTimer: number
    goalFlashSide: 'home' | 'away' | null
    offside: OffsideState | null
    varState: VarState | null
    banner: CanvasBanner | null
    script: ScriptStep[]
    activeArriveCb: (() => void) | null
    lastEventKey: string
    lastPossReportTime: number
    lastPossReported: 'home' | 'away'
  } | null>(null)

  if (!simRef.current) {
    const orderedHome = orderSquadForPitch(homePlayers)
    const orderedAway = orderSquadForPitch(awayPlayers)
    const homeNums = assignSquadJerseyNumbers(orderedHome)
    const awayNums = assignSquadJerseyNumbers(orderedAway)

    const players: SimPlayer[] = [
      ...HOME_ANCHORS.map((a, idx) => ({
        x: a.x,
        y: a.y,
        vx: 0,
        vy: 0,
        anchorX: a.x,
        anchorY: a.y,
        role: a.role,
        side: 'home' as const,
        index: idx,
        num: orderedHome[idx] ? homeNums[orderedHome[idx].id] ?? idx + 1 : idx + 1,
        name: shortSurname(orderedHome[idx], `${homeName.slice(0, 3)}${idx + 1}`),
        seed: idx * 1.37 + 0.5,
      })),
      ...AWAY_ANCHORS.map((a, idx) => ({
        x: a.x,
        y: a.y,
        vx: 0,
        vy: 0,
        anchorX: a.x,
        anchorY: a.y,
        role: a.role,
        side: 'away' as const,
        index: idx,
        num: orderedAway[idx] ? awayNums[orderedAway[idx].id] ?? idx + 1 : idx + 1,
        name: shortSurname(orderedAway[idx], `${awayName.slice(0, 3)}${idx + 1}`),
        seed: idx * 1.73 + 4.1,
      })),
    ]

    simRef.current = {
      players,
      ball: {
        x: 50,
        y: 50,
        z: 0,
        startX: 50,
        startY: 50,
        targetX: 34,
        targetY: 50,
        flightT: 0,
        flightDuration: 0.45,
        inFlight: false,
        isShot: false,
        carrierSide: 'home',
        carrierIdx: 9,
        prevCarrierIdx: -1,
        targetSide: 'home',
        targetIdx: 6,
        holdTimer: 0.35,
        passCount: 0,
        trail: [],
      },
      attackPhase: 0,
      goalFlashTimer: 0,
      goalFlashSide: null,
      offside: null,
      varState: null,
      banner: null,
      script: [],
      activeArriveCb: null,
      lastEventKey: '',
      lastPossReportTime: 0,
      lastPossReported: 'home',
    }
  }

  // Atualiza nomes e números em substituições ao vivo (ordenados por posição!)
  useEffect(() => {
    const sim = simRef.current
    if (!sim) return
    const orderedHome = orderSquadForPitch(homePlayers)
    const orderedAway = orderSquadForPitch(awayPlayers)
    const homeNums = assignSquadJerseyNumbers(orderedHome)
    const awayNums = assignSquadJerseyNumbers(orderedAway)
    for (const p of sim.players) {
      const src = p.side === 'home' ? orderedHome[p.index] : orderedAway[p.index]
      if (src) {
        p.name = shortSurname(src, p.name)
        p.num = (p.side === 'home' ? homeNums[src.id] : awayNums[src.id]) ?? p.num
      }
    }
  }, [homePlayers, awayPlayers])

  // Coreografia passo-a-passo de jogadas reais (ZERO teleporte de bola ou jogador!)
  useEffect(() => {
    const sim = simRef.current
    if (!sim || !lastEvent) return
    const evKey = `${lastEvent.minute}-${lastEvent.type}-${lastEvent.player_id}-${lastEvent.description}`
    if (sim.lastEventKey === evKey) return
    sim.lastEventKey = evKey

    const isHomeEv = lastEvent.team_id === homeTeamId
    const atkSide: 'home' | 'away' = isHomeEv ? 'home' : 'away'
    const defSide: 'home' | 'away' = isHomeEv ? 'away' : 'home'
    const dir = isHomeEv ? 1 : -1
    const wingerIdx = lastEvent.minute % 2 === 0 ? 8 : 10
    const wingerY = wingerIdx === 8 ? (isHomeEv ? 18 : 82) : isHomeEv ? 82 : 18

    // Não interrompe uma jogada de GOL ou VAR que já está acontecendo na tela!
    if (sim.script.length > 0 && lastEvent.type !== 'GOAL' && lastEvent.type !== 'DISALLOWED_GOAL') {
      return
    }

    // Se a bola está com o adversário, começa com uma interceptação realista pelo jogador mais próximo do time atacante!
    const buildRecoveryPrefix = (): ScriptStep[] => {
      if (sim.ball.carrierSide === atkSide) return []
      let nearest = sim.players.find((p) => p.side === atkSide && p.index === 6)
      let bestDist = 999
      for (const p of sim.players) {
        if (p.side !== atkSide || p.role === 'GK') continue
        const d = Math.hypot(p.x - sim.ball.x, p.y - sim.ball.y)
        if (d < bestDist) {
          bestDist = d
          nearest = p
        }
      }
      if (!nearest) return []
      return [
        {
          kind: 'PASS',
          toSide: atkSide,
          toIdx: nearest.index,
          prepTargetX: Math.max(12, Math.min(88, sim.ball.x + dir * 4)),
          prepTargetY: sim.ball.y,
          holdAfter: 0.22,
        },
      ]
    }

    if (lastEvent.type === 'OFFSIDE') {
      const defLine = sim.players
        .filter((p) => p.side === defSide && p.role === 'DEF')
        .sort((a, b) => (isHomeEv ? b.x - a.x : a.x - b.x))
      const lastDef = defLine[0]
      const lineX = lastDef ? Math.max(24, Math.min(76, lastDef.x)) : isHomeEv ? 72 : 28
      const atkX = Math.max(12, Math.min(88, lineX + dir * 5))
      const atkY = 38 + ((lastEvent.minute * 13) % 24)

      sim.attackPhase = isHomeEv ? 0.65 : -0.65
      sim.script = [
        ...buildRecoveryPrefix(),
        {
          kind: 'PASS',
          toSide: atkSide,
          toIdx: 6,
          prepTargetX: isHomeEv ? 54 : 46,
          prepTargetY: 50,
          holdAfter: 0.26,
        },
        {
          kind: 'OFFSIDE_PASS',
          toSide: atkSide,
          toIdx: 9,
          fixedTargetX: atkX,
          fixedTargetY: atkY,
          prepTargetX: atkX,
          prepTargetY: atkY,
          holdAfter: 1.2,
          onLaunch: () => {
            sim.offside = { timer: 2.3, lineX, atkX, atkY }
          },
          onArrive: () => {
            sim.ball.carrierSide = defSide
            sim.ball.carrierIdx = lastDef ? lastDef.index : 2
            sim.banner = {
              text: '🚩 Impedimento — Bandeirinha levantou!',
              bg: 'rgba(10, 15, 28, 0.92)',
              fg: '#facc15',
              border: '#facc15',
              timer: 2.0,
            }
          },
        },
      ]
      sim.ball.holdTimer = Math.min(sim.ball.holdTimer, 0.15)
      return
    }

    if (lastEvent.type === 'GOAL' || lastEvent.type === 'DISALLOWED_GOAL') {
      const isDisallowed = lastEvent.type === 'DISALLOWED_GOAL'
      const goalX = isHomeEv ? 97.4 : 2.6
      const goalY = 46 + (lastEvent.minute % 2 === 0 ? 6 : -2)

      sim.attackPhase = isHomeEv ? 0.95 : -0.95
      sim.script = [
        ...buildRecoveryPrefix(),
        {
          kind: 'PASS',
          toSide: atkSide,
          toIdx: 6,
          prepTargetX: isHomeEv ? 55 : 45,
          prepTargetY: 50,
          holdAfter: 0.22,
        },
        {
          kind: 'PASS',
          toSide: atkSide,
          toIdx: wingerIdx,
          prepTargetX: isHomeEv ? 76 : 24,
          prepTargetY: wingerY,
          holdAfter: 0.24,
        },
        {
          kind: 'PASS',
          toSide: atkSide,
          toIdx: 9,
          prepTargetX: isHomeEv ? 85 : 15,
          prepTargetY: 48,
          holdAfter: 0.22,
        },
        {
          kind: 'SHOT',
          toSide: defSide,
          toIdx: 0,
          fixedTargetX: goalX,
          fixedTargetY: goalY,
          holdAfter: 1.5,
          onArrive: () => {
            if (isDisallowed) {
              const defX = isHomeEv ? 79 : 21
              const atkX = isHomeEv ? 82.5 : 17.5
              sim.varState = { timer: 3.0, phase: 'MONITOR', defX, atkX, refX: 50, refY: 50 }
              sim.banner = {
                text: '📺 ÁRBITRO NO MONITOR DO VAR — CHECANDO IMPEDIMENTO',
                bg: 'rgba(10, 15, 28, 0.95)',
                fg: '#38bdf8',
                border: '#38bdf8',
                timer: 3.0,
              }
            } else {
              sim.goalFlashTimer = 2.6
              sim.goalFlashSide = atkSide
              sim.banner = {
                text: `⚽ GOOOL! ${lastEvent.player_name || (isHomeEv ? homeName : awayName)} (${lastEvent.minute}')`,
                bg: '#facc15',
                fg: '#090d16',
                border: '#ffffff',
                timer: 2.8,
              }
            }
          },
        },
      ]
      sim.ball.holdTimer = Math.min(sim.ball.holdTimer, 0.12)
      return
    }

    if (lastEvent.type === 'SAVE' || lastEvent.type === 'CHANCE' || lastEvent.type === 'PENALTY') {
      const targetX = isHomeEv ? 94.5 : 5.5
      const targetY = 45 + ((lastEvent.minute * 5) % 10)
      sim.attackPhase = isHomeEv ? 0.9 : -0.9
      sim.script = [
        ...buildRecoveryPrefix(),
        {
          kind: 'PASS',
          toSide: atkSide,
          toIdx: wingerIdx,
          prepTargetX: isHomeEv ? 73 : 27,
          prepTargetY: wingerY,
          holdAfter: 0.22,
        },
        {
          kind: 'PASS',
          toSide: atkSide,
          toIdx: 9,
          prepTargetX: isHomeEv ? 83 : 17,
          prepTargetY: 50,
          holdAfter: 0.22,
        },
        {
          kind: 'SHOT',
          toSide: defSide,
          toIdx: 0,
          fixedTargetX: targetX,
          fixedTargetY: targetY,
          holdAfter: 0.75,
          onArrive: () => {
            sim.banner = {
              text:
                lastEvent.type === 'PENALTY'
                  ? `🎯 PÊNALTI — ${isHomeEv ? homeName : awayName}`
                  : lastEvent.type === 'SAVE'
                  ? `🧤 GRANDE DEFESA!`
                  : `⚡ CHANCE PERIGOSA — ${isHomeEv ? homeName : awayName}`,
              bg: 'rgba(10, 15, 28, 0.9)',
              fg: '#34d399',
              border: '#34d399',
              timer: 1.7,
            }
          },
        },
      ]
      sim.ball.holdTimer = Math.min(sim.ball.holdTimer, 0.15)
      return
    }

    if (lastEvent.type === 'CORNER') {
      // 3 origens reais de escanteio no futebol (alternadas pelo minuto):
      // 0 = Chute de fora da área espalmado pelo goleiro pela linha de fundo
      // 1 = Ponta chega à linha de fundo, tenta o cruzamento e o lateral/zagueiro trava p/ escanteio
      // 2 = Cruzamento na área -> cabeçada do atacante -> defesaça do goleiro desviando p/ escanteio
      const variant = lastEvent.minute % 3
      const cornerX = isHomeEv ? 96 : 4
      const cornerY = wingerY < 50 ? 6 : 94
      const defFullbackIdx = wingerIdx === 8 ? 4 : 1
      const defCenterBackIdx = 2
      sim.attackPhase = isHomeEv ? 0.92 : -0.92

      const cornerDeliverySteps: ScriptStep[] = [
        // Cobrança levantada na pequena área para o centroavante disputar
        {
          kind: 'PASS',
          toSide: atkSide,
          toIdx: 9,
          fixedTargetX: isHomeEv ? 87 : 13,
          fixedTargetY: 48,
          prepTargetX: isHomeEv ? 87 : 13,
          prepTargetY: 48,
          holdAfter: 0.16,
        },
        // Disputa aérea: zagueiro afasta o perigo da área de cabeça
        {
          kind: 'PASS',
          toSide: defSide,
          toIdx: defCenterBackIdx,
          prepTargetX: isHomeEv ? 82 : 18,
          prepTargetY: 50,
          holdAfter: 0.35,
        },
      ]

      if (variant === 0) {
        // Origem 1: Chute de fora da área -> Goleiro espalma pela linha de fundo -> Escanteio!
        sim.script = [
          ...buildRecoveryPrefix(),
          {
            kind: 'PASS',
            toSide: atkSide,
            toIdx: 7,
            prepTargetX: isHomeEv ? 72 : 28,
            prepTargetY: 42,
            holdAfter: 0.2,
          },
          {
            kind: 'SHOT',
            toSide: defSide,
            toIdx: 0,
            fixedTargetX: isHomeEv ? 94.2 : 5.8,
            fixedTargetY: cornerY < 50 ? 44 : 56,
            holdAfter: 0.1,
            onArrive: () => {
              sim.banner = {
                text: `🧤 Chute de fora! Goleiro espalma p/ escanteio`,
                bg: 'rgba(10, 15, 28, 0.9)',
                fg: '#38bdf8',
                border: '#38bdf8',
                timer: 1.5,
              }
            },
          },
          {
            kind: 'PASS',
            toSide: atkSide,
            toIdx: wingerIdx,
            fixedTargetX: cornerX,
            fixedTargetY: cornerY,
            prepTargetX: cornerX,
            prepTargetY: cornerY,
            holdAfter: 0.45,
            onArrive: () => {
              sim.banner = {
                text: `🚩 Escanteio — ${isHomeEv ? homeName : awayName}`,
                bg: 'rgba(10, 15, 28, 0.88)',
                fg: '#34d399',
                border: '#34d399',
                timer: 1.6,
              }
            },
          },
          ...cornerDeliverySteps,
        ]
      } else if (variant === 1) {
        // Origem 2: Ponta acelera até a linha de fundo -> Cruzamento travado pelo lateral -> Escanteio!
        sim.script = [
          ...buildRecoveryPrefix(),
          {
            kind: 'PASS',
            toSide: atkSide,
            toIdx: wingerIdx,
            prepTargetX: isHomeEv ? 82 : 18,
            prepTargetY: wingerY,
            holdAfter: 0.22,
          },
          {
            kind: 'PASS',
            toSide: defSide,
            toIdx: defFullbackIdx,
            prepTargetX: isHomeEv ? 90 : 10,
            prepTargetY: wingerY < 50 ? 20 : 80,
            holdAfter: 0.12,
          },
          {
            kind: 'PASS',
            toSide: atkSide,
            toIdx: wingerIdx,
            fixedTargetX: cornerX,
            fixedTargetY: cornerY,
            prepTargetX: cornerX,
            prepTargetY: cornerY,
            holdAfter: 0.45,
            onArrive: () => {
              sim.banner = {
                text: `🛡️ Cruzamento travado! 🚩 Escanteio — ${isHomeEv ? homeName : awayName}`,
                bg: 'rgba(10, 15, 28, 0.88)',
                fg: '#34d399',
                border: '#34d399',
                timer: 1.8,
              }
            },
          },
          ...cornerDeliverySteps,
        ]
      } else {
        // Origem 3: Cruzamento na área -> Cabeçada do centroavante -> Goleiro desvia p/ escanteio!
        sim.script = [
          ...buildRecoveryPrefix(),
          {
            kind: 'PASS',
            toSide: atkSide,
            toIdx: wingerIdx,
            prepTargetX: isHomeEv ? 78 : 22,
            prepTargetY: wingerY,
            holdAfter: 0.2,
          },
          {
            kind: 'PASS',
            toSide: atkSide,
            toIdx: 9,
            prepTargetX: isHomeEv ? 85 : 15,
            prepTargetY: 50,
            holdAfter: 0.14,
          },
          {
            kind: 'SHOT',
            toSide: defSide,
            toIdx: 0,
            fixedTargetX: isHomeEv ? 94.5 : 5.5,
            fixedTargetY: cornerY < 50 ? 45 : 55,
            holdAfter: 0.1,
            onArrive: () => {
              sim.banner = {
                text: `🧤 Defesaça na cabeçada! Bola sai p/ escanteio`,
                bg: 'rgba(10, 15, 28, 0.9)',
                fg: '#38bdf8',
                border: '#38bdf8',
                timer: 1.5,
              }
            },
          },
          {
            kind: 'PASS',
            toSide: atkSide,
            toIdx: wingerIdx,
            fixedTargetX: cornerX,
            fixedTargetY: cornerY,
            prepTargetX: cornerX,
            prepTargetY: cornerY,
            holdAfter: 0.45,
            onArrive: () => {
              sim.banner = {
                text: `🚩 Escanteio — ${isHomeEv ? homeName : awayName}`,
                bg: 'rgba(10, 15, 28, 0.88)',
                fg: '#34d399',
                border: '#34d399',
                timer: 1.6,
              }
            },
          },
          ...cornerDeliverySteps,
        ]
      }

      sim.ball.holdTimer = Math.min(sim.ball.holdTimer, 0.15)
      return
    }

    if (lastEvent.type === 'YELLOW_CARD' || lastEvent.type === 'RED_CARD') {
      sim.banner = {
        text:
          lastEvent.type === 'RED_CARD'
            ? `🟥 Cartão Vermelho: ${lastEvent.player_name || ''}`
            : `🟨 Cartão Amarelo: ${lastEvent.player_name || ''}`,
        bg: lastEvent.type === 'RED_CARD' ? '#dc2626' : '#facc15',
        fg: lastEvent.type === 'RED_CARD' ? '#ffffff' : '#090d16',
        border: '#ffffff',
        timer: 1.9,
      }
    }
  }, [lastEvent, homeTeamId, homeName, awayName])

  // ResizeObserver sem reflow no loop 60fps
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const updateSize = () => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        sizeRef.current = { w: rect.width, h: rect.height }
      }
    }
    updateSize()
    const ro = new ResizeObserver(updateSize)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [])

  // Loop 60fps ultra-fluido (zero setState, zero layout reflow!)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let lastTs = performance.now()
    let clock = 0

    const launchPass = (sim: NonNullable<typeof simRef.current>, from: SimPlayer, to: SimPlayer, leadForward = true) => {
      const ball = sim.ball
      const dir = to.side === 'home' ? 1 : -1
      const lead = leadForward ? (to.role === 'GK' ? 0 : 2.5 + Math.random() * 4.5) : 0
      ball.startX = ball.x
      ball.startY = ball.y
      ball.targetX = Math.max(7, Math.min(93, to.x + dir * lead))
      ball.targetY = Math.max(9, Math.min(91, to.y + (Math.random() - 0.5) * 5))
      const dist = Math.hypot(ball.targetX - ball.startX, ball.targetY - ball.startY)
      ball.flightT = 0
      ball.flightDuration = Math.max(0.24, Math.min(0.68, dist / 62))
      ball.inFlight = true
      ball.isShot = false
      ball.prevCarrierIdx = from.index
      ball.targetSide = to.side
      ball.targetIdx = to.index
    }

    const drawPitch = (w: number, h: number) => {
      const stripeCount = 12
      const sw = w / stripeCount
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#072214' : '#092a19'
        ctx.fillRect(i * sw, 0, sw + 1, h)
      }

      const padX = w * 0.036
      const padY = h * 0.06
      const pw = w - padX * 2
      const ph = h - padY * 2

      ctx.strokeStyle = 'rgba(255,255,255,0.42)'
      ctx.lineWidth = Math.max(1.2, w * 0.002)

      ctx.strokeRect(padX, padY, pw, ph)
      ctx.beginPath()
      ctx.moveTo(w / 2, padY)
      ctx.lineTo(w / 2, padY + ph)
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(w / 2, h / 2, ph * 0.165, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, 2.3, 0, Math.PI * 2)
      ctx.fill()

      const boxW = pw * 0.155
      const boxH = ph * 0.58
      const boxY = padY + (ph - boxH) / 2
      ctx.strokeRect(padX, boxY, boxW, boxH)
      ctx.strokeRect(padX + pw - boxW, boxY, boxW, boxH)

      const sixW = pw * 0.055
      const sixH = ph * 0.27
      const sixY = padY + (ph - sixH) / 2
      ctx.strokeRect(padX, sixY, sixW, sixH)
      ctx.strokeRect(padX + pw - sixW, sixY, sixW, sixH)

      const penDist = pw * 0.11
      ctx.beginPath()
      ctx.arc(padX + penDist, h / 2, 2, 0, Math.PI * 2)
      ctx.arc(padX + pw - penDist, h / 2, 2, 0, Math.PI * 2)
      ctx.fill()

      ctx.beginPath()
      ctx.arc(padX + penDist, h / 2, ph * 0.14, -0.68, 0.68)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(padX + pw - penDist, h / 2, ph * 0.14, Math.PI - 0.68, Math.PI + 0.68)
      ctx.stroke()

      const goalH = ph * 0.18
      const goalY = padY + (ph - goalH) / 2
      const goalD = padX * 0.55
      ctx.fillStyle = 'rgba(255,255,255,0.08)'
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.fillRect(padX - goalD, goalY, goalD, goalH)
      ctx.strokeRect(padX - goalD, goalY, goalD, goalH)
      ctx.fillRect(padX + pw, goalY, goalD, goalH)
      ctx.strokeRect(padX + pw, goalY, goalD, goalH)

      // Monitor do VAR na lateral inferior
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'
      ctx.fillRect(w / 2 - 14, h - padY + 3, 28, 10)
      ctx.strokeRect(w / 2 - 14, h - padY + 3, 28, 10)
      ctx.fillStyle = 'rgba(226, 232, 240, 0.75)'
      ctx.font = '800 7px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('VAR', w / 2, h - padY + 8)
    }

    const stepSimulation = (rawDt: number, nowMs: number) => {
      const sim = simRef.current
      if (!sim) return
      const { isRunning: running, speedMs: spd, homePossession: hPoss, onPossessionSideChange: onPoss } = propsRef.current

      // Escala de fluidez coerente com 1x (450ms), 2x (220ms) e 4x (80ms)
      const tempo = spd <= 100 ? 1.65 : spd <= 250 ? 1.3 : 1.0
      const dt = rawDt * tempo

      if (sim.banner) {
        sim.banner.timer = Math.max(0, sim.banner.timer - rawDt)
        if (sim.banner.timer === 0) sim.banner = null
      }
      if (sim.offside) {
        sim.offside.timer = Math.max(0, sim.offside.timer - rawDt)
        if (sim.offside.timer === 0) sim.offside = null
      }
      if (sim.varState) {
        sim.varState.timer = Math.max(0, sim.varState.timer - rawDt)
        if (sim.varState.phase === 'MONITOR') {
          sim.varState.refX += (50 - sim.varState.refX) * Math.min(1, rawDt * 4.5)
          sim.varState.refY += (95 - sim.varState.refY) * Math.min(1, rawDt * 4.5)
          if (sim.varState.timer < 1.6) {
            sim.varState.phase = 'DISALLOWED'
            sim.banner = {
              text: '📺 VAR: GOL ANULADO — IMPEDIMENTO!',
              bg: '#dc2626',
              fg: '#ffffff',
              border: '#ffffff',
              timer: 1.6,
            }
          }
        }
        if (sim.varState.timer === 0) sim.varState = null
      }
      if (sim.goalFlashTimer > 0) {
        sim.goalFlashTimer = Math.max(0, sim.goalFlashTimer - rawDt)
      }

      if (!running) return
      clock += dt
      const ball = sim.ball

      // Notifica posse no cabeçalho no máximo 1x a cada 2.2s (evita re-renders pesados!)
      if (
        onPoss &&
        sim.lastPossReported !== ball.carrierSide &&
        nowMs - sim.lastPossReportTime > 2200
      ) {
        sim.lastPossReported = ball.carrierSide
        sim.lastPossReportTime = nowMs
        onPoss(ball.carrierSide)
      }

      // Avança onda ofensiva (box-to-box contínuo!)
      const desiredPhase = ball.carrierSide === 'home' ? 0.85 : -0.85
      sim.attackPhase += (desiredPhase - sim.attackPhase) * Math.min(1, dt * 0.65)

      // 1. Física da bola com interpolação suave (ease-out cúbico!)
      if (ball.inFlight) {
        ball.flightT = Math.min(1, ball.flightT + dt / Math.max(0.15, ball.flightDuration))
        const ease = 1 - Math.pow(1 - ball.flightT, 2.2)
        ball.x = ball.startX + (ball.targetX - ball.startX) * ease
        ball.y = ball.startY + (ball.targetY - ball.startY) * ease
        ball.z = Math.sin(ball.flightT * Math.PI) * (ball.isShot ? 1.45 : 0.85)

        if (ball.flightT >= 1) {
          ball.inFlight = false
          ball.z = 0
          ball.carrierSide = ball.targetSide
          ball.carrierIdx = ball.targetIdx
          ball.holdTimer = ball.isShot ? 0.55 : 0.32 + Math.random() * 0.45
          ball.isShot = false
          if (sim.activeArriveCb) {
            const cb = sim.activeArriveCb
            sim.activeArriveCb = null
            cb()
          }
        }
      } else {
        const carrier = sim.players.find(
          (p) => p.side === ball.carrierSide && p.index === ball.carrierIdx
        )
        if (carrier) {
          const dir = carrier.side === 'home' ? 1 : -1
          ball.x += (carrier.x + dir * 1.45 - ball.x) * Math.min(1, dt * 18)
          ball.y += (carrier.y + Math.sin(clock * 8) * 0.45 - ball.y) * Math.min(1, dt * 18)
          ball.z = 0

          ball.holdTimer -= dt
          if (ball.holdTimer <= 0 && !sim.offside) {
            // Prioridade 1: se houver jogada coreografada na fila, executa o próximo passe/chute passo a passo!
            if (sim.script.length > 0) {
              const step = sim.script.shift()!
              const targetPlayer = sim.players.find(
                (p) => p.side === step.toSide && p.index === step.toIdx
              )
              ball.startX = ball.x
              ball.startY = ball.y
              ball.targetX = step.fixedTargetX ?? (targetPlayer ? targetPlayer.x : 50)
              ball.targetY = step.fixedTargetY ?? (targetPlayer ? targetPlayer.y : 50)
              const dist = Math.hypot(ball.targetX - ball.startX, ball.targetY - ball.startY)
              ball.flightT = 0
              ball.flightDuration = Math.max(0.24, Math.min(0.65, dist / (step.kind === 'SHOT' ? 66 : 52)))
              ball.inFlight = true
              ball.isShot = step.kind === 'SHOT'
              ball.prevCarrierIdx = carrier.index
              ball.targetSide = step.toSide
              ball.targetIdx = step.toIdx
              ball.holdTimer = step.holdAfter ?? 0.22
              sim.activeArriveCb = step.onArrive ?? null
              if (step.onLaunch) step.onLaunch()
            } else {
              ball.passCount += 1
              const homeBias = (hPoss || 50) / 100
              const inBox = (carrier.side === 'home' && carrier.x > 78) || (carrier.side === 'away' && carrier.x < 22)
              const turnoverBase = inBox ? 0.42 : ball.passCount >= 5 ? 0.35 : 0.16
              const turnoverChance =
                carrier.side === 'home'
                  ? turnoverBase * (1.25 - homeBias)
                  : turnoverBase * (0.25 + homeBias)

              const oppSide: 'home' | 'away' = carrier.side === 'home' ? 'away' : 'home'
              let closestOpp: SimPlayer | null = null
              let closestOppDist = 999
              for (const p of sim.players) {
                if (p.side !== oppSide || p.index === 0) continue
                const d = Math.hypot(p.x - ball.x, p.y - ball.y)
                if (d < closestOppDist) {
                  closestOppDist = d
                  closestOpp = p
                }
              }

              // Só há roubada de bola se um marcador realmente estiver perto (<= 16 unidades) — zero teleporte!
              if (closestOpp && closestOppDist <= 16 && Math.random() < turnoverChance) {
                ball.passCount = 0
                launchPass(sim, carrier, closestOpp, false)
              } else {
                // Passe conectado jogador-a-jogador (prioriza companheiros próximos/médios entre 7 e 26 unidades!)
                const dirSign = carrier.side === 'home' ? 1 : -1
                const mates = sim.players.filter(
                  (p) =>
                    p.side === carrier.side &&
                    p.index !== carrier.index &&
                    p.index !== ball.prevCarrierIdx &&
                    (carrier.role === 'GK' ? p.index !== 0 : p.index !== 0 || Math.random() < 0.08)
                )
                const ranked = mates.map((m) => {
                  const dist = Math.hypot(m.x - carrier.x, m.y - carrier.y)
                  const forwardGain = (m.x - carrier.x) * dirSign
                  const wideSwitch = Math.abs(m.y - carrier.y) > 16 && dist <= 30 ? 0.5 : 0
                  const distScore = dist >= 7 && dist <= 26 ? 2.6 : dist <= 32 ? 1.1 : -2.5
                  return {
                    m,
                    score: distScore + Math.max(-1, Math.min(2.2, forwardGain * 0.06)) + wideSwitch + Math.random() * 1.1,
                  }
                })
                ranked.sort((a, b) => b.score - a.score)
                const receiver = ranked[0]?.m || mates[0]
                if (receiver) {
                  launchPass(sim, carrier, receiver, true)
                }
              }
            }
          }
        }
      }

      // Rastro suave da bola
      ball.trail.push({ x: ball.x, y: ball.y })
      if (ball.trail.length > 10) ball.trail.shift()

      // 2. Movimentação tática dos 22 jogadores (box-to-box + separação anti-aglomerado!)
      const atkSide = ball.carrierSide
      const defSide: 'home' | 'away' = atkSide === 'home' ? 'away' : 'home'
      const ballXNorm = (ball.x - 50) / 50
      const ballYNorm = (ball.y - 50) / 50

      // Marcador mais próximo da bola
      let presserIdx = -1
      let presserDist = 999
      for (const p of sim.players) {
        if (p.side !== defSide || p.role === 'GK') continue
        const d = Math.hypot(p.x - ball.x, p.y - ball.y)
        if (d < presserDist) {
          presserDist = d
          presserIdx = p.index
        }
      }

      for (const p of sim.players) {
        const isMyBall = p.side === atkSide
        const isCarrier = !ball.inFlight && isMyBall && p.index === ball.carrierIdx
        const isReceiver = ball.inFlight && p.side === ball.targetSide && p.index === ball.targetIdx
        const dir = p.side === 'home' ? 1 : -1

        // Verifica se este jogador é o próximo receptor da jogada coreografada para já correr ao espaço!
        const nextPrep = sim.script.find(
          (st) => st.toSide === p.side && st.toIdx === p.index && st.prepTargetX !== undefined
        )

        let tx = p.anchorX
        let ty = p.anchorY

        if (p.role === 'GK') {
          tx = p.side === 'home' ? 5.2 + Math.max(0, ballXNorm) * 3 : 94.8 + Math.min(0, ballXNorm) * 3
          ty = 50 + ballYNorm * 14
        } else if (isReceiver) {
          // Receptor ataca o espaço na direção exata onde a bola vai chegar!
          tx = ball.targetX
          ty = ball.targetY
        } else if (nextPrep && nextPrep.prepTargetX !== undefined && nextPrep.prepTargetY !== undefined) {
          // Próximo participante da tabela já se desloca com fluidez para receber o passe!
          tx = nextPrep.prepTargetX
          ty = nextPrep.prepTargetY
        } else if (isCarrier) {
          // Portador conduz a bola para frente em diagonal com fluidez
          tx = Math.max(10, Math.min(90, p.x + dir * 14))
          ty = Math.max(12, Math.min(88, p.y + Math.sin(clock * 2.2 + p.seed) * 11))
        } else if (p.side === defSide && p.index === presserIdx) {
          // Pressão direta no portador da bola
          tx = ball.x - dir * 2.8
          ty = ball.y
        } else {
          // Bloco coletivo flui do campo de defesa até a área adversária + reage à mentalidade (Tudo ou Nada vs Fechar a Casinha)!
          const myMent = p.side === 'home' ? propsRef.current.homeMentality : propsRef.current.awayMentality
          const mentShift =
            myMent === 'VERY_ATTACKING'
              ? dir * 13
              : myMent === 'ATTACKING'
              ? dir * 7
              : myMent === 'VERY_DEFENSIVE'
              ? dir * -13
              : myMent === 'DEFENSIVE'
              ? dir * -7
              : 0
          const waveShift = sim.attackPhase * (p.role === 'DEF' ? 16 : p.role === 'MID' ? 22 : 24)
          const ballShiftX = ballXNorm * 12
          const ballShiftY = ballYNorm * (isMyBall ? 9 : 15)
          const runX = Math.sin(clock * 1.6 + p.seed) * 4.5
          const runY = Math.cos(clock * 1.9 + p.seed) * 5.0

          tx = p.anchorX + waveShift + mentShift + ballShiftX * 0.5 + runX
          ty = p.anchorY + ballShiftY + runY

          if (sim.goalFlashTimer > 0 && sim.goalFlashSide === p.side) {
            tx = tx * 0.5 + ball.x * 0.5
            ty = ty * 0.5 + ball.y * 0.5
          }
        }

        tx = Math.max(5, Math.min(95, tx))
        ty = Math.max(7, Math.min(93, ty))

        // Separação anti-aglomerado otimizada para os 22 jogadores nunca se sobreporem
        let repX = 0
        let repY = 0
        for (const other of sim.players) {
          if (other === p) continue
          const odx = p.x - other.x
          const ody = p.y - other.y
          const d2 = odx * odx + ody * ody
          if (d2 > 0.01 && d2 < 46) {
            const d = Math.sqrt(d2)
            const push = (6.8 - d) * 2.5
            repX += (odx / d) * push
            repY += (ody / d) * push
          }
        }

        const dx = tx - p.x + repX
        const dy = ty - p.y + repY
        const maxSpeed = isReceiver ? 26 : isCarrier ? 20 : p.index === presserIdx ? 22 : 18
        const dist = Math.hypot(dx, dy)
        const desiredVx = dist > 0.2 ? (dx / dist) * Math.min(maxSpeed, dist * 2.6) : 0
        const desiredVy = dist > 0.2 ? (dy / dist) * Math.min(maxSpeed, dist * 2.6) : 0

        p.vx += (desiredVx - p.vx) * Math.min(1, dt * 8)
        p.vy += (desiredVy - p.vy) * Math.min(1, dt * 8)
        p.x = Math.max(4, Math.min(96, p.x + p.vx * dt))
        p.y = Math.max(6, Math.min(94, p.y + p.vy * dt))
      }
    }

    const renderFrame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      stepSimulation(rawDt, now)

      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const { w: cssW, h: cssH } = sizeRef.current
      const targetW = Math.round(cssW * dpr)
      const targetH = Math.round(cssH * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }

      ctx.save()
      ctx.scale(dpr, dpr)
      drawPitch(cssW, cssH)

      const sim = simRef.current
      if (sim) {
        const { hFill: hf, aFill: af, aBorder: ab, isRunning: running, minute: min } = propsRef.current
        const padX = cssW * 0.036
        const padY = cssH * 0.06
        const pw = cssW - padX * 2
        const ph = cssH - padY * 2
        const toX = (nx: number) => padX + (nx / 100) * pw
        const toY = (ny: number) => padY + (ny / 100) * ph

        // Linha tracejada amarela de impedimento
        if (sim.offside) {
          const lx = toX(sim.offside.lineX)
          ctx.save()
          ctx.setLineDash([6, 5])
          ctx.strokeStyle = '#facc15'
          ctx.lineWidth = 2.2
          ctx.beginPath()
          ctx.moveTo(lx, padY)
          ctx.lineTo(lx, padY + ph)
          ctx.stroke()
          ctx.restore()

          const ax = toX(sim.offside.atkX)
          const ay = toY(sim.offside.atkY)
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)'
          ctx.lineWidth = 2.4
          ctx.beginPath()
          ctx.arc(ax, ay, 14 + Math.sin(clock * 10) * 2, 0, Math.PI * 2)
          ctx.stroke()
        }

        // Linhas duplas do VAR + árbitro correndo para o monitor
        if (sim.varState) {
          ctx.save()
          ctx.setLineDash([5, 4])
          ctx.lineWidth = 2
          ctx.strokeStyle = '#38bdf8'
          ctx.beginPath()
          ctx.moveTo(toX(sim.varState.defX), padY)
          ctx.lineTo(toX(sim.varState.defX), padY + ph)
          ctx.stroke()

          ctx.strokeStyle = sim.varState.phase === 'DISALLOWED' ? '#ef4444' : '#10b981'
          ctx.beginPath()
          ctx.moveTo(toX(sim.varState.atkX), padY)
          ctx.lineTo(toX(sim.varState.atkX), padY + ph)
          ctx.stroke()
          ctx.restore()

          const rx = toX(sim.varState.refX)
          const ry = toY(sim.varState.refY)
          ctx.fillStyle = '#facc15'
          ctx.beginPath()
          ctx.arc(rx, ry, 6.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = '#0f172a'
          ctx.lineWidth = 1.6
          ctx.stroke()
          ctx.fillStyle = '#0f172a'
          ctx.font = '900 7px system-ui, sans-serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('R', rx, ry + 0.5)
        }

        // Rastro suave da bola
        const trail = sim.ball.trail
        for (let i = 1; i < trail.length; i++) {
          const frac = i / trail.length
          ctx.strokeStyle =
            sim.goalFlashTimer > 0
              ? `rgba(250, 204, 21, ${frac * 0.75})`
              : `rgba(255, 255, 255, ${frac * 0.35})`
          ctx.lineWidth = Math.max(1.2, frac * 3.2)
          ctx.beginPath()
          ctx.moveTo(toX(trail[i - 1].x), toY(trail[i - 1].y))
          ctx.lineTo(toX(trail[i].x), toY(trail[i].y))
          ctx.stroke()
        }

        // 22 jogadores
        const radius = Math.max(6.8, Math.min(10, cssW * 0.0145))
        for (const p of sim.players) {
          const px = toX(p.x)
          const py = toY(p.y)
          const isCarrier = !sim.ball.inFlight && p.side === sim.ball.carrierSide && p.index === sim.ball.carrierIdx

          if (isCarrier && running) {
            ctx.beginPath()
            ctx.arc(px, py, radius + 3.6 + Math.sin(clock * 9) * 1.3, 0, Math.PI * 2)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
            ctx.lineWidth = 1.5
            ctx.stroke()
          }

          ctx.fillStyle = 'rgba(0,0,0,0.42)'
          ctx.beginPath()
          ctx.ellipse(px, py + radius * 0.72, radius * 0.88, radius * 0.42, 0, 0, Math.PI * 2)
          ctx.fill()

          if (p.role === 'GK') {
            ctx.fillStyle = '#f97316'
            ctx.strokeStyle = '#ffffff'
          } else if (p.side === 'home') {
            ctx.fillStyle = hf
            ctx.strokeStyle = '#ffffff'
          } else {
            ctx.fillStyle = af
            ctx.strokeStyle = ab
          }

          ctx.beginPath()
          ctx.arc(px, py, radius, 0, Math.PI * 2)
          ctx.fill()
          ctx.lineWidth = isCarrier ? 2.2 : 1.7
          ctx.stroke()

          const isLightHome = p.side === 'home' && p.role !== 'GK' && hf.toLowerCase() === '#f8fafc'
          ctx.fillStyle = isLightHome ? '#0f172a' : '#ffffff'
          ctx.font = `800 ${Math.round(radius * 1.02)}px system-ui, sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(String(p.num), px, py + 0.5)

          if (isCarrier && p.name) {
            ctx.font = '700 10.5px system-ui, sans-serif'
            const tw = ctx.measureText(p.name).width + 10
            const bx = px - tw / 2
            const by = py + radius + 4
            ctx.fillStyle = 'rgba(5, 10, 18, 0.86)'
            ctx.beginPath()
            ctx.roundRect(bx, by, tw, 15, 4)
            ctx.fill()
            ctx.fillStyle = '#ffffff'
            ctx.fillText(p.name, px, by + 8)
          }
        }

        // Bola com sombra e elevação 2.5D
        const bx = toX(sim.ball.x)
        const by = toY(sim.ball.y)
        const lift = sim.ball.z * 6.5
        const ballR = Math.max(3.8, cssW * 0.0064) + sim.ball.z * 0.9

        ctx.fillStyle = 'rgba(0,0,0,0.45)'
        ctx.beginPath()
        ctx.ellipse(bx + 1.5, by + 3, ballR * 0.95, ballR * 0.55, 0, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(bx, by - lift, ballR, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#0f172a'
        ctx.lineWidth = 1.2
        ctx.stroke()

        // Flash dourado de gol
        if (sim.goalFlashTimer > 0) {
          const pulse = Math.abs(Math.sin(sim.goalFlashTimer * 6))
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + pulse * 0.55})`
          ctx.lineWidth = 4
          ctx.beginPath()
          ctx.arc(bx, by, 14 + (1 - pulse) * 26, 0, Math.PI * 2)
          ctx.stroke()
        }

        // Banner desenhado direto no canvas (ZERO React re-render!)
        if (sim.banner) {
          ctx.font = '900 12.5px system-ui, sans-serif'
          const tw = ctx.measureText(sim.banner.text).width + 26
          const bw = Math.min(cssW - 24, tw)
          const bh = 28
          const rx = (cssW - bw) / 2
          const ry = 12
          ctx.fillStyle = sim.banner.bg
          ctx.beginPath()
          ctx.roundRect(rx, ry, bw, bh, 8)
          ctx.fill()
          ctx.strokeStyle = sim.banner.border
          ctx.lineWidth = 1.6
          ctx.stroke()
          ctx.fillStyle = sim.banner.fg
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(sim.banner.text, cssW / 2, ry + bh / 2)
        }

        // Aviso inicial antes do pontapé
        if (!running && min === 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.28)'
          ctx.fillRect(0, 0, cssW, cssH)
          const msg = 'Clique em "Dar Pontapé Inicial" para iniciar a transmissão 2D'
          ctx.font = '700 12px system-ui, sans-serif'
          const tw = Math.min(cssW - 32, ctx.measureText(msg).width + 28)
          ctx.fillStyle = 'rgba(5,10,18,0.85)'
          ctx.beginPath()
          ctx.roundRect((cssW - tw) / 2, cssH / 2 - 16, tw, 32, 16)
          ctx.fill()
          ctx.strokeStyle = 'rgba(255,255,255,0.25)'
          ctx.stroke()
          ctx.fillStyle = '#ffffff'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(msg, cssW / 2, cssH / 2)
        }
      }

      ctx.restore()
      rafId = requestAnimationFrame(renderFrame)
    }

    rafId = requestAnimationFrame(renderFrame)
    return () => cancelAnimationFrame(rafId)
  }, [])

  return (
    <div className="relative w-full aspect-[16/10] max-h-[380px] rounded-xl overflow-hidden border border-white/15 bg-[#072214] shadow-2xl select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  )
}
