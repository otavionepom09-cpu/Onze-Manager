'use client'

import { useEffect, useRef, useState } from 'react'
import type { MatchEvent, Player } from '@/engine/match/simulator'
import { assignSquadJerseyNumbers } from '@/lib/constants/realJerseyNumbers'

interface LivePitch2DProps {
  homeName: string
  awayName: string
  homeColor?: string | null
  awayColor?: string | null
  homePlayers: Player[]
  awayPlayers: Player[]
  minute: number
  isRunning: boolean
  lastEvent?: MatchEvent | null
  homeTeamId: string
  homePossession: number
  onPossessionSideChange?: (side: 'home' | 'away') => void
}

// Formação tática 4-3-3 normalizada (0..100 x 0..100)
const HOME_ANCHORS = [
  { x: 5.2, y: 50, role: 'GK' },
  { x: 20, y: 15, role: 'DEF' },
  { x: 18, y: 38, role: 'DEF' },
  { x: 18, y: 62, role: 'DEF' },
  { x: 20, y: 85, role: 'DEF' },
  { x: 35, y: 24, role: 'MID' },
  { x: 32, y: 50, role: 'MID' },
  { x: 35, y: 76, role: 'MID' },
  { x: 47, y: 17, role: 'ATT' },
  { x: 49, y: 50, role: 'ATT' },
  { x: 47, y: 83, role: 'ATT' },
]

const AWAY_ANCHORS = HOME_ANCHORS.map((a) => ({
  x: 100 - a.x,
  y: 100 - a.y,
  role: a.role,
}))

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
  phaseOffset: number
}

interface BallState {
  x: number
  y: number
  z: number
  carrierSide: 'home' | 'away'
  carrierIdx: number
  inFlight: boolean
  targetSide: 'home' | 'away'
  targetIdx: number
  targetX: number
  targetY: number
  passCooldown: number
  trail: { x: number; y: number; alpha: number }[]
}

interface OffsideOverlay {
  timer: number
  lineX: number
  attackerX: number
  attackerY: number
  attackerName: string
  isVarDisallowed: boolean
}

interface VarOverlay {
  timer: number
  phase: 'RUNNING_TO_MONITOR' | 'CHECKING' | 'CONFIRMED' | 'DISALLOWED'
  lineDefX: number
  lineAtkX: number
  refX: number
  refY: number
  text: string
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
  lastEvent,
  homeTeamId,
  homePossession,
  onPossessionSideChange,
}: LivePitch2DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [pitchBanner, setPitchBanner] = useState<{
    text: string
    style: 'offside' | 'var-check' | 'var-disallowed' | 'goal' | 'chance' | 'card-yellow' | 'card-red'
  } | null>(null)

  // Cores de alto contraste no estilo broadcast escuro (Time Casa claro/cor do clube, Visitante escuro com borda branca)
  const hFill = homeColor && homeColor !== '#000000' && homeColor !== '#111111' ? homeColor : '#f8fafc'
  const aFill = '#0f172a'
  const aBorder = awayColor && awayColor !== '#000000' ? awayColor : '#ffffff'

  const isRunningRef = useRef(isRunning)
  const homePossRef = useRef(homePossession)
  const hFillRef = useRef(hFill)
  const aFillRef = useRef(aFill)
  const aBorderRef = useRef(aBorder)
  const onPossChangeRef = useRef(onPossessionSideChange)
  const lastReportedSideRef = useRef<'home' | 'away'>('home')

  useEffect(() => {
    isRunningRef.current = isRunning
    homePossRef.current = homePossession
    hFillRef.current = hFill
    aFillRef.current = aFill
    aBorderRef.current = aBorder
    onPossChangeRef.current = onPossessionSideChange
  }, [isRunning, homePossession, hFill, aFill, aBorder, onPossessionSideChange])

  const simRef = useRef<{
    players: SimPlayer[]
    ball: BallState
    goalFlashTimer: number
    goalFlashSide: 'home' | 'away' | null
    shotHighlightTimer: number
    offside: OffsideOverlay | null
    varCheck: VarOverlay | null
    lastEventKey: string
  } | null>(null)

  if (!simRef.current) {
    const homeNums = assignSquadJerseyNumbers(homePlayers)
    const awayNums = assignSquadJerseyNumbers(awayPlayers)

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
        num: homePlayers[idx] ? homeNums[homePlayers[idx].id] ?? idx + 1 : idx + 1,
        name: shortSurname(homePlayers[idx], `${homeName.slice(0, 3)}${idx + 1}`),
        phaseOffset: idx * 0.85,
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
        num: awayPlayers[idx] ? awayNums[awayPlayers[idx].id] ?? idx + 1 : idx + 1,
        name: shortSurname(awayPlayers[idx], `${awayName.slice(0, 3)}${idx + 1}`),
        phaseOffset: idx * 1.15 + 2.7,
      })),
    ]

    simRef.current = {
      players,
      ball: {
        x: 50,
        y: 50,
        z: 0,
        carrierSide: 'home',
        carrierIdx: 9,
        inFlight: false,
        targetSide: 'home',
        targetIdx: 6,
        targetX: 40,
        targetY: 50,
        passCooldown: 0.35,
        trail: [],
      },
      goalFlashTimer: 0,
      goalFlashSide: null,
      shotHighlightTimer: 0,
      offside: null,
      varCheck: null,
      lastEventKey: '',
    }
  }

  useEffect(() => {
    const sim = simRef.current
    if (!sim) return
    const homeNums = assignSquadJerseyNumbers(homePlayers)
    const awayNums = assignSquadJerseyNumbers(awayPlayers)
    for (const p of sim.players) {
      const src = p.side === 'home' ? homePlayers[p.index] : awayPlayers[p.index]
      if (src) {
        p.name = shortSurname(src, p.name)
        p.num = (p.side === 'home' ? homeNums[src.id] : awayNums[src.id]) ?? p.num
      }
    }
  }, [homePlayers, awayPlayers])

  // Coreografia de eventos reais do simulador (IMPEDIMENTO, VAR, GOL, CHANCE, ESCANTEIO, CARTÃO)
  useEffect(() => {
    const sim = simRef.current
    if (!sim || !lastEvent) return
    const evKey = `${lastEvent.minute}-${lastEvent.type}-${lastEvent.player_id}-${lastEvent.description}`
    if (sim.lastEventKey === evKey) return
    sim.lastEventKey = evKey

    const isHomeEv = lastEvent.team_id === homeTeamId
    const atkSide: 'home' | 'away' = isHomeEv ? 'home' : 'away'
    const defSide: 'home' | 'away' = isHomeEv ? 'away' : 'home'
    const ball = sim.ball

    if (lastEvent.type === 'OFFSIDE') {
      const lineX = isHomeEv ? 76 : 24
      const atkX = isHomeEv ? 82 : 18
      const atkY = 25 + ((lastEvent.minute * 19) % 50)
      const striker = sim.players.find((p) => p.side === atkSide && p.index === 9)
      const lastDef = sim.players.find((p) => p.side === defSide && p.index === 2)
      if (striker) {
        striker.x = atkX
        striker.y = atkY
      }
      if (lastDef) {
        lastDef.x = lineX
        lastDef.y = Math.max(20, Math.min(80, atkY + (atkY > 50 ? -12 : 12)))
      }
      ball.x = atkX
      ball.y = atkY
      ball.inFlight = false
      ball.carrierSide = atkSide
      ball.carrierIdx = 9
      ball.passCooldown = 2.4

      sim.offside = {
        timer: 2.6,
        lineX,
        attackerX: atkX,
        attackerY: atkY,
        attackerName: lastEvent.player_name?.split(' ').pop() || striker?.name || 'Atacante',
        isVarDisallowed: false,
      }
      setPitchBanner({ text: 'Impedimento', style: 'offside' })
      return
    }

    if (lastEvent.type === 'DISALLOWED_GOAL') {
      const lineDefX = isHomeEv ? 80 : 20
      const lineAtkX = isHomeEv ? 83.2 : 16.8
      const striker = sim.players.find((p) => p.side === atkSide && p.index === 9)
      if (striker) {
        striker.x = lineAtkX
        striker.y = 48
      }
      ball.x = isHomeEv ? 96 : 4
      ball.y = 50
      ball.inFlight = false
      ball.passCooldown = 3.6
      sim.varCheck = {
        timer: 3.8,
        phase: 'RUNNING_TO_MONITOR',
        lineDefX,
        lineAtkX,
        refX: 50,
        refY: 50,
        text: '📺 ÁRBITRO NO MONITOR DO VAR — CHECANDO IMPEDIMENTO...',
      }
      setPitchBanner({ text: '📺 VAR EM REVISÃO — ÁRBITRO NO MONITOR', style: 'var-check' })
      return
    }

    if (lastEvent.type === 'GOAL') {
      const shooterIdx = 8 + (lastEvent.minute % 3)
      const shooter = sim.players.find((p) => p.side === atkSide && p.index === shooterIdx)
      if (shooter) {
        shooter.x = isHomeEv ? 83 : 17
        shooter.y = 42 + ((lastEvent.minute * 7) % 16)
        ball.x = shooter.x
        ball.y = shooter.y
      }
      ball.carrierSide = atkSide
      ball.carrierIdx = shooterIdx
      ball.inFlight = true
      ball.targetSide = atkSide
      ball.targetIdx = shooterIdx
      ball.targetX = isHomeEv ? 97.5 : 2.5
      ball.targetY = 47 + (lastEvent.minute % 2 === 0 ? 5 : -2)
      ball.z = 1.4
      ball.passCooldown = 3.0
      sim.goalFlashTimer = 3.4
      sim.goalFlashSide = atkSide

      // Revisão rápida do VAR em gols apertados
      sim.varCheck = {
        timer: 3.2,
        phase: 'CHECKING',
        lineDefX: isHomeEv ? 81 : 19,
        lineAtkX: isHomeEv ? 79.5 : 20.5,
        refX: 50,
        refY: 92,
        text: `⚽ GOOOL! ${lastEvent.player_name || (isHomeEv ? homeName : awayName)} (${lastEvent.minute}')`,
      }
      setPitchBanner({
        text: `⚽ GOOOL! ${lastEvent.player_name || (isHomeEv ? homeName : awayName)} (${lastEvent.minute}')`,
        style: 'goal',
      })
      return
    }

    if (lastEvent.type === 'SAVE' || lastEvent.type === 'CHANCE' || lastEvent.type === 'PENALTY') {
      const shooterIdx = lastEvent.type === 'PENALTY' ? 9 : 8 + (lastEvent.minute % 3)
      const shooter = sim.players.find((p) => p.side === atkSide && p.index === shooterIdx)
      if (shooter) {
        shooter.x = lastEvent.type === 'PENALTY' ? (isHomeEv ? 88 : 12) : isHomeEv ? 84 : 16
        shooter.y = lastEvent.type === 'PENALTY' ? 50 : 34 + ((lastEvent.minute * 11) % 32)
        ball.x = shooter.x
        ball.y = shooter.y
      }
      ball.carrierSide = atkSide
      ball.carrierIdx = shooterIdx
      ball.inFlight = true
      ball.targetSide = defSide
      ball.targetIdx = 0
      ball.targetX = isHomeEv ? 94.5 : 5.5
      ball.targetY = 44 + ((lastEvent.minute * 5) % 12)
      ball.z = 1.15
      ball.passCooldown = 1.4
      sim.shotHighlightTimer = 2.0
      setPitchBanner({
        text:
          lastEvent.type === 'PENALTY'
            ? `🎯 PÊNALTI — ${isHomeEv ? homeName : awayName}`
            : lastEvent.type === 'SAVE'
            ? `🧤 GRANDE DEFESA DO GOLEIRO!`
            : `⚡ CHANCE PERIGOSA — ${isHomeEv ? homeName : awayName}`,
        style: 'chance',
      })
      return
    }

    if (lastEvent.type === 'CORNER') {
      const cornerY = lastEvent.minute % 2 === 0 ? 5 : 95
      ball.carrierSide = atkSide
      ball.carrierIdx = 8
      ball.x = isHomeEv ? 96 : 4
      ball.y = cornerY
      ball.inFlight = true
      ball.targetSide = atkSide
      ball.targetIdx = 9
      ball.targetX = isHomeEv ? 88 : 12
      ball.targetY = 48 + ((lastEvent.minute % 3) - 1) * 7
      ball.z = 1.7
      ball.passCooldown = 1.3
      sim.shotHighlightTimer = 1.6
      setPitchBanner({ text: `🚩 Escanteio — ${isHomeEv ? homeName : awayName}`, style: 'chance' })
      return
    }

    if (lastEvent.type === 'YELLOW_CARD' || lastEvent.type === 'RED_CARD') {
      sim.shotHighlightTimer = 2.2
      setPitchBanner({
        text:
          lastEvent.type === 'RED_CARD'
            ? `🟥 Cartão Vermelho: ${lastEvent.player_name || ''}`
            : `🟨 Cartão Amarelo: ${lastEvent.player_name || ''}`,
        style: lastEvent.type === 'RED_CARD' ? 'card-red' : 'card-yellow',
      })
    }
  }, [lastEvent, homeTeamId, homeName, awayName])

  // Loop contínuo a 60fps
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let lastTs = performance.now()
    let clock = 0

    const drawPitch = (w: number, h: number) => {
      // Estética broadcast tática escura (idêntica à referência: verde escuro nítido para máximo contraste!)
      ctx.fillStyle = '#072214'
      ctx.fillRect(0, 0, w, h)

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

      // Linhas do gramado
      ctx.strokeRect(padX, padY, pw, ph)
      ctx.beginPath()
      ctx.moveTo(w / 2, padY)
      ctx.lineTo(w / 2, padY + ph)
      ctx.stroke()

      // Círculo central
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, ph * 0.165, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, 2.3, 0, Math.PI * 2)
      ctx.fill()

      // Grandes áreas
      const boxW = pw * 0.155
      const boxH = ph * 0.58
      const boxY = padY + (ph - boxH) / 2
      ctx.strokeRect(padX, boxY, boxW, boxH)
      ctx.strokeRect(padX + pw - boxW, boxY, boxW, boxH)

      // Pequenas áreas
      const sixW = pw * 0.055
      const sixH = ph * 0.27
      const sixY = padY + (ph - sixH) / 2
      ctx.strokeRect(padX, sixY, sixW, sixH)
      ctx.strokeRect(padX + pw - sixW, sixY, sixW, sixH)

      // Pontos de pênalti e arcos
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

      // Gols
      const goalH = ph * 0.18
      const goalY = padY + (ph - goalH) / 2
      const goalD = padX * 0.55
      ctx.fillStyle = 'rgba(255,255,255,0.08)'
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.fillRect(padX - goalD, goalY, goalD, goalH)
      ctx.strokeRect(padX - goalD, goalY, goalD, goalH)
      ctx.fillRect(padX + pw, goalY, goalD, goalH)
      ctx.strokeRect(padX + pw, goalY, goalD, goalH)

      // Ícone discreto do monitor do VAR na lateral inferior central
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'
      ctx.fillRect(w / 2 - 14, h - padY + 3, 28, 10)
      ctx.strokeRect(w / 2 - 14, h - padY + 3, 28, 10)
      ctx.fillStyle = 'rgba(226, 232, 240, 0.7)'
      ctx.font = '800 7px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('VAR', w / 2, h - padY + 8)
    }

    const stepSimulation = (dt: number) => {
      const sim = simRef.current
      if (!sim) return
      const running = isRunningRef.current
      const ball = sim.ball

      if (sim.offside) {
        sim.offside.timer = Math.max(0, sim.offside.timer - dt)
        if (sim.offside.timer === 0) {
          sim.offside = null
          setPitchBanner(null)
        }
      }

      if (sim.varCheck) {
        sim.varCheck.timer = Math.max(0, sim.varCheck.timer - dt)
        // Árbitro corre até a lateral inferior (x=50, y=97) para ver o monitor do VAR!
        if (sim.varCheck.phase === 'RUNNING_TO_MONITOR') {
          sim.varCheck.refX += (50 - sim.varCheck.refX) * Math.min(1, dt * 3.5)
          sim.varCheck.refY += (95 - sim.varCheck.refY) * Math.min(1, dt * 3.5)
          if (sim.varCheck.timer < 2.2) {
            sim.varCheck.phase = 'DISALLOWED'
            setPitchBanner({ text: '📺 VAR: GOL ANULADO — IMPEDIMENTO!', style: 'var-disallowed' })
          }
        }
        if (sim.varCheck.timer === 0) {
          sim.varCheck = null
          if (sim.goalFlashTimer <= 0) setPitchBanner(null)
        }
      }

      if (sim.goalFlashTimer > 0) {
        sim.goalFlashTimer = Math.max(0, sim.goalFlashTimer - dt)
        if (sim.goalFlashTimer === 0 && !sim.varCheck) setPitchBanner(null)
      }
      if (sim.shotHighlightTimer > 0) {
        sim.shotHighlightTimer = Math.max(0, sim.shotHighlightTimer - dt)
        if (sim.shotHighlightTimer === 0 && sim.goalFlashTimer === 0 && !sim.offside && !sim.varCheck) {
          setPitchBanner(null)
        }
      }

      if (!running) return

      // Pausa tática breve durante marcação de impedimento / checagem do VAR no monitor
      if (sim.offside || (sim.varCheck && sim.varCheck.phase === 'RUNNING_TO_MONITOR')) {
        return
      }

      clock += dt
      const atkIsHome = ball.carrierSide === 'home'

      if (lastReportedSideRef.current !== ball.carrierSide) {
        lastReportedSideRef.current = ball.carrierSide
        onPossChangeRef.current?.(ball.carrierSide)
      }

      // 1. Física da bola
      if (ball.inFlight) {
        const dx = ball.targetX - ball.x
        const dy = ball.targetY - ball.y
        const dist = Math.hypot(dx, dy)
        const speed = sim.goalFlashTimer > 0 || sim.shotHighlightTimer > 0 ? 80 : 56
        if (dist < speed * dt + 1.2) {
          ball.x = ball.targetX
          ball.y = ball.targetY
          ball.z = 0
          ball.inFlight = false
          ball.carrierSide = ball.targetSide
          ball.carrierIdx = ball.targetIdx
          ball.passCooldown = 0.5 + Math.random() * 0.85
        } else {
          ball.x += (dx / dist) * speed * dt
          ball.y += (dy / dist) * speed * dt
          ball.z = Math.max(0, Math.sin(Math.min(1, dist / 28) * Math.PI) * 1.3)
        }
      } else {
        const carrier = sim.players.find(
          (p) => p.side === ball.carrierSide && p.index === ball.carrierIdx
        )
        if (carrier) {
          const dirX = carrier.side === 'home' ? 1 : -1
          ball.x += (carrier.x + dirX * 1.4 - ball.x) * Math.min(1, dt * 15)
          ball.y += (carrier.y + Math.sin(clock * 7.5) * 0.55 - ball.y) * Math.min(1, dt * 15)
          ball.z = 0
        }

        ball.passCooldown -= dt
        if (ball.passCooldown <= 0 && sim.goalFlashTimer <= 0) {
          const homeBias = (homePossRef.current || 50) / 100
          const turnoverChance =
            ball.carrierSide === 'home' ? 0.26 * (1.2 - homeBias) : 0.26 * (0.2 + homeBias)

          if (Math.random() < turnoverChance) {
            const oppSide: 'home' | 'away' = ball.carrierSide === 'home' ? 'away' : 'home'
            let closest = sim.players.find((p) => p.side === oppSide && p.index === 6)!
            let bestD = 999
            for (const p of sim.players) {
              if (p.side !== oppSide || p.index === 0) continue
              const d = Math.hypot(p.x - ball.x, p.y - ball.y)
              if (d < bestD) {
                bestD = d
                closest = p
              }
            }
            ball.inFlight = true
            ball.targetSide = oppSide
            ball.targetIdx = closest.index
            ball.targetX = closest.x
            ball.targetY = closest.y
            ball.passCooldown = 0.55
          } else {
            const mates = sim.players.filter(
              (p) => p.side === ball.carrierSide && p.index !== ball.carrierIdx && p.index !== 0
            )
            const dir = ball.carrierSide === 'home' ? 1 : -1
            const scored = mates.map((m) => {
              const dist = Math.hypot(m.x - ball.x, m.y - ball.y)
              const forward = (m.x - ball.x) * dir
              const sweetSpot = dist > 8 && dist < 36 ? 1.6 : 0.5
              return { m, weight: Math.max(0.2, sweetSpot + forward * 0.045 + Math.random() * 1.35) }
            })
            scored.sort((a, b) => b.weight - a.weight)
            const chosen = scored[0]?.m || mates[0]
            if (chosen) {
              ball.inFlight = true
              ball.targetSide = chosen.side
              ball.targetIdx = chosen.index
              ball.targetX = Math.max(8, Math.min(92, chosen.x + dir * (2.5 + Math.random() * 4)))
              ball.targetY = Math.max(10, Math.min(90, chosen.y + (Math.random() - 0.5) * 7))
            }
          }
        }
      }

      ball.trail.push({ x: ball.x, y: ball.y, alpha: 0.7 })
      if (ball.trail.length > 14) ball.trail.shift()
      for (const t of ball.trail) t.alpha = Math.max(0, t.alpha - dt * 2.5)

      // 2. Movimentação tática fluida dos 22 jogadores
      const ballXNorm = (ball.x - 50) / 50
      const ballYNorm = (ball.y - 50) / 50
      const defSide: 'home' | 'away' = atkIsHome ? 'away' : 'home'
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
        const isMyBall = p.side === ball.carrierSide
        const isCarrier = !ball.inFlight && isMyBall && p.index === ball.carrierIdx
        const dir = p.side === 'home' ? 1 : -1

        let tx = p.anchorX
        let ty = p.anchorY

        if (p.role === 'GK') {
          tx = p.side === 'home' ? 5.0 + Math.max(0, ballXNorm) * 2.2 : 95.0 + Math.min(0, ballXNorm) * 2.2
          ty = 50 + ballYNorm * 13
        } else if (isCarrier) {
          tx = Math.max(12, Math.min(88, p.x + dir * 11))
          ty = Math.max(12, Math.min(88, p.y + Math.sin(clock * 2.4 + p.phaseOffset) * 9))
        } else if (p.side === defSide && p.index === presserIdx) {
          tx = ball.x - dir * 3.0
          ty = ball.y
        } else {
          const teamPush = isMyBall ? dir * 16 : dir * -8
          const ballFollowX = ballXNorm * (p.role === 'DEF' ? 14 : p.role === 'MID' ? 20 : 18)
          const ballFollowY = ballYNorm * (isMyBall ? 10 : 16)
          const organicX = Math.sin(clock * 1.45 + p.phaseOffset) * 3.2
          const organicY = Math.cos(clock * 1.75 + p.phaseOffset) * 4.0

          tx = p.anchorX + teamPush * 0.55 + ballFollowX * 0.72 + organicX
          ty = p.anchorY + ballFollowY + organicY

          if (sim.goalFlashTimer > 0 && sim.goalFlashSide === p.side) {
            tx = tx * 0.55 + ball.x * 0.45
            ty = ty * 0.55 + ball.y * 0.45
          }
        }

        tx = Math.max(4.5, Math.min(95.5, tx))
        ty = Math.max(7, Math.min(93, ty))

        const dx = tx - p.x
        const dy = ty - p.y
        const maxSpeed = isCarrier ? 17.5 : p.index === presserIdx ? 20.5 : 15.5
        const dist = Math.hypot(dx, dy)
        const desiredVx = dist > 0.3 ? (dx / dist) * Math.min(maxSpeed, dist * 2.2) : 0
        const desiredVy = dist > 0.3 ? (dy / dist) * Math.min(maxSpeed, dist * 2.2) : 0

        p.vx += (desiredVx - p.vx) * Math.min(1, dt * 6.5)
        p.vy += (desiredVy - p.vy) * Math.min(1, dt * 6.5)
        p.x = Math.max(4, Math.min(96, p.x + p.vx * dt))
        p.y = Math.max(6, Math.min(94, p.y + p.vy * dt))
      }
    }

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      stepSimulation(dt)

      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const rect = canvas.getBoundingClientRect()
      const cssW = Math.max(320, rect.width)
      const cssH = Math.max(180, rect.height)
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr)
        canvas.height = Math.round(cssH * dpr)
      }

      ctx.save()
      ctx.scale(dpr, dpr)
      drawPitch(cssW, cssH)

      const sim = simRef.current
      if (sim) {
        const padX = cssW * 0.036
        const padY = cssH * 0.06
        const pw = cssW - padX * 2
        const ph = cssH - padY * 2
        const toX = (nx: number) => padX + (nx / 100) * pw
        const toY = (ny: number) => padY + (ny / 100) * ph

        // 1. LINHA TRACEJADA AMARELA DE IMPEDIMENTO (idêntica ao vídeo de referência!)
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

          // Halo amarelo no atacante impedido
          const ax = toX(sim.offside.attackerX)
          const ay = toY(sim.offside.attackerY)
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)'
          ctx.lineWidth = 2.4
          ctx.beginPath()
          ctx.arc(ax, ay, 14 + Math.sin(clock * 10) * 2, 0, Math.PI * 2)
          ctx.stroke()
        }

        // 2. LINHAS DUPLAS DO VAR (AZUL DEFENSOR + VERMELHA ATACANTE) + ÁRBITRO NO MONITOR
        if (sim.varCheck) {
          const defX = toX(sim.varCheck.lineDefX)
          const atkX = toX(sim.varCheck.lineAtkX)
          ctx.save()
          ctx.setLineDash([5, 4])
          ctx.lineWidth = 2
          ctx.strokeStyle = '#38bdf8'
          ctx.beginPath()
          ctx.moveTo(defX, padY)
          ctx.lineTo(defX, padY + ph)
          ctx.stroke()

          ctx.strokeStyle = sim.varCheck.phase === 'DISALLOWED' ? '#ef4444' : '#10b981'
          ctx.beginPath()
          ctx.moveTo(atkX, padY)
          ctx.lineTo(atkX, padY + ph)
          ctx.stroke()
          ctx.restore()

          // Árbitro correndo até o monitor do VAR na lateral
          if (sim.varCheck.phase === 'RUNNING_TO_MONITOR' || sim.varCheck.phase === 'DISALLOWED') {
            const rx = toX(sim.varCheck.refX)
            const ry = toY(sim.varCheck.refY)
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
        }

        // 3. Rastro da bola
        const trail = sim.ball.trail
        for (let i = 1; i < trail.length; i++) {
          const prev = trail[i - 1]
          const curr = trail[i]
          if (curr.alpha <= 0.05) continue
          ctx.strokeStyle =
            sim.goalFlashTimer > 0
              ? `rgba(250, 204, 21, ${curr.alpha * 0.85})`
              : `rgba(255, 255, 255, ${curr.alpha * 0.42})`
          ctx.lineWidth = Math.max(1.4, (i / trail.length) * 3.6)
          ctx.beginPath()
          ctx.moveTo(toX(prev.x), toY(prev.y))
          ctx.lineTo(toX(curr.x), toY(curr.y))
          ctx.stroke()
        }

        // 4. 22 Jogadores no estilo nítido do vídeo (números + nome abaixo do portador da bola)
        const radius = Math.max(6.8, Math.min(10, cssW * 0.0145))
        for (const p of sim.players) {
          const px = toX(p.x)
          const py = toY(p.y)
          const isCarrier = !sim.ball.inFlight && p.side === sim.ball.carrierSide && p.index === sim.ball.carrierIdx

          if (isCarrier && isRunningRef.current) {
            ctx.beginPath()
            ctx.arc(px, py, radius + 3.8 + Math.sin(clock * 8) * 1.4, 0, Math.PI * 2)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)'
            ctx.lineWidth = 1.5
            ctx.stroke()
          }

          // Sombra
          ctx.fillStyle = 'rgba(0,0,0,0.45)'
          ctx.beginPath()
          ctx.ellipse(px, py + radius * 0.72, radius * 0.88, radius * 0.42, 0, 0, Math.PI * 2)
          ctx.fill()

          // Círculo do jogador
          if (p.role === 'GK') {
            ctx.fillStyle = '#f97316'
            ctx.strokeStyle = '#ffffff'
          } else if (p.side === 'home') {
            ctx.fillStyle = hFillRef.current
            ctx.strokeStyle = '#ffffff'
          } else {
            ctx.fillStyle = aFillRef.current
            ctx.strokeStyle = aBorderRef.current
          }

          ctx.beginPath()
          ctx.arc(px, py, radius, 0, Math.PI * 2)
          ctx.fill()
          ctx.lineWidth = isCarrier ? 2.2 : 1.7
          ctx.stroke()

          // Número da camisa com contraste automático
          const isLightHome = p.side === 'home' && p.role !== 'GK' && hFillRef.current.toLowerCase() === '#f8fafc'
          ctx.fillStyle = isLightHome ? '#0f172a' : '#ffffff'
          ctx.font = `800 ${Math.round(radius * 1.02)}px system-ui, sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(String(p.num), px, py + 0.5)

          // Nome abaixo do portador da bola (igual ao vídeo: Neymar, Briasco, Duarte...)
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

        // 5. Bola
        const bx = toX(sim.ball.x)
        const by = toY(sim.ball.y)
        const lift = sim.ball.z * 6.5
        const ballR = Math.max(3.8, cssW * 0.0064) + sim.ball.z * 1.0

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

      {/* Banner de Impedimento / VAR / GOL / Lance (estilo idêntico ao vídeo) */}
      {pitchBanner && (
        <div className="absolute inset-x-0 top-3 flex justify-center z-20 pointer-events-none px-3">
          <div
            className={`px-4 py-1.5 rounded-lg font-black text-xs sm:text-sm shadow-2xl border ${
              pitchBanner.style === 'offside'
                ? 'bg-slate-950/90 text-amber-400 border-amber-400/70 tracking-wide'
                : pitchBanner.style === 'var-check'
                ? 'bg-slate-950/95 text-sky-300 border-sky-400/80 animate-pulse'
                : pitchBanner.style === 'var-disallowed'
                ? 'bg-red-600/95 text-white border-white/70'
                : pitchBanner.style === 'goal'
                ? 'bg-amber-400 text-slate-950 border-white animate-bounce'
                : pitchBanner.style === 'card-red'
                ? 'bg-red-600 text-white border-white/80'
                : pitchBanner.style === 'card-yellow'
                ? 'bg-amber-400 text-slate-950 border-white/80'
                : 'bg-slate-950/85 text-emerald-300 border-emerald-400/50'
            }`}
          >
            {pitchBanner.text}
          </div>
        </div>
      )}

      {/* Indicador discreto AO VIVO no canto */}
      {!isRunning && minute === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
          <div className="px-4 py-2 rounded-full bg-black/75 border border-white/20 text-xs font-bold text-white/90">
            Clique em &quot;Dar Pontapé Inicial&quot; para iniciar a transmissão 2D
          </div>
        </div>
      )}
    </div>
  )
}
