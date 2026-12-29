'use client'

import { useMemo } from 'react'
import type { MatchEvent, Player } from '@/engine/match/simulator'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition } from '@/lib/i18n/positions'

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

// Coordenadas horizontais (0..100 x 0..100) — Casa ataca da esquerda para a direita
const HOME_BASE_SLOTS = [
  { x: 6, y: 50 }, // GK
  { x: 20, y: 18 }, { x: 18, y: 40 }, { x: 18, y: 60 }, { x: 20, y: 82 }, // DEF
  { x: 35, y: 26 }, { x: 32, y: 50 }, { x: 35, y: 74 }, // MID
  { x: 46, y: 20 }, { x: 48, y: 50 }, { x: 46, y: 80 }, // ATT
]

const AWAY_BASE_SLOTS = HOME_BASE_SLOTS.map((p) => ({ x: 100 - p.x, y: 100 - p.y }))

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
  const { locale } = useLocale()
  const hColor = homeColor || '#10b981'
  const aColor = awayColor && awayColor !== hColor ? awayColor : '#ef4444'

  const { ball, phaseShift, isGoalFlash } = useMemo(() => {
    const ev = lastEvent
    const isHomeEv = ev ? ev.team_id === homeTeamId : homePossession >= 50
    const jitterY = ((minute * 37) % 44) + 28 // 28..72 determinístico por minuto

    if (!ev || minute === 0) {
      return { ball: { x: 50, y: 50 }, phaseShift: 0, isGoalFlash: false }
    }

    if (ev.type === 'GOAL') {
      return {
        ball: { x: isHomeEv ? 97 : 3, y: 50 },
        phaseShift: isHomeEv ? 16 : -16,
        isGoalFlash: true,
      }
    }
    if (ev.type === 'SAVE' || ev.type === 'CHANCE' || ev.type === 'PENALTY') {
      return {
        ball: { x: isHomeEv ? 88 : 12, y: ev.type === 'PENALTY' ? 50 : jitterY },
        phaseShift: isHomeEv ? 14 : -14,
        isGoalFlash: false,
      }
    }
    if (ev.type === 'CORNER') {
      return {
        ball: { x: isHomeEv ? 96 : 4, y: minute % 2 === 0 ? 6 : 94 },
        phaseShift: isHomeEv ? 15 : -15,
        isGoalFlash: false,
      }
    }
    if (ev.type === 'FOUL' || ev.type === 'YELLOW_CARD' || ev.type === 'RED_CARD') {
      return {
        ball: { x: isHomeEv ? 42 : 58, y: jitterY },
        phaseShift: isHomeEv ? -4 : 4,
        isGoalFlash: false,
      }
    }

    const baseX = isHomeEv ? 56 + ((minute * 13) % 24) : 44 - ((minute * 13) % 24)
    return {
      ball: { x: baseX, y: jitterY },
      phaseShift: isHomeEv ? 8 : -8,
      isGoalFlash: false,
    }
  }, [lastEvent, homeTeamId, minute, homePossession])

  return (
    <div className="space-y-2">
      <div className="relative w-full aspect-[16/9] max-h-[300px] rounded-xl overflow-hidden border-2 border-emerald-500/35 bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-950 shadow-inner select-none">
        {/* Listras do gramado */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 40px, transparent 40px, transparent 80px)',
          }}
        />

        {/* Linhas do campo horizontal */}
        <div className="absolute inset-3 border border-white/30 rounded-sm pointer-events-none" />
        <div className="absolute top-3 bottom-3 left-1/2 border-l border-white/30 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-white/30 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/60 pointer-events-none" />
        {/* Áreas */}
        <div className="absolute left-3 top-1/2 -translate-y-1/2 w-14 h-36 border border-l-0 border-white/30 pointer-events-none" />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 w-14 h-36 border border-r-0 border-white/30 pointer-events-none" />
        {/* Pequenas áreas / Gols */}
        <div className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-16 border border-l-0 border-white/40 pointer-events-none" />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-16 border border-r-0 border-white/40 pointer-events-none" />

        {/* 11 Jogadores da Casa */}
        {HOME_BASE_SLOTS.map((slot, idx) => {
          const p = homePlayers[idx]
          const shift = idx === 0 ? 0 : phaseShift
          const wobbleY = isRunning ? (((minute + idx * 3) % 5) - 2) * 1.4 : 0
          const x = Math.max(5, Math.min(92, slot.x + shift))
          const y = Math.max(8, Math.min(92, slot.y + wobbleY))
          return (
            <div
              key={`h-${idx}`}
              style={{ left: `${x}%`, top: `${y}%`, backgroundColor: hColor }}
              title={p ? `${p.first_name} ${p.last_name} (${getLocalizedPosition(p.position, locale)})` : homeName}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-md transition-all duration-500 ease-out"
            />
          )
        })}

        {/* 11 Jogadores Visitantes */}
        {AWAY_BASE_SLOTS.map((slot, idx) => {
          const p = awayPlayers[idx]
          const shift = idx === 0 ? 0 : phaseShift
          const wobbleY = isRunning ? (((minute + idx * 5) % 5) - 2) * 1.4 : 0
          const x = Math.max(8, Math.min(95, slot.x + shift))
          const y = Math.max(8, Math.min(92, slot.y + wobbleY))
          return (
            <div
              key={`a-${idx}`}
              style={{ left: `${x}%`, top: `${y}%`, backgroundColor: aColor }}
              title={p ? `${p.first_name} ${p.last_name} (${getLocalizedPosition(p.position, locale)})` : awayName}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-md transition-all duration-500 ease-out"
            />
          )
        })}

        {/* Bola */}
        <div
          style={{ left: `${ball.x}%`, top: `${ball.y}%` }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white border border-black shadow-[0_0_10px_rgba(255,255,255,0.95)] transition-all duration-500 ease-out z-20 ${
            isGoalFlash ? 'scale-150 ring-4 ring-amber-400' : ''
          }`}
        />

        {/* Banner de GOL */}
        {isGoalFlash && lastEvent && (
          <div className="absolute inset-x-0 top-3 flex justify-center z-30 animate-bounce">
            <div className="px-4 py-1.5 rounded-full bg-amber-500 text-black font-black text-xs sm:text-sm shadow-xl border-2 border-white">
              ⚽ GOOOL! {lastEvent.player_name || 'Gol!'} ({lastEvent.minute}&apos;)
            </div>
          </div>
        )}

        {/* Legenda discreta no rodapé do campo */}
        <div className="absolute bottom-1.5 inset-x-4 flex items-center justify-between text-[10px] font-bold text-white/80 pointer-events-none">
          <span className="flex items-center gap-1.5 bg-black/50 px-2 py-0.5 rounded">
            <span className="w-2.5 h-2.5 rounded-full border border-white" style={{ backgroundColor: hColor }} />
            {homeName}
          </span>
          <span className="bg-black/50 px-2 py-0.5 rounded text-emerald-300">
            CAMPO 2D AO VIVO
          </span>
          <span className="flex items-center gap-1.5 bg-black/50 px-2 py-0.5 rounded">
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
