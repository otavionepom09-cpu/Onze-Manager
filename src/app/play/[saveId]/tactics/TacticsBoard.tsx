'use client'

import { useMemo, useRef, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { AlertTriangle, ArrowLeftRight, Globe2, HeartPulse, Move, RotateCcw, Save, Shield, Sparkles, Wand2 } from 'lucide-react'
import { saveTactics } from './actions'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition, getPositionOrder } from '@/lib/i18n/positions'
import { ClubKit } from '@/components/domain/ClubKit'
import { assignSquadJerseyNumbers } from '@/lib/constants/realJerseyNumbers'
import { useToast } from '@/components/ui/ToastProvider'
import {
  getForeignLimitRule,
  getMedicalRecoveryBonusPct,
  isPlayerForeignForLeague,
} from '@/lib/constants/squadRules'

interface Player {
  player_id: string
  squad_status: string
  current_overall?: number
  fitness?: number
  morale?: number
  players: {
    first_name: string
    last_name: string
    position: string
    secondary_positions?: string[]
    overall: number
    countries?: { code?: string | null } | { code?: string | null }[] | null
  }
}

type FormationKey =
  | '4-3-3'
  | '4-2-3-1'
  | '4-4-2'
  | '4-3-1-2'
  | '4-1-4-1'
  | '4-3-2-1'
  | '4-5-1'
  | '4-2-4'
  | '3-5-2'
  | '3-4-3'
  | '3-4-2-1'
  | '5-3-2'
  | '5-4-1'

interface TacticsData {
  formation: FormationKey
  mentality: 'VERY_DEFENSIVE' | 'DEFENSIVE' | 'BALANCED' | 'ATTACKING' | 'VERY_ATTACKING'
  play_style: 'POSSESSION' | 'COUNTER' | 'DIRECT' | 'WING_PLAY' | 'BALANCED'
  pressing: 'LOW' | 'MEDIUM' | 'HIGH' | 'GEGENPRESS'
  defensive_line: 'DEEP' | 'NORMAL' | 'HIGH'
  captain_player_id?: string | null
  penalty_taker_id?: string | null
  free_kick_taker_id?: string | null
  corner_taker_id?: string | null
  lineup_slots?: Record<string, string>
}

const FORMATION_OPTIONS: { value: FormationKey; label: string }[] = [
  { value: '4-3-3', label: '4-3-3 (Clássico / Pontas)' },
  { value: '4-2-3-1', label: '4-2-3-1 (Moderno / 2 Volantes)' },
  { value: '4-4-2', label: '4-4-2 (Duas Linhas de 4)' },
  { value: '4-3-1-2', label: '4-3-1-2 (Losango / Diamante)' },
  { value: '4-1-4-1', label: '4-1-4-1 (Compacto / 1 Volante)' },
  { value: '4-3-2-1', label: '4-3-2-1 (Árvore de Natal)' },
  { value: '4-5-1', label: '4-5-1 (Meio-Campo Povoado)' },
  { value: '4-2-4', label: '4-2-4 (Ultraofensivo)' },
  { value: '3-5-2', label: '3-5-2 (Alas & 2 Atacantes)' },
  { value: '3-4-3', label: '3-4-3 (3 Zagueiros + Tridente)' },
  { value: '3-4-2-1', label: '3-4-2-1 (2 Meias + Centroavante)' },
  { value: '5-3-2', label: '5-3-2 (Linha de 5 + Contra-ataque)' },
  { value: '5-4-1', label: '5-4-1 (Bloco Baixo / Retranca)' },
]

const FORMATION_COORDS: Record<FormationKey, { label: string; x: number; y: number }[]> = {
  '4-3-3': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'CM', x: 28, y: 48 },
    { label: 'DM', x: 50, y: 56 },
    { label: 'CM', x: 72, y: 48 },
    { label: 'LW', x: 18, y: 22 },
    { label: 'ST', x: 50, y: 15 },
    { label: 'RW', x: 82, y: 22 },
  ],
  '4-2-3-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'DM', x: 37, y: 56 },
    { label: 'DM', x: 63, y: 56 },
    { label: 'LW', x: 18, y: 34 },
    { label: 'AM', x: 50, y: 36 },
    { label: 'RW', x: 82, y: 34 },
    { label: 'ST', x: 50, y: 15 },
  ],
  '4-4-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'LM', x: 15, y: 46 },
    { label: 'CM', x: 38, y: 50 },
    { label: 'CM', x: 62, y: 50 },
    { label: 'RM', x: 85, y: 46 },
    { label: 'ST', x: 37, y: 18 },
    { label: 'ST', x: 63, y: 18 },
  ],
  '4-3-1-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'CM', x: 26, y: 50 },
    { label: 'DM', x: 50, y: 58 },
    { label: 'CM', x: 74, y: 50 },
    { label: 'AM', x: 50, y: 35 },
    { label: 'ST', x: 36, y: 17 },
    { label: 'ST', x: 64, y: 17 },
  ],
  '4-1-4-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'DM', x: 50, y: 58 },
    { label: 'LM', x: 14, y: 40 },
    { label: 'CM', x: 37, y: 43 },
    { label: 'CM', x: 63, y: 43 },
    { label: 'RM', x: 86, y: 40 },
    { label: 'ST', x: 50, y: 16 },
  ],
  '4-3-2-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'CM', x: 26, y: 53 },
    { label: 'DM', x: 50, y: 56 },
    { label: 'CM', x: 74, y: 53 },
    { label: 'AM', x: 34, y: 33 },
    { label: 'AM', x: 66, y: 33 },
    { label: 'ST', x: 50, y: 15 },
  ],
  '4-5-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 73 },
    { label: 'CB', x: 38, y: 76 },
    { label: 'CB', x: 62, y: 76 },
    { label: 'RB', x: 85, y: 73 },
    { label: 'LM', x: 13, y: 46 },
    { label: 'CM', x: 33, y: 50 },
    { label: 'DM', x: 50, y: 55 },
    { label: 'CM', x: 67, y: 50 },
    { label: 'RM', x: 87, y: 46 },
    { label: 'ST', x: 50, y: 17 },
  ],
  '4-2-4': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 73 },
    { label: 'CB', x: 38, y: 76 },
    { label: 'CB', x: 62, y: 76 },
    { label: 'RB', x: 85, y: 73 },
    { label: 'CM', x: 37, y: 52 },
    { label: 'CM', x: 63, y: 52 },
    { label: 'LW', x: 14, y: 24 },
    { label: 'ST', x: 38, y: 17 },
    { label: 'ST', x: 62, y: 17 },
    { label: 'RW', x: 86, y: 24 },
  ],
  '3-5-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'CB', x: 25, y: 74 },
    { label: 'CB', x: 50, y: 76 },
    { label: 'CB', x: 75, y: 74 },
    { label: 'LM', x: 12, y: 48 },
    { label: 'DM', x: 35, y: 54 },
    { label: 'AM', x: 50, y: 38 },
    { label: 'DM', x: 65, y: 54 },
    { label: 'RM', x: 88, y: 48 },
    { label: 'ST', x: 37, y: 18 },
    { label: 'ST', x: 63, y: 18 },
  ],
  '3-4-3': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'CB', x: 24, y: 74 },
    { label: 'CB', x: 50, y: 76 },
    { label: 'CB', x: 76, y: 74 },
    { label: 'LM', x: 13, y: 48 },
    { label: 'CM', x: 38, y: 52 },
    { label: 'CM', x: 62, y: 52 },
    { label: 'RM', x: 87, y: 48 },
    { label: 'LW', x: 18, y: 22 },
    { label: 'ST', x: 50, y: 15 },
    { label: 'RW', x: 82, y: 22 },
  ],
  '3-4-2-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'CB', x: 24, y: 74 },
    { label: 'CB', x: 50, y: 76 },
    { label: 'CB', x: 76, y: 74 },
    { label: 'LWB', x: 13, y: 52 },
    { label: 'DM', x: 38, y: 55 },
    { label: 'DM', x: 62, y: 55 },
    { label: 'RWB', x: 87, y: 52 },
    { label: 'AM', x: 33, y: 33 },
    { label: 'AM', x: 67, y: 33 },
    { label: 'ST', x: 50, y: 15 },
  ],
  '5-3-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LWB', x: 12, y: 66 },
    { label: 'CB', x: 30, y: 75 },
    { label: 'CB', x: 50, y: 76 },
    { label: 'CB', x: 70, y: 75 },
    { label: 'RWB', x: 88, y: 66 },
    { label: 'CM', x: 28, y: 48 },
    { label: 'CM', x: 50, y: 52 },
    { label: 'CM', x: 72, y: 48 },
    { label: 'ST', x: 37, y: 18 },
    { label: 'ST', x: 63, y: 18 },
  ],
  '5-4-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LWB', x: 12, y: 67 },
    { label: 'CB', x: 30, y: 76 },
    { label: 'CB', x: 50, y: 77 },
    { label: 'CB', x: 70, y: 76 },
    { label: 'RWB', x: 88, y: 67 },
    { label: 'LM', x: 16, y: 46 },
    { label: 'CM', x: 39, y: 50 },
    { label: 'CM', x: 61, y: 50 },
    { label: 'RM', x: 84, y: 46 },
    { label: 'ST', x: 50, y: 18 },
  ],
}

const BENCH_POSITION_GROUPS: { id: string; label: string; colorClass: string; positions: string[] }[] = [
  { id: 'GK', label: 'Goleiros', colorClass: 'text-amber-400', positions: ['GK'] },
  { id: 'CB', label: 'Zagueiros', colorClass: 'text-sky-400', positions: ['CB'] },
  { id: 'FB', label: 'Laterais & Alas', colorClass: 'text-cyan-400', positions: ['LB', 'RB', 'LWB', 'RWB'] },
  { id: 'DM', label: 'Volantes', colorClass: 'text-emerald-400', positions: ['DM'] },
  { id: 'MID', label: 'Meio-Campistas', colorClass: 'text-green-400', positions: ['CM', 'LM', 'RM', 'AM'] },
  { id: 'ATT', label: 'Pontas & Atacantes', colorClass: 'text-rose-400', positions: ['LW', 'RW', 'CF', 'ST'] },
]

const COMPATIBLE_POSITIONS: Record<string, string[]> = {
  GK: ['GK'],
  CB: ['CB', 'DM'],
  LB: ['LB', 'LWB', 'CB', 'LM'],
  RB: ['RB', 'RWB', 'CB', 'RM'],
  LWB: ['LWB', 'LB', 'LM', 'LW'],
  RWB: ['RWB', 'RB', 'RM', 'RW'],
  DM: ['DM', 'CM', 'CB'],
  CM: ['CM', 'DM', 'AM', 'LM', 'RM'],
  AM: ['AM', 'CM', 'LW', 'RW', 'CF'],
  LM: ['LM', 'LW', 'LB', 'CM'],
  RM: ['RM', 'RW', 'RB', 'CM'],
  LW: ['LW', 'RW', 'LM', 'AM', 'ST'],
  RW: ['RW', 'LW', 'RM', 'AM', 'ST'],
  ST: ['ST', 'CF', 'LW', 'RW', 'AM'],
}

function getPositionFit(player: Player, slotLabel: string): 'NATURAL' | 'COMPATIBLE' | 'OUT' {
  if (player.players.position === slotLabel) return 'NATURAL'
  if (player.players.secondary_positions?.includes(slotLabel)) return 'COMPATIBLE'
  if (COMPATIBLE_POSITIONS[slotLabel]?.includes(player.players.position)) return 'COMPATIBLE'
  return 'OUT'
}

function autoPickLineup(
  players: Player[],
  formation: TacticsData['formation']
): Record<string, string> {
  const slots = FORMATION_COORDS[formation]
  const used = new Set<string>()
  const result: Record<string, string> = {}

  const sorted = [...players].sort(
    (a, b) => (b.current_overall ?? b.players.overall) - (a.current_overall ?? a.players.overall)
  )

  // Passo 1: encaixa naturais primeiro
  slots.forEach((slot, idx) => {
    const match = sorted.find(
      (p) => !used.has(p.player_id) && p.players.position === slot.label
    )
    if (match) {
      result[String(idx)] = match.player_id
      used.add(match.player_id)
    }
  })

  // Passo 2: compatíveis
  slots.forEach((slot, idx) => {
    if (result[String(idx)]) return
    const match = sorted.find(
      (p) => !used.has(p.player_id) && getPositionFit(p, slot.label) === 'COMPATIBLE'
    )
    if (match) {
      result[String(idx)] = match.player_id
      used.add(match.player_id)
    }
  })

  // Passo 3: melhor restante
  slots.forEach((_, idx) => {
    if (result[String(idx)]) return
    const match = sorted.find((p) => !used.has(p.player_id))
    if (match) {
      result[String(idx)] = match.player_id
      used.add(match.player_id)
    }
  })

  return result
}

export function TacticsBoard({
  saveId,
  initialTactics,
  players,
  clubName = 'Seu Clube',
  clubShortName = null,
  clubCountryCode = 'BRA',
  medicalLevel = 1,
}: {
  saveId: string
  initialTactics: TacticsData
  players: Player[]
  clubName?: string
  clubShortName?: string | null
  clubCountryCode?: string
  medicalLevel?: number
}) {
  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.player_id, p])),
    [players]
  )
  const jerseyMap = useMemo(
    () =>
      assignSquadJerseyNumbers(
        players.map((p) => ({
          id: p.player_id,
          first_name: p.players.first_name,
          last_name: p.players.last_name,
          position: p.players.position,
        }))
      ),
    [players]
  )

  const [tactics, setTactics] = useState<TacticsData>(() => {
    const existing = initialTactics.lineup_slots || {}
    const validIds = Object.values(existing).filter((id) => playerMap.has(id))
    const initialSlots =
      validIds.length === 11
        ? existing
        : autoPickLineup(players, initialTactics.formation)
    return { ...initialTactics, lineup_slots: initialSlots }
  })

  const { locale } = useLocale()
  const toast = useToast()
  const pitchRef = useRef<HTMLDivElement | null>(null)
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(null)
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null)
  const dragMovedRef = useRef(false)
  const [customCoords, setCustomCoords] = useState<Record<number, { x: number; y: number }>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const baseCoords = FORMATION_COORDS[tactics.formation]
  const coords = useMemo(
    () =>
      baseCoords.map((c, idx) => ({
        ...c,
        x: customCoords[idx]?.x ?? c.x,
        y: customCoords[idx]?.y ?? c.y,
      })),
    [baseCoords, customCoords]
  )

  // Calcula postura tática em tempo real a partir da altura média dos 10 jogadores de linha
  const pitchPosture = useMemo(() => {
    const outfield = coords.slice(1)
    const avgY = outfield.reduce((acc, c) => acc + c.y, 0) / Math.max(1, outfield.length)
    const minX = Math.min(...outfield.map((c) => c.x))
    const maxX = Math.max(...outfield.map((c) => c.x))
    const spreadX = maxX - minX

    let mentality: TacticsData['mentality'] = 'BALANCED'
    let defensive_line: TacticsData['defensive_line'] = 'NORMAL'
    let pressing: TacticsData['pressing'] = 'MEDIUM'
    let label = 'Equilibrada'

    if (avgY >= 64) {
      mentality = 'VERY_DEFENSIVE'
      defensive_line = 'DEEP'
      pressing = 'LOW'
      label = 'Retranca Total (Bloco Baixo)'
    } else if (avgY >= 56) {
      mentality = 'DEFENSIVE'
      defensive_line = 'DEEP'
      pressing = 'LOW'
      label = 'Defensiva / Contra-ataque'
    } else if (avgY <= 36) {
      mentality = 'VERY_ATTACKING'
      defensive_line = 'HIGH'
      pressing = 'GEGENPRESS'
      label = 'Pressão Total (Linha Ultra Alta)'
    } else if (avgY <= 44) {
      mentality = 'ATTACKING'
      defensive_line = 'HIGH'
      pressing = 'HIGH'
      label = 'Ofensiva (Linha Alta)'
    }

    const play_style: TacticsData['play_style'] =
      spreadX >= 74 ? 'WING_PLAY' : avgY >= 58 ? 'COUNTER' : avgY <= 42 ? 'POSSESSION' : tactics.play_style

    return { avgY: Math.round(avgY), label, mentality, defensive_line, pressing, play_style }
  }, [coords, tactics.play_style])

  const handlePointerMoveOnPitch = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingIdx === null || !pitchRef.current) return
    const rect = pitchRef.current.getBoundingClientRect()
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100))
    // Goleiro fica na área (78..94); jogadores de linha livres de 10..84!
    const minY = draggingIdx === 0 ? 78 : 10
    const maxY = draggingIdx === 0 ? 94 : 84
    const y = Math.max(minY, Math.min(maxY, ((e.clientY - rect.top) / rect.height) * 100))
    dragMovedRef.current = true
    setCustomCoords((prev) => ({ ...prev, [draggingIdx]: { x: Math.round(x), y: Math.round(y) } }))
  }

  const handlePointerUpOnPitch = () => {
    if (draggingIdx === null) return
    const moved = dragMovedRef.current
    setDraggingIdx(null)
    if (moved) {
      // Sincroniza mentalidade/linha defensiva/pressão com o novo posicionamento arrastado!
      setTactics((prev) => ({
        ...prev,
        mentality: pitchPosture.mentality,
        defensive_line: pitchPosture.defensive_line,
        pressing: pitchPosture.pressing,
        play_style: pitchPosture.play_style,
      }))
    }
  }
  const slots = tactics.lineup_slots || {}
  const onPitchIds = useMemo(() => new Set(Object.values(slots)), [slots])

  const benchAndReserves = useMemo(
    () =>
      players
        .filter((p) => !onPitchIds.has(p.player_id))
        .sort((a, b) => {
          const posDiff = getPositionOrder(a.players.position) - getPositionOrder(b.players.position)
          if (posDiff !== 0) return posDiff
          return (b.current_overall ?? b.players.overall) - (a.current_overall ?? a.players.overall)
        }),
    [players, onPitchIds]
  )

  const groupedBench = useMemo(() => {
    const groups = BENCH_POSITION_GROUPS.map((g) => ({
      ...g,
      items: benchAndReserves.filter((p) => g.positions.includes(p.players.position)),
    })).filter((g) => g.items.length > 0)

    const knownPositions = new Set(BENCH_POSITION_GROUPS.flatMap((g) => g.positions))
    const others = benchAndReserves.filter((p) => !knownPositions.has(p.players.position))
    if (others.length > 0) {
      groups.push({ id: 'OTHER', label: 'Outros', colorClass: 'text-muted-foreground', positions: [], items: others })
    }
    return groups
  }, [benchAndReserves])

  // Calcula entrosamento e força média dos 11 em campo
  const { chemistry, avgOvr } = useMemo(() => {
    let fitSum = 0
    let ovrSum = 0
    let count = 0
    coords.forEach((slot, idx) => {
      const p = playerMap.get(slots[String(idx)])
      if (!p) return
      count++
      ovrSum += p.current_overall ?? p.players.overall
      const fit = getPositionFit(p, slot.label)
      fitSum += fit === 'NATURAL' ? 100 : fit === 'COMPATIBLE' ? 80 : 45
    })
    return {
      chemistry: count > 0 ? Math.round(fitSum / count) : 0,
      avgOvr: count > 0 ? Math.round(ovrSum / count) : 0,
    }
  }, [coords, slots, playerMap])

  const handleSlotClick = (idx: number) => {
    setFeedback(null)
    if (selectedSlotIdx === null) {
      setSelectedSlotIdx(idx)
      return
    }
    if (selectedSlotIdx === idx) {
      setSelectedSlotIdx(null)
      return
    }
    // Troca dois jogadores de posição no campo
    const nextSlots = { ...slots }
    const a = nextSlots[String(selectedSlotIdx)]
    const b = nextSlots[String(idx)]
    if (a) nextSlots[String(idx)] = a
    if (b) nextSlots[String(selectedSlotIdx)] = b
    setTactics({ ...tactics, lineup_slots: nextSlots })
    setSelectedSlotIdx(null)
  }

  const handleAssignFromBench = (playerId: string) => {
    if (selectedSlotIdx === null) return
    setFeedback(null)
    const nextSlots = { ...slots, [String(selectedSlotIdx)]: playerId }
    setTactics({ ...tactics, lineup_slots: nextSlots })
    setSelectedSlotIdx(null)
  }

  const handleAutoPick = () => {
    setFeedback(null)
    setSelectedSlotIdx(null)
    setTactics((prev) => ({
      ...prev,
      lineup_slots: autoPickLineup(players, prev.formation),
    }))
  }

  const handleSave = async () => {
    setIsSaving(true)
    setFeedback(null)
    const res = await saveTactics({ saveId, ...tactics })
    setIsSaving(false)
    if (res?.error) {
      setFeedback(`Erro: ${res.error}`)
      toast.error(res.error, 'Erro ao salvar táticas')
    } else {
      setFeedback('Táticas e 11 titulares salvos e sincronizados com o Dia de Jogo!')
      toast.success('Táticas e 11 titulares salvos e sincronizados com o Dia de Jogo!', 'Táticas salvas')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Shield className="h-7 w-7 text-primary" />
            Táticas Interativas
          </h2>
          <p className="text-muted-foreground mt-1">
            Arraste livremente qualquer jogador pelo campo (frente, trás ou lados) para alterar o estilo de jogo, ou clique para trocar com o banco.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {Object.keys(customCoords).length > 0 && (
            <Button type="button" variant="ghost" onClick={() => setCustomCoords({})} className="gap-1.5 text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Resetar Posições
            </Button>
          )}
          <Button type="button" variant="outline" onClick={handleAutoPick} className="gap-2">
            <Wand2 className="h-4 w-4" />
            Auto-Escalar Melhor 11
          </Button>
          <Button onClick={handleSave} disabled={isSaving} size="lg" className="gap-2 font-bold">
            <Save className="h-4 w-4" />
            {isSaving ? 'Salvando...' : 'Salvar Táticas'}
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-primary/15 border border-primary/30 text-sm font-medium text-primary">
          {feedback}
        </div>
      )}

      {/* Regras de Inscrição (Limite de Estrangeiros) + Departamento Médico & Fadiga */}
      {(() => {
        const rule = getForeignLimitRule(clubCountryCode)
        const starterIds = Object.values(tactics.lineup_slots || {})
        const starters = starterIds.map((id) => playerMap.get(id)).filter(Boolean) as Player[]
        const foreignInXI = starters.filter((p) => {
          const cObj = Array.isArray(p.players?.countries) ? p.players.countries[0] : p.players?.countries
          return isPlayerForeignForLeague(cObj?.code, clubCountryCode)
        }).length
        const overForeignLimit = foreignInXI > rule.maxForeignInXI
        const fatiguedStarters = starters.filter((p) => Number(p.fitness ?? 100) < 62)
        const dmBonus = getMedicalRecoveryBonusPct(medicalLevel)

        return (
          <div className="grid gap-3 md:grid-cols-2">
            <div
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                overForeignLimit
                  ? 'border-destructive/50 bg-destructive/15 text-destructive'
                  : 'border-border bg-card/40 text-muted-foreground'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Globe2 className={`h-4 w-4 shrink-0 ${overForeignLimit ? 'text-destructive' : 'text-primary'}`} />
                <div className="min-w-0">
                  <div className="font-bold text-foreground truncate">
                    Inscrição &amp; Estrangeiros ({rule.federation})
                  </div>
                  <div className="text-[11px] truncate">{rule.ruleLabel}</div>
                </div>
              </div>
              <Badge
                variant={overForeignLimit ? 'destructive' : 'outline'}
                className="font-black shrink-0"
              >
                {foreignInXI} / {rule.maxForeignInXI}
              </Badge>
            </div>

            <div
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                fatiguedStarters.length > 0
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                  : 'border-border bg-card/40 text-muted-foreground'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {fatiguedStarters.length > 0 ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                ) : (
                  <HeartPulse className="h-4 w-4 shrink-0 text-emerald-400" />
                )}
                <div className="min-w-0">
                  <div className="font-bold text-foreground truncate">
                    Departamento Médico ({medicalLevel}★ · -{dmBonus}% tempo de lesão)
                  </div>
                  <div className="text-[11px] truncate">
                    {fatiguedStarters.length > 0
                      ? `Risco de lesão muscular em ${fatiguedStarters.length} titular(es) desgastado(s) (< 62% físico).`
                      : 'Elenco titular clinicamente apto e sem suspensões pendentes.'}
                  </div>
                </div>
              </div>
              <Badge variant="outline" className="font-bold shrink-0">
                DM {medicalLevel}★
              </Badge>
            </div>
          </div>
        )
      })()}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Campo interativo */}
        <Card className="lg:col-span-7 bg-card/50 border-border">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                Campo Tático
                <Badge variant="outline" className="text-primary font-bold">
                  {tactics.formation}
                </Badge>
              </CardTitle>
              <CardDescription>
                {selectedSlotIdx !== null
                  ? `Posição ${coords[selectedSlotIdx].label} selecionada — clique em outro titular ou em um reserva.`
                  : 'Verde = posição natural • Amarelo = adaptado • Vermelho = improvisado'}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <Badge variant="outline" className="gap-1 text-[10px] border-primary/40 text-primary">
                <Move className="h-3 w-3" />
                {pitchPosture.label}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <Sparkles className="h-3 w-3 text-primary" />
                Entros. {chemistry}%
              </Badge>
              <Badge variant="outline">OVR {avgOvr}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div
              ref={pitchRef}
              onPointerMove={handlePointerMoveOnPitch}
              onPointerUp={handlePointerUpOnPitch}
              onPointerLeave={handlePointerUpOnPitch}
              className="relative w-full aspect-[4/5] max-h-[540px] rounded-xl overflow-hidden border-2 border-emerald-500/30 bg-gradient-to-b from-emerald-950/90 via-emerald-900/80 to-emerald-950/90 shadow-inner touch-none select-none"
            >
              {/* Linhas do campo */}
              <div className="absolute inset-4 border border-white/20 rounded-sm pointer-events-none" />
              <div className="absolute left-4 right-4 top-1/2 border-t border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 bottom-4 -translate-x-1/2 w-44 h-16 border border-b-0 border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 top-4 -translate-x-1/2 w-44 h-16 border border-t-0 border-white/20 pointer-events-none" />

              {coords.map((slot, idx) => {
                const player = playerMap.get(slots[String(idx)])
                const isSelected = selectedSlotIdx === idx
                const isDragging = draggingIdx === idx
                const fit = player ? getPositionFit(player, slot.label) : 'OUT'
                const fitDot =
                  fit === 'NATURAL'
                    ? 'bg-emerald-400'
                    : fit === 'COMPATIBLE'
                    ? 'bg-amber-400'
                    : 'bg-red-500'
                const jerseyNum = player ? jerseyMap[player.player_id] ?? idx + 1 : idx + 1
                const ovr = player ? player.current_overall ?? player.players.overall : null

                return (
                  <button
                    key={`${slot.label}-${idx}`}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      dragMovedRef.current = false
                      setDraggingIdx(idx)
                    }}
                    onClick={() => {
                      if (dragMovedRef.current) return
                      handleSlotClick(idx)
                    }}
                    style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 cursor-grab active:cursor-grabbing ${
                      isDragging ? 'scale-120 z-30' : isSelected ? 'scale-115 z-20 transition-transform' : 'z-10 transition-transform hover:scale-110'
                    }`}
                  >
                    <div className={`relative rounded-lg ${isSelected || isDragging ? 'ring-2 ring-white/90 bg-white/10 p-0.5' : ''}`}>
                      <ClubKit
                        clubName={clubName}
                        clubShortName={clubShortName}
                        variant={idx === 0 ? 'gk' : 'home'}
                        view="back"
                        jerseyNumber={jerseyNum}
                        size={46}
                        showShorts={false}
                      />
                      {ovr !== null && (
                        <span className="absolute -top-1 -right-1.5 px-1 py-0 rounded bg-slate-950/90 border border-white/25 text-[9px] font-black text-white shadow">
                          {ovr}
                        </span>
                      )}
                      <span
                        className={`absolute -bottom-0.5 -right-1 w-2.5 h-2.5 rounded-full border border-slate-950 ${fitDot}`}
                        title={fit === 'NATURAL' ? 'Posição natural' : fit === 'COMPATIBLE' ? 'Adaptado' : 'Improvisado'}
                      />
                    </div>
                    <div className="px-2 py-0.5 rounded bg-black/85 text-white text-[10px] font-semibold whitespace-nowrap max-w-[104px] truncate border border-white/10">
                      <span className="text-primary mr-1">{getLocalizedPosition(slot.label, locale)}</span>
                      {player ? (player.players.last_name || player.players.first_name) : 'Vazio'}
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Coluna Direita: Banco + Instruções */}
        <div className="lg:col-span-5 space-y-5">
          {/* Banco / Reservas para troca rápida */}
          <Card className="bg-card/50 border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-primary" />
                Banco & Reservas ({benchAndReserves.length})
              </CardTitle>
              <CardDescription className="text-xs">
                {selectedSlotIdx !== null
                  ? `Clique em um jogador abaixo para assumir a vaga de ${coords[selectedSlotIdx].label}.`
                  : 'Selecione um titular no campo para trocá-lo por alguém do banco.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
              {groupedBench.map((group) => (
                <div key={group.id} className="space-y-1">
                  <div className={`text-[10px] font-black uppercase tracking-wider px-1 flex items-center justify-between ${group.colorClass}`}>
                    <span>{group.label}</span>
                    <span className="text-muted-foreground font-semibold">{group.items.length}</span>
                  </div>
                  {group.items.map((p) => {
                    const fit =
                      selectedSlotIdx !== null
                        ? getPositionFit(p, coords[selectedSlotIdx].label)
                        : null
                    return (
                      <button
                        key={p.player_id}
                        type="button"
                        disabled={selectedSlotIdx === null}
                        onClick={() => handleAssignFromBench(p.player_id)}
                        className={`w-full flex items-center justify-between p-2 rounded-lg border text-xs transition-all ${
                          selectedSlotIdx !== null
                            ? 'border-border bg-background/60 hover:border-primary hover:bg-primary/10 cursor-pointer'
                            : 'border-border/50 bg-background/30 opacity-85 cursor-default'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge variant="outline" className="w-10 justify-center text-[10px] font-bold">
                            {getLocalizedPosition(p.players.position, locale)}
                          </Badge>
                          <span className="font-medium truncate">
                            {p.players.first_name} {p.players.last_name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {fit === 'NATURAL' && (
                            <span className="text-[10px] text-emerald-400 font-bold">Natural</span>
                          )}
                          {fit === 'COMPATIBLE' && (
                            <span className="text-[10px] text-amber-400 font-bold">Adapt.</span>
                          )}
                          <span className="font-bold text-primary">
                            {p.current_overall ?? p.players.overall}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Instruções Coletivas */}
          <Card className="bg-card/50 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Instruções Coletivas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Formação</Label>
                  <select
                    value={tactics.formation}
                    onChange={(e) => {
                      const nextForm = e.target.value as FormationKey
                      setCustomCoords({})
                      setTactics({
                        ...tactics,
                        formation: nextForm,
                        lineup_slots: autoPickLineup(players, nextForm),
                      })
                      setSelectedSlotIdx(null)
                    }}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    {FORMATION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Mentalidade</Label>
                  <select
                    value={tactics.mentality}
                    onChange={(e) => setTactics({ ...tactics, mentality: e.target.value as any })}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="VERY_DEFENSIVE">Muito Defensiva</option>
                    <option value="DEFENSIVE">Defensiva</option>
                    <option value="BALANCED">Equilibrada</option>
                    <option value="ATTACKING">Ofensiva</option>
                    <option value="VERY_ATTACKING">Muito Ofensiva</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Estilo de Jogo</Label>
                  <select
                    value={tactics.play_style}
                    onChange={(e) => setTactics({ ...tactics, play_style: e.target.value as any })}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="BALANCED">Equilibrado</option>
                    <option value="POSSESSION">Posse de Bola</option>
                    <option value="COUNTER">Contra-ataque</option>
                    <option value="DIRECT">Jogo Direto</option>
                    <option value="WING_PLAY">Pelos Lados</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Pressão</Label>
                  <select
                    value={tactics.pressing}
                    onChange={(e) => setTactics({ ...tactics, pressing: e.target.value as any })}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="LOW">Baixa</option>
                    <option value="MEDIUM">Média</option>
                    <option value="HIGH">Alta</option>
                    <option value="GEGENPRESS">Gegenpress</option>
                  </select>
                </div>

                <div className="space-y-1 col-span-2">
                  <Label className="text-xs">Linha Defensiva</Label>
                  <select
                    value={tactics.defensive_line}
                    onChange={(e) => setTactics({ ...tactics, defensive_line: e.target.value as any })}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="DEEP">Baixa (Bloco Recuado)</option>
                    <option value="NORMAL">Normal (Equilibrada)</option>
                    <option value="HIGH">Alta (Pressão na Saída)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-border grid grid-cols-2 gap-2">
                {[
                  { key: 'captain_player_id', label: 'Capitão' },
                  { key: 'penalty_taker_id', label: 'Pênaltis' },
                  { key: 'free_kick_taker_id', label: 'Faltas' },
                  { key: 'corner_taker_id', label: 'Escanteios' },
                ].map((field) => (
                  <div key={field.key} className="space-y-1">
                    <Label className="text-[11px]">{field.label}</Label>
                    <select
                      value={(tactics as any)[field.key] || ''}
                      onChange={(e) =>
                        setTactics({ ...tactics, [field.key]: e.target.value || null })
                      }
                      className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-[11px]"
                    >
                      <option value="">Automático</option>
                      {players.map((p) => (
                        <option key={p.player_id} value={p.player_id}>
                          {p.players.last_name || p.players.first_name} ({getLocalizedPosition(p.players.position, locale)})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
