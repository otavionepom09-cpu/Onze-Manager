'use client'

import { useEffect, useRef } from 'react'

interface Vec3 {
  x: number
  y: number
  z: number
}

const HOME_NODES: [number, number][] = [
  [-0.88, 0],
  [-0.58, -0.58], [-0.62, -0.2], [-0.62, 0.2], [-0.58, 0.58],
  [-0.25, -0.42], [-0.32, 0], [-0.25, 0.42],
  [0.08, -0.55], [0.16, 0], [0.08, 0.55],
]

const AWAY_NODES: [number, number][] = HOME_NODES.map(([x, z]) => [-x, -z])

export function TacticalPitch3DCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let width = 0
    let height = 0
    let rafId = 0
    let mouseX = 0
    let mouseY = 0
    let smoothX = 0
    let smoothY = 0

    // Partículas atmosféricas de holofote de estádio
    const particles = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73) % 100) / 50 - 1,
      y: ((i * 41) % 100) / 100,
      z: ((i * 59) % 100) / 50 - 1,
      speed: 0.0018 + ((i % 7) * 0.0004),
      size: 1.2 + (i % 3) * 0.7,
    }))

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    window.addEventListener('resize', resize)

    const onMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2
    }
    window.addEventListener('mousemove', onMouseMove, { passive: true })

    const project = (p: Vec3, rotY: number, rotX: number) => {
      // Rotação em Y (giro do estádio)
      const cosY = Math.cos(rotY)
      const sinY = Math.sin(rotY)
      const x1 = p.x * cosY - p.z * sinY
      const z1 = p.x * sinY + p.z * cosY

      // Rotação em X (inclinação da câmera)
      const cosX = Math.cos(rotX)
      const sinX = Math.sin(rotX)
      const y2 = p.y * cosX - z1 * sinX
      const z2 = p.y * sinX + z1 * cosX

      const camDist = 3.1
      const scale = (Math.min(width, height) * 0.92) / (z2 + camDist)
      return {
        x: width * 0.5 + x1 * scale,
        y: height * 0.54 + y2 * scale,
        scale,
        z: z2,
      }
    }

    const drawLine3D = (a: Vec3, b: Vec3, rotY: number, rotX: number, stroke: string, lw = 1.2) => {
      const pa = project(a, rotY, rotX)
      const pb = project(b, rotY, rotX)
      ctx.beginPath()
      ctx.moveTo(pa.x, pa.y)
      ctx.lineTo(pb.x, pb.y)
      ctx.strokeStyle = stroke
      ctx.lineWidth = lw
      ctx.stroke()
    }

    let t = 0
    const render = () => {
      if (!reducedMotion) t += 0.0065
      smoothX += (mouseX - smoothX) * 0.05
      smoothY += (mouseY - smoothY) * 0.05

      ctx.clearRect(0, 0, width, height)

      // Holofotes diagonais de estádio em noite de final
      const spotL = ctx.createRadialGradient(width * 0.15, height * 0.05, 10, width * 0.35, height * 0.45, width * 0.55)
      spotL.addColorStop(0, 'rgba(16, 185, 129, 0.24)')
      spotL.addColorStop(0.5, 'rgba(16, 185, 129, 0.06)')
      spotL.addColorStop(1, 'rgba(6, 10, 18, 0)')
      ctx.fillStyle = spotL
      ctx.fillRect(0, 0, width, height)

      const spotR = ctx.createRadialGradient(width * 0.85, height * 0.05, 10, width * 0.68, height * 0.45, width * 0.52)
      spotR.addColorStop(0, 'rgba(245, 158, 11, 0.16)')
      spotR.addColorStop(0.5, 'rgba(16, 185, 129, 0.05)')
      spotR.addColorStop(1, 'rgba(6, 10, 18, 0)')
      ctx.fillStyle = spotR
      ctx.fillRect(0, 0, width, height)

      const scrollFactor = Math.min(1, window.scrollY / 900)
      const rotY = Math.sin(t * 0.45) * 0.26 + smoothX * 0.2
      const rotX = 0.58 + smoothY * 0.07 + scrollFactor * 0.16

      // Dimensões do campo 3D no plano Y = 0
      const W = 1.62
      const H = 1.02

      // Preenchimento do gramado 3D com faixas de corte sutis
      const c1 = project({ x: -W, y: 0, z: -H }, rotY, rotX)
      const c2 = project({ x: W, y: 0, z: -H }, rotY, rotX)
      const c3 = project({ x: W, y: 0, z: H }, rotY, rotX)
      const c4 = project({ x: -W, y: 0, z: H }, rotY, rotX)
      ctx.beginPath()
      ctx.moveTo(c1.x, c1.y)
      ctx.lineTo(c2.x, c2.y)
      ctx.lineTo(c3.x, c3.y)
      ctx.lineTo(c4.x, c4.y)
      ctx.closePath()
      const turfGrad = ctx.createLinearGradient(0, c1.y, 0, c3.y)
      turfGrad.addColorStop(0, 'rgba(6, 78, 59, 0.36)')
      turfGrad.addColorStop(0.5, 'rgba(16, 185, 129, 0.16)')
      turfGrad.addColorStop(1, 'rgba(6, 78, 59, 0.42)')
      ctx.fillStyle = turfGrad
      ctx.fill()

      // Faixas alternadas de gramado 3D
      const stripes = 10
      const stripeW = (W * 2) / stripes
      for (let s = 0; s < stripes; s += 2) {
        const sx0 = -W + s * stripeW
        const sx1 = sx0 + stripeW
        const p1 = project({ x: sx0, y: 0, z: -H }, rotY, rotX)
        const p2 = project({ x: sx1, y: 0, z: -H }, rotY, rotX)
        const p3 = project({ x: sx1, y: 0, z: H }, rotY, rotX)
        const p4 = project({ x: sx0, y: 0, z: H }, rotY, rotX)
        ctx.beginPath()
        ctx.moveTo(p1.x, p1.y)
        ctx.lineTo(p2.x, p2.y)
        ctx.lineTo(p3.x, p3.y)
        ctx.lineTo(p4.x, p4.y)
        ctx.closePath()
        ctx.fillStyle = 'rgba(52, 211, 153, 0.055)'
        ctx.fill()
      }

      // Contorno principal do campo (mais nítido e vivo)
      const lineMain = 'rgba(110, 231, 183, 0.72)'
      drawLine3D({ x: -W, y: 0, z: -H }, { x: W, y: 0, z: -H }, rotY, rotX, lineMain, 2.1)
      drawLine3D({ x: W, y: 0, z: -H }, { x: W, y: 0, z: H }, rotY, rotX, lineMain, 2.1)
      drawLine3D({ x: W, y: 0, z: H }, { x: -W, y: 0, z: H }, rotY, rotX, lineMain, 2.1)
      drawLine3D({ x: -W, y: 0, z: H }, { x: -W, y: 0, z: -H }, rotY, rotX, lineMain, 2.1)
      // Linha do meio-campo
      drawLine3D({ x: 0, y: 0, z: -H }, { x: 0, y: 0, z: H }, rotY, rotX, lineMain, 1.8)

      // Grandes áreas
      const boxW = 0.34
      const boxH = 0.5
      for (const side of [-1, 1]) {
        const xOuter = side * W
        const xInner = side * (W - boxW)
        drawLine3D({ x: xOuter, y: 0, z: -boxH }, { x: xInner, y: 0, z: -boxH }, rotY, rotX, lineMain, 1.4)
        drawLine3D({ x: xInner, y: 0, z: -boxH }, { x: xInner, y: 0, z: boxH }, rotY, rotX, lineMain, 1.4)
        drawLine3D({ x: xInner, y: 0, z: boxH }, { x: xOuter, y: 0, z: boxH }, rotY, rotX, lineMain, 1.4)
      }

      // Círculo central 3D
      ctx.beginPath()
      const segs = 36
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2
        const pt = project({ x: Math.cos(ang) * 0.28, y: 0, z: Math.sin(ang) * 0.28 }, rotY, rotX)
        if (i === 0) ctx.moveTo(pt.x, pt.y)
        else ctx.lineTo(pt.x, pt.y)
      }
      ctx.strokeStyle = lineMain
      ctx.lineWidth = 1.5
      ctx.stroke()

      // Desenha jogadores 3D + linhas táticas de passe
      const wave = Math.sin(t * 1.4) * 0.14
      const homePts = HOME_NODES.map(([nx, nz], idx) => {
        const x = nx * W + (idx === 0 ? 0 : wave)
        const z = nz * H + Math.sin(t * 1.8 + idx) * 0.03
        return project({ x, y: -0.02, z }, rotY, rotX)
      })
      const awayPts = AWAY_NODES.map(([nx, nz], idx) => {
        const x = nx * W + (idx === 0 ? 0 : wave * 0.85)
        const z = nz * H + Math.cos(t * 1.6 + idx) * 0.03
        return project({ x, y: -0.02, z }, rotY, rotX)
      })

      // Linhas de conexão tática do time da casa (meio -> ataque)
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)'
      ctx.lineWidth = 1.1
      for (const [a, b] of [[5, 6], [6, 7], [6, 9], [5, 8], [7, 10], [8, 9], [9, 10]]) {
        ctx.beginPath()
        ctx.moveTo(homePts[a].x, homePts[a].y)
        ctx.lineTo(homePts[b].x, homePts[b].y)
        ctx.stroke()
      }

      for (const pt of homePts) {
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, Math.max(3, pt.scale * 0.022), 0, Math.PI * 2)
        ctx.fillStyle = '#10B981'
        ctx.fill()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.2
        ctx.stroke()
      }

      for (const pt of awayPts) {
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, Math.max(3, pt.scale * 0.021), 0, Math.PI * 2)
        ctx.fillStyle = '#F59E0B'
        ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'
        ctx.lineWidth = 1
        ctx.stroke()
      }

      // Bola luminosa percorrendo uma jogada aérea em arco 3D
      const ballPhase = (t * 0.9) % 1
      const bx = -0.35 + ballPhase * 1.35
      const bz = Math.sin(ballPhase * Math.PI * 2) * 0.42
      const by = -Math.sin(ballPhase * Math.PI) * 0.22
      const bp = project({ x: bx, y: by, z: bz }, rotY, rotX)
      const ballGlow = ctx.createRadialGradient(bp.x, bp.y, 1, bp.x, bp.y, 18)
      ballGlow.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
      ballGlow.addColorStop(0.4, 'rgba(52, 211, 153, 0.55)')
      ballGlow.addColorStop(1, 'rgba(16, 185, 129, 0)')
      ctx.fillStyle = ballGlow
      ctx.beginPath()
      ctx.arc(bp.x, bp.y, 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(bp.x, bp.y, 4.2, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()

      // Partículas atmosféricas subindo
      for (const p of particles) {
        if (!reducedMotion) {
          p.y -= p.speed
          if (p.y < -0.7) p.y = 0.2
        }
        const pp = project({ x: p.x * W, y: p.y, z: p.z * H }, rotY, rotX)
        ctx.fillStyle = 'rgba(167, 243, 208, 0.28)'
        ctx.beginPath()
        ctx.arc(pp.x, pp.y, p.size, 0, Math.PI * 2)
        ctx.fill()
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render)
      }
    }

    render()

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMouseMove)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="w-full h-full block pointer-events-none"
    />
  )
}
