'use client'

import { useEffect, useRef, useState } from 'react'
import type { MatchEvent, Player } from '@/engine/match/simulator'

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
}

// Formação base 4-3-3 em coordenadas normalizadas (0..100 x 0..100)
// Casa ataca da esquerda (x=0) para a direita (x=100)
const HOME_ANCHORS = [
  { x: 5.5, y: 50, role: 'GK' },
  { x: 21, y: 15, role: 'DEF' },
  { x: 18, y: 38, role: 'DEF' },
  { x: 18, y: 62, role: 'DEF' },
  { x: 21, y: 85, role: 'DEF' },
  { x: 36, y: 24, role: 'MID' },
  { x: 32, y: 50, role: 'MID' },
  { x: 36, y: 76, role: 'MID' },
  { x: 47, y: 18, role: 'ATT' },
  { x: 49, y: 50, role: 'ATT' },
  { x: 47, y: 82, role: 'ATT' },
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
  z: number // altura para efeito de bola alta/cruzamento/chute
  vx: number
  vy: number
  vz: number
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

function shortSurname(p?: Player, fallback?: string): string {
  if (!p) return fallback || ''
  const last = (p.last_name || '').trim()
  const first = (p.first_name || '').trim()
  if (last) return last.split(' ')[0].slice(0, 12)
  return first.slice(0, 12)
}

function pickContrastingColor(home?: string | null, away?: string | null): [string, string] {
  const h = home && home !== '#ffffff' ? home : '#10b981'
  let a = away && away !== '#ffffff' ? away : '#ef4444'
  if (a.toLowerCase() === h.toLowerCase()) {
    a = h.toLowerCase() === '#ef4444' ? '#38bdf8' : '#ef4444'
  }
  return [h, a]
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
}: LivePitch2DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [hColor, aColor] = pickContrastingColor(homeColor, awayColor)
  const [actionBanner, setActionBanner] = useState<{ label: string; tone: 'emerald' | 'amber' | 'red' | 'sky' } | null>(null)

  // Refs mutáveis para o loop 60fps nunca reiniciar ao atualizar minuto/posse
  const isRunningRef = useRef(isRunning)
  const minuteRef = useRef(minute)
  const homePossRef = useRef(homePossession)
  const hColorRef = useRef(hColor)
  const aColorRef = useRef(aColor)
  const homeNameRef = useRef(homeName)
  const awayNameRef = useRef(awayName)

  useEffect(() => {
    isRunningRef.current = isRunning
    minuteRef.current = minute
    homePossRef.current = homePossession
    hColorRef.current = hColor
    aColorRef.current = aColor
    homeNameRef.current = homeName
    awayNameRef.current = awayName
  }, [isRunning, minute, homePossession, hColor, aColor, homeName, awayName])

  // Estado contínuo da simulação 2D (22 jogadores + bola + efeitos de gol/chute)
  const simRef = useRef<{
    players: SimPlayer[]
    ball: BallState
    goalFlashTimer: number
    goalFlashSide: 'home' | 'away' | null
    goalScorerText: string
    shotHighlightTimer: number
    cardFlashTimer: number
    cardFlashColor: string
    lastEventKey: string
  } | null>(null)

  // Inicializa os 22 jogadores uma única vez
  if (!simRef.current) {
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
        num: idx + 1,
        name: shortSurname(homePlayers[idx], `${homeName.slice(0, 3)}${idx + 1}`),
        phaseOffset: idx * 0.9,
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
        num: idx + 1,
        name: shortSurname(awayPlayers[idx], `${awayName.slice(0, 3)}${idx + 1}`),
        phaseOffset: idx * 1.1 + 3.2,
      })),
    ]

    simRef.current = {
      players,
      ball: {
        x: 50,
        y: 50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        carrierSide: 'home',
        carrierIdx: 9,
        inFlight: false,
        targetSide: 'home',
        targetIdx: 6,
        targetX: 40,
        targetY: 50,
        passCooldown: 0.4,
        trail: [],
      },
      goalFlashTimer: 0,
      goalFlashSide: null,
      goalScorerText: '',
      shotHighlightTimer: 0,
      cardFlashTimer: 0,
      cardFlashColor: '#facc15',
      lastEventKey: '',
    }
  }

  // Atualiza nomes caso haja substituições ao vivo
  useEffect(() => {
    const sim = simRef.current
    if (!sim) return
    for (const p of sim.players) {
      const src = p.side === 'home' ? homePlayers[p.index] : awayPlayers[p.index]
      if (src) p.name = shortSurname(src, p.name)
    }
  }, [homePlayers, awayPlayers])

  // Coreografia imediata quando surge um evento real do motor (GOL, CHANCE, DEFESA, ESCANTEIO, PÊNALTI, CARTÃO)
  useEffect(() => {
    const sim = simRef.current
    if (!sim || !lastEvent) return
    const evKey = `${lastEvent.minute}-${lastEvent.type}-${lastEvent.player_id}-${lastEvent.description}`
    if (sim.lastEventKey === evKey) return
    sim.lastEventKey = evKey

    const isHomeEv = lastEvent.team_id === homeTeamId
    const atkSide: 'home' | 'away' = isHomeEv ? 'home' : 'away'
    const goalX = isHomeEv ? 97.5 : 2.5
    const boxX = isHomeEv ? 85 : 15
    const ball = sim.ball

    if (lastEvent.type === 'GOAL') {
      const shooterIdx = 8 + (lastEvent.minute % 3) // um dos atacantes
      const shooter = sim.players.find((p) => p.side === atkSide && p.index === shooterIdx)
      if (shooter) {
        shooter.x = isHomeEv ? 84 : 16
        shooter.y = 42 + ((lastEvent.minute * 7) % 16)
        ball.x = shooter.x
        ball.y = shooter.y
      }
      ball.carrierSide = atkSide
      ball.carrierIdx = shooterIdx
      ball.inFlight = true
      ball.targetSide = atkSide
      ball.targetIdx = shooterIdx
      ball.targetX = goalX
      ball.targetY = 46 + (lastEvent.minute % 2 === 0 ? 7 : -1)
      ball.z = 1.4
      ball.passCooldown = 2.6
      sim.goalFlashTimer = 3.2
      sim.goalFlashSide = atkSide
      sim.goalScorerText = `⚽ GOOOL! ${lastEvent.player_name || (isHomeEv ? homeName : awayName)} (${lastEvent.minute}')`
      setActionBanner({ label: sim.goalScorerText, tone: 'amber' })
      return
    }

    if (lastEvent.type === 'SAVE' || lastEvent.type === 'CHANCE' || lastEvent.type === 'PENALTY') {
      const shooterIdx = lastEvent.type === 'PENALTY' ? 9 : 8 + (lastEvent.minute % 3)
      const shooter = sim.players.find((p) => p.side === atkSide && p.index === shooterIdx)
      if (shooter) {
        shooter.x = lastEvent.type === 'PENALTY' ? (isHomeEv ? 88 : 12) : boxX
        shooter.y = lastEvent.type === 'PENALTY' ? 50 : 34 + ((lastEvent.minute * 11) % 32)
        ball.x = shooter.x
        ball.y = shooter.y
      }
      ball.carrierSide = atkSide
      ball.carrierIdx = shooterIdx
      ball.inFlight = true
      ball.targetSide = isHomeEv ? 'away' : 'home'
      ball.targetIdx = 0 // vai em direção ao goleiro!
      ball.targetX = isHomeEv ? 94.5 : 5.5
      ball.targetY = 44 + ((lastEvent.minute * 5) % 12)
      ball.z = 1.1
      ball.passCooldown = 1.4
      sim.shotHighlightTimer = 1.8
      setActionBanner({
        label:
          lastEvent.type === 'PENALTY'
            ? `🎯 PÊNALTI — ${isHomeEv ? homeName : awayName}!`
            : lastEvent.type === 'SAVE'
            ? `🧤 GRANDE DEFESA DO GOLEIRO!`
            : `⚡ CHANCE PERIGOSA — ${isHomeEv ? homeName : awayName}!`,
        tone: 'sky',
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
      ball.targetY = 48 + ((lastEvent.minute % 3) - 1) * 8
      ball.z = 1.8
      ball.passCooldown = 1.2
      setActionBanner({ label: `🚩 ESCANTEIO — ${isHomeEv ? homeName : awayName}`, tone: 'emerald' })
      return
    }

    if (lastEvent.type === 'YELLOW_CARD' || lastEvent.type === 'RED_CARD') {
      sim.cardFlashTimer = 2.0
      sim.cardFlashColor = lastEvent.type === 'RED_CARD' ? '#ef4444' : '#facc15'
      setActionBanner({
        label:
          lastEvent.type === 'RED_CARD'
            ? `🟥 CARTÃO VERMELHO! ${lastEvent.player_name || ''}`
            : `🟨 CARTÃO AMARELO — ${lastEvent.player_name || ''}`,
        tone: lastEvent.type === 'RED_CARD' ? 'red' : 'amber',
      })
    }
  }, [lastEvent, homeTeamId, homeName, awayName])

  // Loop de renderização e física contínua a 60fps
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let lastTs = performance.now()
    let clock = 0

    const drawPitch = (w: number, h: number) => {
      // Fundo do gramado com faixas verticais alternadas
      const stripeCount = 12
      const sw = w / stripeCount
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#0c5a37' : '#0f6a41'
        ctx.fillRect(i * sw, 0, sw + 1, h)
      }

      // Vinheta sutil de iluminação de estádio
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.15, w * 0.5, h * 0.5, w * 0.72)
      grad.addColorStop(0, 'rgba(255,255,255,0.06)')
      grad.addColorStop(1, 'rgba(0,0,0,0.34)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)

      const padX = w * 0.032
      const padY = h * 0.055
      const pw = w - padX * 2
      const ph = h - padY * 2

      ctx.strokeStyle = 'rgba(255,255,255,0.52)'
      ctx.lineWidth = Math.max(1.2, w * 0.0022)

      // Linhas laterais e de fundo
      ctx.strokeRect(padX, padY, pw, ph)

      // Linha de meio-campo
      ctx.beginPath()
      ctx.moveTo(w / 2, padY)
      ctx.lineTo(w / 2, padY + ph)
      ctx.stroke()

      // Círculo central
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, ph * 0.16, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, 2.5, 0, Math.PI * 2)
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

      // Marcas do pênalti e meias-luas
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

      // Traves e redes nas duas extremidades
      const goalH = ph * 0.18
      const goalY = padY + (ph - goalH) / 2
      const goalD = padX * 0.65
      ctx.fillStyle = 'rgba(255,255,255,0.14)'
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'
      ctx.fillRect(padX - goalD, goalY, goalD, goalH)
      ctx.strokeRect(padX - goalD, goalY, goalD, goalH)
      ctx.fillRect(padX + pw, goalY, goalD, goalH)
      ctx.strokeRect(padX + pw, goalY, goalD, goalH)
    }

    const stepSimulation = (dt: number) => {
      const sim = simRef.current
      if (!sim) return
      const running = isRunningRef.current
      const ball = sim.ball

      if (sim.goalFlashTimer > 0) {
        sim.goalFlashTimer = Math.max(0, sim.goalFlashTimer - dt)
        if (sim.goalFlashTimer === 0) setActionBanner(null)
      }
      if (sim.shotHighlightTimer > 0) {
        sim.shotHighlightTimer = Math.max(0, sim.shotHighlightTimer - dt)
        if (sim.shotHighlightTimer === 0 && sim.goalFlashTimer === 0) setActionBanner(null)
      }
      if (sim.cardFlashTimer > 0) {
        sim.cardFlashTimer = Math.max(0, sim.cardFlashTimer - dt)
        if (sim.cardFlashTimer === 0 && sim.goalFlashTimer === 0) setActionBanner(null)
      }

      if (!running) return

      clock += dt
      const atkIsHome = ball.carrierSide === 'home'

      // 1. Física da bola (em voo de passe/chute OU conduzida pelo jogador)
      if (ball.inFlight) {
        const dx = ball.targetX - ball.x
        const dy = ball.targetY - ball.y
        const dist = Math.hypot(dx, dy)
        const speed = sim.goalFlashTimer > 0 || sim.shotHighlightTimer > 0 ? 78 : 54
        if (dist < speed * dt + 1.2) {
          ball.x = ball.targetX
          ball.y = ball.targetY
          ball.z = 0
          ball.inFlight = false
          ball.carrierSide = ball.targetSide
          ball.carrierIdx = ball.targetIdx
          ball.passCooldown = 0.55 + Math.random() * 0.9
        } else {
          ball.x += (dx / dist) * speed * dt
          ball.y += (dy / dist) * speed * dt
          ball.z = Math.max(0, Math.sin(Math.min(1, dist / 28) * Math.PI) * 1.35)
        }
      } else {
        const carrier = sim.players.find(
          (p) => p.side === ball.carrierSide && p.index === ball.carrierIdx
        )
        if (carrier) {
          const dirX = carrier.side === 'home' ? 1 : -1
          ball.x += (carrier.x + dirX * 1.5 - ball.x) * Math.min(1, dt * 14)
          ball.y += (carrier.y + Math.sin(clock * 7) * 0.6 - ball.y) * Math.min(1, dt * 14)
          ball.z = 0
        }

        // Decide próximo passe, virada de jogo, drible ou roubada de bola
        ball.passCooldown -= dt
        if (ball.passCooldown <= 0 && sim.goalFlashTimer <= 0) {
          const homeBias = (homePossRef.current || 50) / 100
          const turnoverChance = ball.carrierSide === 'home' ? 0.28 * (1.2 - homeBias) : 0.28 * (0.2 + homeBias)

          if (Math.random() < turnoverChance) {
            // Desarme / interceptação pelo defensor mais próximo!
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
            ball.passCooldown = 0.6
          } else {
            // Passe progressivo para companheiro desmarcado
            const mates = sim.players.filter(
              (p) => p.side === ball.carrierSide && p.index !== ball.carrierIdx && p.index !== 0
            )
            // Prefere passes para frente quando está atrás da linha ofensiva
            const dir = ball.carrierSide === 'home' ? 1 : -1
            const scored = mates.map((m) => {
              const dist = Math.hypot(m.x - ball.x, m.y - ball.y)
              const forward = (m.x - ball.x) * dir
              const sweetSpot = dist > 8 && dist < 38 ? 1.5 : 0.5
              return { m, weight: Math.max(0.2, sweetSpot + forward * 0.04 + Math.random() * 1.4) }
            })
            scored.sort((a, b) => b.weight - a.weight)
            const chosen = scored[0]?.m || mates[0]
            if (chosen) {
              ball.inFlight = true
              ball.targetSide = chosen.side
              ball.targetIdx = chosen.index
              ball.targetX = Math.max(8, Math.min(92, chosen.x + dir * (3 + Math.random() * 4)))
              ball.targetY = Math.max(10, Math.min(90, chosen.y + (Math.random() - 0.5) * 8))
            }
          }
        }
      }

      // Rastro da bola (motion trail)
      ball.trail.push({ x: ball.x, y: ball.y, alpha: 0.75 })
      if (ball.trail.length > 14) ball.trail.shift()
      for (const t of ball.trail) {
        t.alpha = Math.max(0, t.alpha - dt * 2.4)
      }

      // 2. Movimentação tática inteligente dos 22 jogadores
      const ballXNorm = (ball.x - 50) / 50 // -1 (esq) .. +1 (dir)
      const ballYNorm = (ball.y - 50) / 50

      // Encontra o marcador mais próximo da bola do time que defende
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
          // Goleiro acompanha o ângulo da bola na pequena área
          tx = p.side === 'home' ? 5.2 + Math.max(0, ballXNorm) * 2.5 : 94.8 + Math.min(0, ballXNorm) * 2.5
          ty = 50 + ballYNorm * 14
        } else if (isCarrier) {
          // Portador da bola conduz para o ataque buscando espaço
          tx = Math.max(12, Math.min(88, p.x + dir * 11))
          ty = Math.max(12, Math.min(88, p.y + Math.sin(clock * 2.6 + p.phaseOffset) * 10))
        } else if (p.side === defSide && p.index === presserIdx) {
          // Marcador pressiona diretamente o portador da bola
          tx = ball.x - dir * 3.2
          ty = ball.y
        } else {
          // Deslocamento coletivo por blocos (compactação defensiva / amplitude ofensiva)
          const teamPush = isMyBall ? dir * 16 : dir * -8
          const ballFollowX = ballXNorm * (p.role === 'DEF' ? 14 : p.role === 'MID' ? 20 : 18)
          const ballFollowY = ballYNorm * (isMyBall ? 10 : 17)
          const organicX = Math.sin(clock * 1.4 + p.phaseOffset) * 3.4
          const organicY = Math.cos(clock * 1.7 + p.phaseOffset) * 4.2

          tx = p.anchorX + teamPush * 0.55 + ballFollowX * 0.72 + organicX
          ty = p.anchorY + ballFollowY + organicY

          // Em caso de gol, companheiros correm na direção do artilheiro!
          if (sim.goalFlashTimer > 0 && sim.goalFlashSide === p.side) {
            tx = tx * 0.55 + ball.x * 0.45
            ty = ty * 0.55 + ball.y * 0.45
          }
        }

        tx = Math.max(4.5, Math.min(95.5, tx))
        ty = Math.max(7, Math.min(93, ty))

        // Steering suave com inércia realista
        const dx = tx - p.x
        const dy = ty - p.y
        const maxSpeed = isCarrier ? 17 : p.index === presserIdx ? 20 : 15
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
        const padX = cssW * 0.032
        const padY = cssH * 0.055
        const pw = cssW - padX * 2
        const ph = cssH - padY * 2
        const toX = (nx: number) => padX + (nx / 100) * pw
        const toY = (ny: number) => padY + (ny / 100) * ph

        // Rastro da bola
        const trail = sim.ball.trail
        for (let i = 1; i < trail.length; i++) {
          const prev = trail[i - 1]
          const curr = trail[i]
          if (curr.alpha <= 0.05) continue
          ctx.strokeStyle =
            sim.goalFlashTimer > 0
              ? `rgba(250, 204, 21, ${curr.alpha * 0.85})`
              : `rgba(255, 255, 255, ${curr.alpha * 0.45})`
          ctx.lineWidth = Math.max(1.5, (i / trail.length) * 4)
          ctx.beginPath()
          ctx.moveTo(toX(prev.x), toY(prev.y))
          ctx.lineTo(toX(curr.x), toY(curr.y))
          ctx.stroke()
        }

        // Jogadores (22 atletas com sombra, número da camisa e destaque no portador da bola)
        const radius = Math.max(6.2, Math.min(9.5, cssW * 0.0125))
        for (const p of sim.players) {
          const px = toX(p.x)
          const py = toY(p.y)
          const isCarrier = !sim.ball.inFlight && p.side === sim.ball.carrierSide && p.index === sim.ball.carrierIdx
          const fill = p.side === 'home' ? hColorRef.current : aColorRef.current

          // Halo tático no jogador com a bola
          if (isCarrier && isRunningRef.current) {
            ctx.beginPath()
            ctx.arc(px, py, radius + 4 + Math.sin(clock * 8) * 1.5, 0, Math.PI * 2)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)'
            ctx.lineWidth = 1.6
            ctx.stroke()
          }

          // Sombra no gramado
          ctx.fillStyle = 'rgba(0,0,0,0.38)'
          ctx.beginPath()
          ctx.ellipse(px, py + radius * 0.75, radius * 0.9, radius * 0.45, 0, 0, Math.PI * 2)
          ctx.fill()

          // Corpo / camisa
          ctx.fillStyle = p.role === 'GK' ? '#f59e0b' : fill
          ctx.beginPath()
          ctx.arc(px, py, radius, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = '#ffffff'
          ctx.lineWidth = isCarrier ? 2.2 : 1.5
          ctx.stroke()

          // Número da camisa
          ctx.fillStyle = '#ffffff'
          ctx.font = `800 ${Math.round(radius * 1.05)}px system-ui, sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(String(p.num), px, py + 0.5)

          // Nome flutuante discreto do portador da bola
          if (isCarrier && p.name) {
            ctx.font = '700 10px system-ui, sans-serif'
            const tw = ctx.measureText(p.name).width + 10
            const bx = px - tw / 2
            const by = py - radius - 16
            ctx.fillStyle = 'rgba(9, 13, 22, 0.84)'
            ctx.beginPath()
            ctx.roundRect(bx, by, tw, 14, 4)
            ctx.fill()
            ctx.fillStyle = '#f8fafc'
            ctx.fillText(p.name, px, by + 7.5)
          }
        }

        // Bola com sombra projetada e elevação 2.5D
        const bx = toX(sim.ball.x)
        const by = toY(sim.ball.y)
        const lift = sim.ball.z * 7
        const ballR = Math.max(3.8, cssW * 0.0062) + sim.ball.z * 1.1

        // Sombra da bola
        ctx.fillStyle = 'rgba(0,0,0,0.42)'
        ctx.beginPath()
        ctx.ellipse(bx + 1.5, by + 3, ballR * 0.95, ballR * 0.55, 0, 0, Math.PI * 2)
        ctx.fill()

        // Bola
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(bx, by - lift, ballR, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#0f172a'
        ctx.lineWidth = 1.2
        ctx.stroke()

        // Flash dourado de GOL na rede
        if (sim.goalFlashTimer > 0) {
          const pulse = Math.abs(Math.sin(sim.goalFlashTimer * 6))
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + pulse * 0.55})`
          ctx.lineWidth = 4
          ctx.beginPath()
          ctx.arc(bx, by, 14 + (1 - pulse) * 26, 0, Math.PI * 2)
          ctx.stroke()
        }

        // Flash de cartão
        if (sim.cardFlashTimer > 0) {
          ctx.fillStyle = sim.cardFlashColor
          ctx.fillRect(cssW - 26, 12, 12, 17)
        }
      }

      ctx.restore()
      rafId = requestAnimationFrame(renderFrame)
    }

    rafId = requestAnimationFrame(renderFrame)
    return () => cancelAnimationFrame(rafId)
  }, [])

  const currentCarrierName =
    simRef.current?.ball.carrierSide === 'home' ? homeName : awayName

  return (
    <div className="space-y-2">
      <div className="relative w-full aspect-[16/9] max-h-[340px] rounded-xl overflow-hidden border-2 border-emerald-500/40 bg-[#0b4f30] shadow-xl select-none">
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Banner dinâmico de lances / GOL */}
        {actionBanner && (
          <div className="absolute inset-x-0 top-3 flex justify-center z-20 pointer-events-none px-3">
            <div
              className={`px-4 py-1.5 rounded-full font-black text-xs sm:text-sm shadow-2xl border-2 border-white/90 ${
                actionBanner.tone === 'amber'
                  ? 'bg-amber-400 text-slate-950 animate-bounce'
                  : actionBanner.tone === 'red'
                  ? 'bg-red-600 text-white'
                  : actionBanner.tone === 'sky'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              {actionBanner.label}
            </div>
          </div>
        )}

        {/* HUD discreto no rodapé do campo */}
        <div className="absolute bottom-2 inset-x-3 flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-white/90 pointer-events-none">
          <span className="flex items-center gap-1.5 bg-black/65 backdrop-blur-sm px-2.5 py-0.5 rounded-full border border-white/10">
            <span className="w-2.5 h-2.5 rounded-full border border-white" style={{ backgroundColor: hColor }} />
            {homeName}
          </span>
          <span className="bg-black/65 backdrop-blur-sm px-2.5 py-0.5 rounded-full border border-emerald-400/30 text-emerald-300 flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
            {isRunning ? `AO VIVO • POSSE: ${currentCarrierName}` : minute === 0 ? 'PRONTO PARA O PONTAPÉ' : 'PAUSADO'}
          </span>
          <span className="flex items-center gap-1.5 bg-black/65 backdrop-blur-sm px-2.5 py-0.5 rounded-full border border-white/10">
            {awayName}
            <span className="w-2.5 h-2.5 rounded-full border border-white" style={{ backgroundColor: aColor }} />
          </span>
        </div>
      </div>

      {/* Barra de Momentum / Posse */}
      <div className="flex items-center gap-2 text-[11px] font-semibold">
        <span className="w-10 text-right">{homePossession}%</span>
        <div className="flex-1 h-2 rounded-full overflow-hidden bg-muted flex">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${homePossession}%`, backgroundColor: hColor }}
          />
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${100 - homePossession}%`, backgroundColor: aColor }}
          />
        </div>
        <span className="w-10">{100 - homePossession}%</span>
      </div>
    </div>
  )
}
