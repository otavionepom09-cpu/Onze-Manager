'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeftRight,
  CheckCircle2,
  FastForward,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { stadiumAudio } from '@/lib/sound/stadiumAudio'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { LivePitch2D } from '@/components/domain/LivePitch2D'
import { getDerbyName } from '@/lib/constants/rivalries'
import { formatDateBR } from '@/lib/formatters'
import {
  applyLiveSubstitution,
  buildFinalMatchResult,
  createLiveMatchState,
  stepLiveMatchMinute,
  type LiveMatchState,
  type Player,
  type TeamTactics,
} from '@/engine/match/simulator'
import { finalizeLiveMatch } from '../../actions'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition, getPositionOrder, getPositionSector } from '@/lib/i18n/positions'
import { assignSquadJerseyNumbers } from '@/lib/constants/realJerseyNumbers'

interface ClubSetup {
  id: string
  name: string
  shortName?: string | null
  primaryColor?: string | null
  secondaryColor?: string | null
  starters: Player[]
  bench: Player[]
  tactics: TeamTactics
}

const WEATHER_LABELS: Record<string, string> = {
  CLEAR: '☀️ Céu limpo',
  RAIN: '🌧️ Chuva',
  HOT: '🔥 Calor intenso',
  COLD: '❄️ Frio',
}

// Coordenadas do Mini Campo Tático ao Vivo (suporta todas as 13 formações reais)
const LIVE_FORMATION_SLOTS: Record<string, { label: string; x: number; y: number }[]> = {
  '4-3-3': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 }, { label: 'CB', x: 38, y: 75 }, { label: 'CB', x: 62, y: 75 }, { label: 'RB', x: 85, y: 72 },
    { label: 'CM', x: 26, y: 48 }, { label: 'DM', x: 50, y: 55 }, { label: 'CM', x: 74, y: 48 },
    { label: 'LW', x: 18, y: 22 }, { label: 'ST', x: 50, y: 15 }, { label: 'RW', x: 82, y: 22 },
  ],
  '4-2-3-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 }, { label: 'CB', x: 38, y: 75 }, { label: 'CB', x: 62, y: 75 }, { label: 'RB', x: 85, y: 72 },
    { label: 'DM', x: 36, y: 56 }, { label: 'DM', x: 64, y: 56 },
    { label: 'LW', x: 18, y: 34 }, { label: 'AM', x: 50, y: 36 }, { label: 'RW', x: 82, y: 34 },
    { label: 'ST', x: 50, y: 15 },
  ],
  '4-4-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 }, { label: 'CB', x: 38, y: 75 }, { label: 'CB', x: 62, y: 75 }, { label: 'RB', x: 85, y: 72 },
    { label: 'LM', x: 15, y: 46 }, { label: 'CM', x: 38, y: 50 }, { label: 'CM', x: 62, y: 50 }, { label: 'RM', x: 85, y: 46 },
    { label: 'ST', x: 36, y: 18 }, { label: 'ST', x: 64, y: 18 },
  ],
  '4-3-1-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 }, { label: 'CB', x: 38, y: 75 }, { label: 'CB', x: 62, y: 75 }, { label: 'RB', x: 85, y: 72 },
    { label: 'CM', x: 25, y: 50 }, { label: 'DM', x: 50, y: 58 }, { label: 'CM', x: 75, y: 50 },
    { label: 'AM', x: 50, y: 35 },
    { label: 'ST', x: 36, y: 17 }, { label: 'ST', x: 64, y: 17 },
  ],
  '4-1-4-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 }, { label: 'CB', x: 38, y: 75 }, { label: 'CB', x: 62, y: 75 }, { label: 'RB', x: 85, y: 72 },
    { label: 'DM', x: 50, y: 58 },
    { label: 'LM', x: 14, y: 40 }, { label: 'CM', x: 37, y: 43 }, { label: 'CM', x: 63, y: 43 }, { label: 'RM', x: 86, y: 40 },
    { label: 'ST', x: 50, y: 16 },
  ],
  '4-3-2-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 }, { label: 'CB', x: 38, y: 75 }, { label: 'CB', x: 62, y: 75 }, { label: 'RB', x: 85, y: 72 },
    { label: 'CM', x: 26, y: 53 }, { label: 'DM', x: 50, y: 56 }, { label: 'CM', x: 74, y: 53 },
    { label: 'AM', x: 34, y: 33 }, { label: 'AM', x: 66, y: 33 },
    { label: 'ST', x: 50, y: 15 },
  ],
  '4-5-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 73 }, { label: 'CB', x: 38, y: 76 }, { label: 'CB', x: 62, y: 76 }, { label: 'RB', x: 85, y: 73 },
    { label: 'LM', x: 13, y: 46 }, { label: 'CM', x: 33, y: 50 }, { label: 'DM', x: 50, y: 55 }, { label: 'CM', x: 67, y: 50 }, { label: 'RM', x: 87, y: 46 },
    { label: 'ST', x: 50, y: 17 },
  ],
  '4-2-4': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 73 }, { label: 'CB', x: 38, y: 76 }, { label: 'CB', x: 62, y: 76 }, { label: 'RB', x: 85, y: 73 },
    { label: 'CM', x: 37, y: 52 }, { label: 'CM', x: 63, y: 52 },
    { label: 'LW', x: 14, y: 24 }, { label: 'ST', x: 38, y: 17 }, { label: 'ST', x: 62, y: 17 }, { label: 'RW', x: 86, y: 24 },
  ],
  '3-5-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'CB', x: 25, y: 74 }, { label: 'CB', x: 50, y: 76 }, { label: 'CB', x: 75, y: 74 },
    { label: 'LM', x: 12, y: 48 }, { label: 'DM', x: 35, y: 54 }, { label: 'AM', x: 50, y: 38 }, { label: 'DM', x: 65, y: 54 }, { label: 'RM', x: 88, y: 48 },
    { label: 'ST', x: 36, y: 18 }, { label: 'ST', x: 64, y: 18 },
  ],
  '3-4-3': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'CB', x: 24, y: 74 }, { label: 'CB', x: 50, y: 76 }, { label: 'CB', x: 76, y: 74 },
    { label: 'LM', x: 13, y: 48 }, { label: 'CM', x: 38, y: 52 }, { label: 'CM', x: 62, y: 52 }, { label: 'RM', x: 87, y: 48 },
    { label: 'LW', x: 18, y: 22 }, { label: 'ST', x: 50, y: 15 }, { label: 'RW', x: 82, y: 22 },
  ],
  '3-4-2-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'CB', x: 24, y: 74 }, { label: 'CB', x: 50, y: 76 }, { label: 'CB', x: 76, y: 74 },
    { label: 'LWB', x: 13, y: 52 }, { label: 'DM', x: 38, y: 55 }, { label: 'DM', x: 62, y: 55 }, { label: 'RWB', x: 87, y: 52 },
    { label: 'AM', x: 33, y: 33 }, { label: 'AM', x: 67, y: 33 },
    { label: 'ST', x: 50, y: 15 },
  ],
  '5-3-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LWB', x: 12, y: 66 }, { label: 'CB', x: 30, y: 75 }, { label: 'CB', x: 50, y: 76 }, { label: 'CB', x: 70, y: 75 }, { label: 'RWB', x: 88, y: 66 },
    { label: 'CM', x: 28, y: 48 }, { label: 'CM', x: 50, y: 52 }, { label: 'CM', x: 72, y: 48 },
    { label: 'ST', x: 36, y: 18 }, { label: 'ST', x: 64, y: 18 },
  ],
  '5-4-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LWB', x: 12, y: 67 }, { label: 'CB', x: 30, y: 76 }, { label: 'CB', x: 50, y: 77 }, { label: 'CB', x: 70, y: 76 }, { label: 'RWB', x: 88, y: 67 },
    { label: 'LM', x: 16, y: 46 }, { label: 'CM', x: 39, y: 50 }, { label: 'CM', x: 61, y: 50 }, { label: 'RM', x: 84, y: 46 },
    { label: 'ST', x: 50, y: 18 },
  ],
}

const LIVE_BENCH_GROUPS: { id: string; label: string; color: string; positions: string[] }[] = [
  { id: 'GK', label: '🧤 Goleiros', color: 'text-amber-400', positions: ['GK'] },
  { id: 'CB', label: '🛡️ Zagueiros', color: 'text-sky-400', positions: ['CB'] },
  { id: 'FB', label: '🪽 Laterais & Alas', color: 'text-cyan-400', positions: ['LB', 'RB', 'LWB', 'RWB'] },
  { id: 'DM', label: '🔒 Volantes', color: 'text-emerald-400', positions: ['DM'] },
  { id: 'MID', label: '⚙️ Meio-Campistas', color: 'text-green-400', positions: ['CM', 'LM', 'RM', 'AM'] },
  { id: 'ATT', label: '⚡ Pontas & Atacantes', color: 'text-rose-400', positions: ['LW', 'RW', 'CF', 'ST'] },
]

export function LiveMatchdayClient({
  saveId,
  matchId,
  matchDate,
  competitionName,
  userSide,
  homeClub,
  awayClub,
}: {
  saveId: string
  matchId: string
  matchDate: string
  competitionName: string
  userSide: 'home' | 'away'
  homeClub: ClubSetup
  awayClub: ClubSetup
}) {
  const router = useRouter()
  const { locale } = useLocale()
  const [isSaving, startSaving] = useTransition()
  const [saveError, setSaveError] = useState<string | null>(null)

  const derbyName = useMemo(() => getDerbyName(homeClub.name, awayClub.name), [homeClub.name, awayClub.name])

  const [state, setState] = useState<LiveMatchState>(() =>
    createLiveMatchState(
      {
        id: homeClub.id,
        name: homeClub.name,
        players: homeClub.starters,
        isHome: true,
        tactics: homeClub.tactics,
      },
      {
        id: awayClub.id,
        name: awayClub.name,
        players: awayClub.starters,
        isHome: false,
        tactics: awayClub.tactics,
      },
      homeClub.bench,
      awayClub.bench,
      { isDerby: Boolean(derbyName), derbyName }
    )
  )

  const [isRunning, setIsRunning] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [speedMs, setSpeedMs] = useState<number>(450) // 1x = 450ms, 2x = 220ms, 4x = 90ms
  const [halfTimePaused, setHalfTimePaused] = useState(false)
  const [halfTimeTalkUsed, setHalfTimeTalkUsed] = useState(false)
  const [halfTimeReaction, setHalfTimeReaction] = useState<string | null>(null)
  const [selectedOutId, setSelectedOutId] = useState<string>('')
  const [selectedInId, setSelectedInId] = useState<string>('')
  const [lineupView, setLineupView] = useState<'pitch' | 'list'>('pitch')
  const [sidePanelTab, setSidePanelTab] = useState<'stats' | 'lineup'>('stats')
  const [varAlert, setVarAlert] = useState<{ status: 'CHECKING' | 'CONFIRMED'; text: string } | null>(null)
  const [livePossessionSide, setLivePossessionSide] = useState<'home' | 'away'>('home')
  const technicalAreaRef = useRef<HTMLDivElement | null>(null)

  const addedTimeFirst = useMemo(() => 2 + ((matchId.charCodeAt(0) || 1) % 3), [matchId])
  const addedTimeSecond = useMemo(() => 4 + ((matchId.charCodeAt(1) || 2) % 4), [matchId])
  const attendanceInfo = useMemo(() => {
    const isDerby = Boolean(getDerbyName(homeClub.name, awayClub.name))
    const seed = (matchId.charCodeAt(0) || 3) + (matchId.charCodeAt(2) || 5)
    const baseCap = 36000 + (seed % 5) * 6500
    const fillPct = isDerby ? 0.96 : 0.78 + ((seed % 15) / 100)
    const spectators = Math.round(baseCap * Math.min(0.99, fillPct))
    const ticketEur = isDerby ? 42 : 28
    return {
      spectators,
      gateRevenueEur: spectators * ticketEur,
      isDerby,
    }
  }, [matchId, homeClub.name, awayClub.name])

  const isFinished = state.minute >= 90

  useEffect(() => {
    if (!isRunning || isFinished) return
    const timer = setInterval(() => {
      setState((prev) => {
        if (prev.minute >= 90) return prev
        const next = stepLiveMatchMinute(prev)

        const newEvents = next.events.slice(prev.events.length)
        for (const ev of newEvents) {
          if (ev.type === 'GOAL') {
            if (soundEnabled) stadiumAudio.playGoalHorn()
            setVarAlert({
              status: 'CHECKING',
              text: `Checando possível impedimento no gol aos ${next.minute}'...`,
            })
            setTimeout(() => {
              setVarAlert({
                status: 'CONFIRMED',
                text: `GOL CONFIRMADO PELO VAR (${next.minute}')!`,
              })
              setTimeout(() => setVarAlert(null), 2200)
            }, 1300)
          } else if (soundEnabled && (ev.type === 'YELLOW_CARD' || ev.type === 'RED_CARD')) {
            stadiumAudio.playCardBeep()
          }
        }
        if (soundEnabled) {
          if (next.minute === 45) stadiumAudio.playWhistle(false)
          if (next.minute >= 90) stadiumAudio.playWhistle(true)
        }

        if (next.minute === 45 && !halfTimeTalkUsed) {
          setIsRunning(false)
          setHalfTimePaused(true)
        }
        if (next.minute >= 90) {
          setIsRunning(false)
        }
        return next
      })
    }, speedMs)
    return () => clearInterval(timer)
  }, [isRunning, isFinished, speedMs, halfTimeTalkUsed, soundEnabled])

  const userTeam = userSide === 'home' ? state.homeTeam : state.awayTeam
  const userBench = userSide === 'home' ? state.homeBench : state.awayBench
  const userSubsUsed = userSide === 'home' ? state.homeSubsUsed : state.awaySubsUsed

  const userJerseyMap = useMemo(
    () => assignSquadJerseyNumbers([...userTeam.players, ...userBench]),
    [userTeam.players, userBench]
  )

  const sortedStarters = useMemo(
    () =>
      [...userTeam.players].sort(
        (a, b) => getPositionOrder(a.position) - getPositionOrder(b.position)
      ),
    [userTeam.players]
  )

  const groupedBench = useMemo(() => {
    const sorted = [...userBench].sort((a, b) => {
      const diff = getPositionOrder(a.position) - getPositionOrder(b.position)
      if (diff !== 0) return diff
      return b.overall - a.overall
    })
    const groups = LIVE_BENCH_GROUPS.map((g) => ({
      ...g,
      players: sorted.filter((p) => g.positions.includes(p.position)),
    })).filter((g) => g.players.length > 0)

    const known = new Set(LIVE_BENCH_GROUPS.flatMap((g) => g.positions))
    const others = sorted.filter((p) => !known.has(p.position))
    if (others.length > 0) {
      groups.push({ id: 'OTHER', label: 'Outros', color: 'text-muted-foreground', positions: [], players: others })
    }
    return groups
  }, [userBench])

  const livePitchCoords = useMemo(() => {
    const form = userTeam.tactics?.formation || '4-3-3'
    return LIVE_FORMATION_SLOTS[form] || LIVE_FORMATION_SLOTS['4-3-3']
  }, [userTeam.tactics?.formation])

  const tiredStartersCount = useMemo(
    () => userTeam.players.filter((p) => (p.fitness ?? 90) < 68).length,
    [userTeam.players]
  )

  const posBadgeClass = (pos: string) => {
    const sec = getPositionSector(pos)
    if (sec === 'GK') return 'bg-amber-500/20 text-amber-300 border-amber-500/40'
    if (sec === 'DEF') return 'bg-sky-500/20 text-sky-300 border-sky-500/40'
    if (sec === 'MID') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
    return 'bg-rose-500/20 text-rose-300 border-rose-500/40'
  }

  const finalResult = useMemo(() => (isFinished ? buildFinalMatchResult(state) : null), [isFinished, state])

  const handleInstantFinish = () => {
    setIsRunning(false)
    setHalfTimePaused(false)
    setState((prev) => {
      let cur = prev
      while (cur.minute < 90) {
        cur = stepLiveMatchMinute(cur)
      }
      return cur
    })
  }

  const handleTacticChange = (patch: Partial<TeamTactics>) => {
    setState((prev) => {
      if (userSide === 'home') {
        return {
          ...prev,
          homeTeam: {
            ...prev.homeTeam,
            tactics: { ...(prev.homeTeam.tactics || {}), ...patch },
          },
        }
      }
      return {
        ...prev,
        awayTeam: {
          ...prev.awayTeam,
          tactics: { ...(prev.awayTeam.tactics || {}), ...patch },
        },
      }
    })
  }

  const handleHalfTimeTalk = (boost: number, label: string, reaction: string) => {
    setHalfTimeTalkUsed(true)
    setHalfTimeReaction(reaction)
    // Mantém o jogo pausado no intervalo para o treinador ajustar táticas e substituições no campinho!
    setState((prev) => ({
      ...prev,
      homeMoraleBoost: userSide === 'home' ? prev.homeMoraleBoost + boost : prev.homeMoraleBoost,
      awayMoraleBoost: userSide === 'away' ? prev.awayMoraleBoost + boost : prev.awayMoraleBoost,
      events: [
        ...prev.events,
        {
          minute: 45,
          type: 'CHANCE',
          team_id: userTeam.id,
          player_id: 'manager',
          description: `Intervalo — Vestiário: "${label}"`,
        },
      ],
    }))
  }

  const handleResumeSecondHalf = () => {
    if (soundEnabled) stadiumAudio.playWhistle(false)
    setHalfTimePaused(false)
    setIsRunning(true)
  }

  const handleMakeSub = () => {
    if (!selectedOutId || !selectedInId) return
    setState((prev) => applyLiveSubstitution(prev, userSide, selectedOutId, selectedInId))
    setSelectedOutId('')
    setSelectedInId('')
  }

  const handleFinalize = () => {
    if (!finalResult) return
    setSaveError(null)
    startSaving(async () => {
      const res = await finalizeLiveMatch({
        saveId,
        matchId,
        homeScore: finalResult.homeScore,
        awayScore: finalResult.awayScore,
        events: finalResult.events,
        report: finalResult.report,
      })
      if (!res.success) {
        setSaveError(res.error)
        return
      }
      router.push(`/play/${saveId}`)
      router.refresh()
    })
  }

  const homePasses = Math.max(0, Math.round(state.minute * (state.homeStats.possession / 100) * 8.2))
  const awayPasses = Math.max(0, Math.round(state.minute * ((100 - state.homeStats.possession) / 100) * 8.2))
  const homePassAcc = Math.min(97, Math.max(72, 81 + Math.round((state.homeStats.possession - 50) * 0.25)))
  const awayPassAcc = Math.min(97, Math.max(72, 81 + Math.round((50 - state.homeStats.possession) * 0.25)))

  const statRows: { label: string; home: string | number; away: string | number; hNum: number; aNum: number }[] = [
    { label: 'Posse de bola', home: `${state.homeStats.possession}%`, away: `${state.awayStats.possession}%`, hNum: state.homeStats.possession, aNum: state.awayStats.possession },
    { label: 'Finalizações', home: state.homeStats.shots, away: state.awayStats.shots, hNum: state.homeStats.shots, aNum: state.awayStats.shots },
    { label: 'No gol', home: state.homeStats.shotsOnTarget, away: state.awayStats.shotsOnTarget, hNum: state.homeStats.shotsOnTarget, aNum: state.awayStats.shotsOnTarget },
    { label: 'Gols esperados (xG)', home: (state.homeStats.xg ?? 0).toFixed(2), away: (state.awayStats.xg ?? 0).toFixed(2), hNum: state.homeStats.xg ?? 0, aNum: state.awayStats.xg ?? 0 },
    { label: 'Passes', home: homePasses, away: awayPasses, hNum: homePasses, aNum: awayPasses },
    { label: 'Passes certos', home: `${homePassAcc}%`, away: `${awayPassAcc}%`, hNum: homePassAcc, aNum: awayPassAcc },
    { label: 'Escanteios', home: state.homeStats.corners, away: state.awayStats.corners, hNum: state.homeStats.corners, aNum: state.awayStats.corners },
    { label: 'Impedimentos', home: state.homeStats.offsides, away: state.awayStats.offsides, hNum: state.homeStats.offsides, aNum: state.awayStats.offsides },
    { label: 'Faltas', home: state.homeStats.fouls, away: state.awayStats.fouls, hNum: state.homeStats.fouls, aNum: state.awayStats.fouls },
    { label: 'Cartões (Am/Vm)', home: `${state.homeStats.yellowCards}/${state.homeStats.redCards}`, away: `${state.awayStats.yellowCards}/${state.awayStats.redCards}`, hNum: state.homeStats.yellowCards + state.homeStats.redCards * 2, aNum: state.awayStats.yellowCards + state.awayStats.redCards * 2 },
  ]

  const keyHighlights = state.events.filter(
    (e) => e.type === 'GOAL' || e.type === 'DISALLOWED_GOAL' || e.type === 'RED_CARD' || e.type === 'PENALTY'
  )
  const latestEvent = state.events.length > 0 ? state.events[state.events.length - 1] : null

  return (
    <div className="max-w-6xl mx-auto w-full space-y-5">
      {/* Broadcast Scoreboard */}
      <Card
        className={
          derbyName
            ? 'bg-gradient-to-br from-[#1f0b0b] via-card to-amber-950/35 border-amber-500/60 shadow-2xl shadow-amber-500/15'
            : 'bg-gradient-to-br from-card via-card to-primary/10 border-primary/25 shadow-2xl'
        }
      >
        <CardContent className="p-5 md:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-primary border-primary/40">
                {competitionName}
              </Badge>
              {(() => {
                const derby = getDerbyName(homeClub.name, awayClub.name)
                return derby ? (
                  <Badge className="bg-amber-500/20 text-amber-300 border border-amber-400/50 font-black">
                    🔥 CLÁSSICO: {derby}
                  </Badge>
                ) : null
              })()}
              <span>{formatDateBR(matchDate)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setSoundEnabled((s) => !s)}
                title={soundEnabled ? 'Silenciar estádio' : 'Ativar som do estádio'}
              >
                {soundEnabled ? <Volume2 className="h-4 w-4 text-primary" /> : <VolumeX className="h-4 w-4 text-muted-foreground" />}
              </Button>
              <span>{WEATHER_LABELS[state.weather] || state.weather}</span>
              <span className="hidden sm:inline text-[11px] text-muted-foreground">
                🏟️ {attendanceInfo.spectators.toLocaleString('pt-BR')} pagantes
              </span>
              <Badge variant={isRunning ? 'default' : 'secondary'} className="font-mono font-bold">
                {isFinished
                  ? `FIM (90+${addedTimeSecond}')`
                  : halfTimePaused
                  ? `INT (45+${addedTimeFirst}')`
                  : state.minute >= 88
                  ? `${state.minute}' (+${addedTimeSecond})`
                  : `${state.minute}'`}
              </Badge>
            </div>
          </div>

          {varAlert && (
            <div
              className={`p-3 rounded-xl border text-xs font-black tracking-wide flex items-center justify-between gap-3 ${
                varAlert.status === 'CHECKING'
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 animate-pulse'
                  : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
              }`}
            >
              <span>📺 {varAlert.status === 'CHECKING' ? 'REVISÃO DO VAR EM ANDAMENTO' : 'DECISÃO OFICIAL DO VAR'}</span>
              <span>{varAlert.text}</span>
            </div>
          )}

          <div className="grid grid-cols-3 items-center gap-2 py-2">
            <div className="flex items-center justify-end gap-3 text-right">
              <div>
                <div className={`font-extrabold text-base md:text-2xl leading-tight ${userSide === 'home' ? 'text-primary' : ''}`}>
                  {homeClub.name}
                </div>
                <div className="text-[11px] font-semibold text-emerald-400">
                  {isRunning
                    ? livePossessionSide === 'home'
                      ? 'Posse de bola'
                      : state.homeTeam.tactics?.pressing === 'GEGENPRESS' || state.homeTeam.tactics?.pressing === 'HIGH'
                      ? 'Pressão alta'
                      : 'Marcação compacta'
                    : 'Mandante'}
                </div>
              </div>
              <ClubCrest
                name={homeClub.name}
                shortName={homeClub.shortName}
                primaryColor={homeClub.primaryColor}
                secondaryColor={homeClub.secondaryColor}
                size={48}
              />
            </div>

            <div className="flex flex-col items-center justify-center gap-1">
              <div className="flex items-center justify-center gap-3">
                <span className="text-4xl md:text-5xl font-black px-4 py-1.5 rounded-xl bg-background/80 border border-white/10 min-w-[60px] text-center">
                  {state.homeScore}
                </span>
                <span className="text-muted-foreground font-bold">×</span>
                <span className="text-4xl md:text-5xl font-black px-4 py-1.5 rounded-xl bg-background/80 border border-white/10 min-w-[60px] text-center">
                  {state.awayScore}
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground font-semibold">
                {isFinished
                  ? 'Fim de jogo'
                  : state.minute === 0
                  ? 'Pré-jogo'
                  : state.minute <= 45
                  ? `1º tempo, ${state.minute} min`
                  : `2º tempo, ${state.minute} min`}
              </div>
            </div>

            <div className="flex items-center justify-start gap-3 text-left">
              <ClubCrest
                name={awayClub.name}
                shortName={awayClub.shortName}
                primaryColor={awayClub.primaryColor}
                secondaryColor={awayClub.secondaryColor}
                size={48}
              />
              <div>
                <div className={`font-extrabold text-base md:text-2xl leading-tight ${userSide === 'away' ? 'text-primary' : ''}`}>
                  {awayClub.name}
                </div>
                <div className="text-[11px] font-semibold text-sky-400">
                  {isRunning
                    ? livePossessionSide === 'away'
                      ? 'Posse de bola'
                      : state.awayTeam.tactics?.pressing === 'GEGENPRESS' || state.awayTeam.tactics?.pressing === 'HIGH'
                      ? 'Pressão alta'
                      : 'Marcação compacta'
                    : 'Visitante'}
                </div>
              </div>
            </div>
          </div>

          {/* Barra de tempo no topo do broadcast */}
          <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${(state.minute / 90) * 100}%` }}
            />
          </div>

          {/* Layout Broadcast Lado a Lado: Campinho 2D (Esquerda) + Estatísticas em Tempo Real (Direita) */}
          <div className="grid gap-5 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 space-y-2.5">
              <LivePitch2D
                homeName={homeClub.name}
                awayName={awayClub.name}
                homeColor={homeClub.primaryColor}
                awayColor={awayClub.primaryColor}
                homePlayers={state.homeTeam.players}
                awayPlayers={state.awayTeam.players}
                minute={state.minute}
                isRunning={isRunning}
                speedMs={speedMs}
                homeMentality={state.homeTeam.tactics?.mentality || 'BALANCED'}
                awayMentality={state.awayTeam.tactics?.mentality || 'BALANCED'}
                lastEvent={latestEvent}
                homeTeamId={homeClub.id}
                homePossession={state.homeStats.possession}
                onPossessionSideChange={setLivePossessionSide}
              />

              {/* Ticker ao vivo logo abaixo do campinho */}
              <div className="px-3.5 py-2 rounded-lg bg-black/45 border border-white/10 text-xs flex items-center justify-between gap-2">
                <span className="text-foreground/90 font-medium truncate">
                  {latestEvent
                    ? `${latestEvent.minute} min. ${latestEvent.description}`
                    : 'Tudo pronto no gramado — aguarde o apito inicial.'}
                </span>
                {latestEvent?.type === 'OFFSIDE' && (
                  <Badge className="bg-amber-500/20 text-amber-300 border-amber-400/50 text-[10px] shrink-0">
                    IMPEDIMENTO
                  </Badge>
                )}
                {latestEvent?.type === 'DISALLOWED_GOAL' && (
                  <Badge className="bg-red-500/20 text-red-300 border-red-400/50 text-[10px] shrink-0">
                    VAR ANULOU
                  </Badge>
                )}
              </div>

              {/* Lances capitais (Gols, VAR, Expulsões) */}
              {keyHighlights.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-lg bg-background/40 border border-border/70 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Lances
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {keyHighlights.map((ev, i) => (
                      <span
                        key={`${ev.minute}-${i}`}
                        className="text-xs px-2.5 py-1 rounded-md bg-black/40 border border-white/10 font-medium"
                      >
                        <strong className="text-amber-400 mr-1.5">{ev.minute}&apos;</strong>
                        {ev.type === 'GOAL' ? '⚽ ' : ev.type === 'DISALLOWED_GOAL' ? '📺 ' : ev.type === 'RED_CARD' ? '🟥 ' : '🎯 '}
                        {ev.description}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Estatísticas Ao Vivo estilo Broadcast com barras horizontais */}
            <div className="lg:col-span-5 p-4 rounded-xl bg-black/35 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-1 bg-background/60 p-0.5 rounded-lg border border-white/10">
                  <button
                    type="button"
                    onClick={() => setSidePanelTab('stats')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-colors ${
                      sidePanelTab === 'stats'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-white'
                    }`}
                  >
                    Estatísticas
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidePanelTab('lineup')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-colors ${
                      sidePanelTab === 'lineup'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-white'
                    }`}
                  >
                    Campinho ({userTeam.tactics?.formation || '4-3-3'})
                  </button>
                </div>
                {sidePanelTab === 'stats' ? (
                  <div className="flex items-center gap-3 text-[11px] font-bold">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white"
                        style={{ backgroundColor: homeClub.primaryColor || '#f8fafc' }}
                      />
                      {homeClub.shortName || homeClub.name.slice(0, 3).toUpperCase()}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {awayClub.shortName || awayClub.name.slice(0, 3).toUpperCase()}
                      <span
                        className="w-2.5 h-2.5 rounded-full border-2"
                        style={{
                          backgroundColor: '#0f172a',
                          borderColor: awayClub.primaryColor || '#ffffff',
                        }}
                      />
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => technicalAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="text-[10px] font-bold text-primary hover:underline"
                  >
                    Banco ({userBench.length}) ↓
                  </button>
                )}
              </div>

              {sidePanelTab === 'stats' ? (
                <div className="space-y-2.5">
                  {statRows.map((row) => {
                    const total = row.hNum + row.aNum
                    const hPct = total > 0 ? Math.round((row.hNum / total) * 100) : 50
                    return (
                      <div key={row.label} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold tabular-nums w-12">{row.home}</span>
                          <span className="text-[11px] text-muted-foreground text-center flex-1">{row.label}</span>
                          <span className="font-extrabold tabular-nums w-12 text-right">{row.away}</span>
                        </div>
                        <div className="h-1 rounded-full bg-white/10 overflow-hidden flex">
                          <div
                            className="h-full transition-all duration-500"
                            style={{ width: `${hPct}%`, backgroundColor: homeClub.primaryColor || '#10b981' }}
                          />
                          <div
                            className="h-full transition-all duration-500"
                            style={{ width: `${100 - hPct}%`, backgroundColor: awayClub.primaryColor || '#94a3b8' }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative w-full aspect-[4/3.6] max-h-[295px] rounded-xl overflow-hidden border border-emerald-500/35 bg-gradient-to-b from-emerald-950/95 via-emerald-900/80 to-emerald-950/95 shadow-inner select-none">
                    <div className="absolute inset-2 border border-white/20 rounded-sm pointer-events-none" />
                    <div className="absolute left-2 right-2 top-1/2 border-t border-white/20 pointer-events-none" />
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full border border-white/20 pointer-events-none" />
                    {livePitchCoords.map((slot, idx) => {
                      const p = sortedStarters[idx]
                      if (!p) return null
                      const fit = Math.round(p.fitness ?? 90)
                      const isSelected = selectedOutId === p.id
                      const fitBarColor =
                        fit >= 75 ? 'bg-emerald-400' : fit >= 58 ? 'bg-amber-400' : 'bg-red-500'
                      const shortName = (p.last_name || p.first_name).split(' ')[0].slice(0, 9)
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={isFinished || userSubsUsed >= 5}
                          onClick={() => {
                            setSelectedOutId(isSelected ? '' : p.id)
                            if (!isSelected) {
                              technicalAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                            }
                          }}
                          style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                          title={`${p.first_name} ${p.last_name} • OVR ${p.overall} • Fôlego ${fit}%`}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 transition-transform ${
                            isSelected ? 'scale-115 z-20' : 'z-10 hover:scale-110'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-[10px] font-black shadow border-2 ${
                              isSelected
                                ? 'bg-red-600 text-white border-white ring-2 ring-red-400'
                                : idx === 0
                                ? 'bg-amber-500 text-slate-950 border-white/80'
                                : fit < 60
                                ? 'bg-slate-900 text-amber-300 border-red-400 animate-pulse'
                                : 'bg-emerald-600 text-white border-white/80'
                            }`}
                          >
                            {userJerseyMap[p.id] ?? idx + 1}
                          </div>
                          <div className="px-1 py-0.5 rounded bg-black/85 text-[8px] font-bold text-white leading-none whitespace-nowrap max-w-[66px] truncate">
                            {shortName}
                          </div>
                          <div className="w-8 h-1 rounded-full bg-black/70 overflow-hidden">
                            <div className={`h-full ${fitBarColor}`} style={{ width: `${fit}%` }} />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[10px] text-muted-foreground text-center">
                    Clique em um jogador no campinho para marcar saída e escolha o reserva no banco abaixo ({userSubsUsed}/5 trocas).
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              {!isFinished && (
                <Button
                  type="button"
                  onClick={() => {
                    if (state.minute === 0 && soundEnabled) stadiumAudio.playWhistle(false)
                    setHalfTimePaused(false)
                    setIsRunning((r) => !r)
                  }}
                  className="gap-2 font-bold"
                >
                  {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {state.minute === 0 ? 'Dar Pontapé Inicial' : isRunning ? 'Pausar' : 'Continuar'}
                </Button>
              )}

              {!isFinished && (
                <div className="flex items-center gap-1 bg-background/60 p-1 rounded-lg border border-border">
                  {[
                    { label: '1x', ms: 450 },
                    { label: '2x', ms: 220 },
                    { label: '4x', ms: 80 },
                  ].map((s) => (
                    <Button
                      key={s.label}
                      type="button"
                      size="sm"
                      variant={speedMs === s.ms ? 'secondary' : 'ghost'}
                      onClick={() => setSpeedMs(s.ms)}
                      className="h-7 px-2.5 text-xs"
                    >
                      {s.label}
                    </Button>
                  ))}
                </div>
              )}

              {!isFinished && (
                <Button type="button" variant="outline" size="sm" onClick={handleInstantFinish} className="gap-1.5">
                  <FastForward className="h-3.5 w-3.5" />
                  Simular Restante
                </Button>
              )}
            </div>

            {isFinished && (
              <Button
                type="button"
                size="lg"
                onClick={handleFinalize}
                disabled={isSaving}
                className="gap-2 font-bold shadow-lg shadow-primary/25"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando rodada...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Salvar Resultado e Avançar
                  </>
                )}
              </Button>
            )}
          </div>

          {saveError && (
            <div className="p-3 rounded-lg bg-destructive/15 border border-destructive/30 text-destructive text-sm">
              {saveError}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Vestiário do Intervalo (45') — Pausa completa para conversar com o elenco e mexer no campinho antes do 2º tempo */}
      {halfTimePaused && !isFinished && (() => {
        const myGoals = userSide === 'home' ? state.homeScore : state.awayScore
        const oppGoals = userSide === 'home' ? state.awayScore : state.homeScore
        const diff = myGoals - oppGoals
        const myPoss = userSide === 'home' ? state.homeStats.possession : 100 - state.homeStats.possession
        const myShots = userSide === 'home' ? state.homeStats.shots : state.awayStats.shots
        const oppShots = userSide === 'home' ? state.awayStats.shots : state.homeStats.shots

        const moodHeader =
          diff < 0
            ? { badge: 'PERDENDO NO INTERVALO', cls: 'bg-red-500/20 text-red-300 border-red-500/40', hint: 'O vestiário está tenso. Cobre reação ou incentive o grupo e faça ajustes táticos abaixo!' }
            : diff > 0
            ? { badge: 'VENCENDO NO INTERVALO', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', hint: 'Bom 1º tempo! Mantenha o elenco concentrado para não deixar o rival crescer.' }
            : { badge: 'EMPATE NO INTERVALO', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40', hint: 'Jogo aberto! Uma boa conversa e uma substituição certeira podem decidir a partida.' }

        const talkOptions =
          diff < 0
            ? [
                {
                  title: '🔥 Cobrar raça e virada',
                  sub: 'Tom firme • +3.2 moral',
                  boost: 3.2,
                  quote: 'Isso não é suficiente! Quero intensidade máxima e virada no 2º tempo!',
                  reaction: 'Os líderes bateram na mesa e o elenco fechou o punho prometendo voltar mordendo em campo!',
                },
                {
                  title: '📣 Incentivar o grupo',
                  sub: 'Confiança • +2.5 moral',
                  boost: 2.5,
                  quote: 'Cabeça erguida! Estamos vivos no jogo e temos futebol para virar!',
                  reaction: 'Os jogadores levantaram a cabeça com confiança renovada para os 45 minutos finais.',
                },
                {
                  title: '🧠 Acalmar e organizar',
                  sub: 'Equilíbrio • +1.8 moral',
                  boost: 1.8,
                  quote: 'Sem desespero! Respirem, toquem a bola e aproveitem os espaços.',
                  reaction: 'O meio-campo absorveu as instruções com serenidade e foco tático.',
                },
              ]
            : diff > 0
            ? [
                {
                  title: '👊 Não relaxem! Foco total',
                  sub: 'Concentração • +2.6 moral',
                  boost: 2.6,
                  quote: 'Ainda não ganhamos nada! Quero a mesma concentração até o apito final!',
                  reaction: 'A defesa e o goleiro responderam imediatamente: ninguém vai abaixar a guarda.',
                },
                {
                  title: '👏 Elogiar o grande 1º tempo',
                  sub: 'Moral alta • +2.2 moral',
                  boost: 2.2,
                  quote: 'Excelente 1º tempo, rapaziada! Continuem impondo o nosso ritmo!',
                  reaction: 'Clima excelente no vestiário — o time volta leve e confiante para o 2º tempo.',
                },
                {
                  title: '🛡️ Administrar com inteligência',
                  sub: 'Controle • +1.6 moral',
                  boost: 1.6,
                  quote: 'Protejam a vantagem, fechem os espaços e matem no contra-ataque.',
                  reaction: 'Os volantes e laterais alinharam a compactação defensiva para segurar o resultado.',
                },
              ]
            : [
                {
                  title: '🔥 Exigir mais agressividade',
                  sub: 'Ataque • +2.8 moral',
                  boost: 2.8,
                  quote: 'O jogo está na nossa mão! Quero mais intensidade e finalizações no 2º tempo!',
                  reaction: 'Os atacantes e meias voltaram pilhados para pressionar desde o 1º minuto.',
                },
                {
                  title: '📣 Acreditar na vitória',
                  sub: 'Incentivo • +2.2 moral',
                  boost: 2.2,
                  quote: 'Vocês estão competindo bem — mantenham a fé que o gol vai sair!',
                  reaction: 'O grupo aplaudiu no vestiário e mostrou confiança para buscar os 3 pontos.',
                },
                {
                  title: '🧠 Calma e posse de bola',
                  sub: 'Organização • +1.7 moral',
                  boost: 1.7,
                  quote: 'Paciência na construção e atenção total na bola parada.',
                  reaction: 'O elenco respondeu com disciplina tática e foco nas jogadas trabalhadas.',
                },
              ]

        return (
          <Card className="border-amber-400/60 bg-gradient-to-br from-amber-950/35 via-card to-card shadow-2xl shadow-amber-500/10">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-amber-400" />
                    Vestiário — Intervalo (45&apos;)
                  </CardTitle>
                  <CardDescription className="mt-0.5">{moodHeader.hint}</CardDescription>
                </div>
                <Badge variant="outline" className={`font-black text-[11px] ${moodHeader.cls}`}>
                  {moodHeader.badge}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Resumo rápido do 1º tempo */}
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-black/30 border border-white/10 text-center text-xs">
                <div>
                  <div className="text-[10px] text-muted-foreground">Sua Posse</div>
                  <div className="font-black text-sm text-primary">{myPoss}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">Finalizações</div>
                  <div className="font-black text-sm">{myShots} × {oppShots}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">Desgastados</div>
                  <div className={`font-black text-sm ${tiredStartersCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {tiredStartersCount} titular(es)
                  </div>
                </div>
              </div>

              {/* Conversa com o elenco */}
              {!halfTimeTalkUsed ? (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    1. Converse com o elenco no vestiário:
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {talkOptions.map((opt) => (
                      <button
                        key={opt.title}
                        type="button"
                        onClick={() => handleHalfTimeTalk(opt.boost, opt.quote, opt.reaction)}
                        className="p-3 rounded-xl border border-amber-400/30 bg-background/60 hover:bg-amber-500/15 hover:border-amber-400 text-left transition-all space-y-1"
                      >
                        <div className="text-xs font-black text-foreground">{opt.title}</div>
                        <div className="text-[10px] font-semibold text-amber-300">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs space-y-1">
                  <div className="font-black text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    Reação do Vestiário
                  </div>
                  <p className="text-foreground/90">{halfTimeReaction}</p>
                </div>
              )}

              {/* Ações do Intervalo: ir para o campinho mexer ou voltar pro 2º tempo */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => technicalAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="gap-1.5 text-xs font-bold border-amber-400/40 hover:bg-amber-500/10"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 text-amber-400" />
                  2. Ajustar Campinho &amp; Substituir ({userSubsUsed}/5)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleResumeSecondHalf}
                  className="gap-2 font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20"
                >
                  <Play className="h-4 w-4" />
                  Voltar para o 2º Tempo
                </Button>
              </div>
            </CardContent>
          </Card>
        )
      })()}

      {/* Post-Match MVP Banner */}
      {finalResult && (
        <Card className="border-primary/40 bg-primary/10">
          <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-wider text-primary font-bold flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" /> Resumo Pós-Jogo
              </div>
              <p className="text-sm font-medium">{finalResult.report.tacticalSummary}</p>
            </div>
            {finalResult.report.mvp && (
              <Badge className="px-3 py-1.5 text-xs shrink-0">
                MVP: {finalResult.report.mvp.name} ({finalResult.report.mvp.rating})
              </Badge>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Grid: Commentary + Live Tactics & Interactive Bench */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Lance a Lance */}
        <Card className="lg:col-span-5 bg-card/50 border-border flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Lance a Lance</CardTitle>
            <CardDescription>Principais acontecimentos da partida</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[540px] overflow-y-auto flex-1">
            {state.events.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">
                Clique em &quot;Dar Pontapé Inicial&quot; para começar a partida.
              </p>
            ) : (
              [...state.events].reverse().map((ev, idx) => (
                <div
                  key={`${ev.minute}-${idx}`}
                  className={`p-2.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                    ev.type === 'GOAL'
                      ? 'border-primary/50 bg-primary/15 font-semibold'
                      : ev.type === 'DISALLOWED_GOAL'
                      ? 'border-red-500/40 bg-red-500/10 font-semibold'
                      : ev.type === 'OFFSIDE'
                      ? 'border-amber-400/40 bg-amber-500/10'
                      : ev.type === 'RED_CARD'
                      ? 'border-red-500/40 bg-red-500/10'
                      : 'border-border bg-background/40'
                  }`}
                >
                  <Badge variant="outline" className="font-mono shrink-0">
                    {ev.minute}&apos;
                  </Badge>
                  <span>{ev.description}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Área Técnica & Banco de Reservas Interativo por Posição */}
        <Card
          ref={technicalAreaRef}
          className={`lg:col-span-7 bg-card/60 shadow-lg transition-all ${
            halfTimePaused ? 'border-amber-400/60 ring-1 ring-amber-400/40' : 'border-primary/20'
          }`}
        >
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4 text-primary" />
                  Área Técnica &amp; Banco de Reservas
                  {halfTimePaused && (
                    <Badge className="bg-amber-400 text-slate-950 font-black text-[10px] px-1.5 py-0">
                      INTERVALO
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  Clique em um titular (sai) e em um reserva (entra) para mexer no time ao vivo
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className={`font-bold text-xs ${
                  userSubsUsed >= 5
                    ? 'border-red-500/40 text-red-400'
                    : 'border-emerald-500/40 text-emerald-300'
                }`}
              >
                {userSubsUsed}/5 substituições
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Atalhos Rápidos de Beira de Campo (1 clique!) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {[
                {
                  label: '🔥 Tudo ou Nada',
                  active: userTeam.tactics?.mentality === 'VERY_ATTACKING',
                  patch: { mentality: 'VERY_ATTACKING' as const, pressing: 'GEGENPRESS' as const, defensive_line: 'HIGH' as const },
                },
                {
                  label: '⚔️ Ir p/ Cima',
                  active: userTeam.tactics?.mentality === 'ATTACKING',
                  patch: { mentality: 'ATTACKING' as const, pressing: 'HIGH' as const, defensive_line: 'HIGH' as const },
                },
                {
                  label: '⚖️ Equilibrado',
                  active: (userTeam.tactics?.mentality || 'BALANCED') === 'BALANCED',
                  patch: { mentality: 'BALANCED' as const, pressing: 'MEDIUM' as const, defensive_line: 'NORMAL' as const },
                },
                {
                  label: '🛡️ Fechar Casinha',
                  active: userTeam.tactics?.mentality === 'VERY_DEFENSIVE' || userTeam.tactics?.mentality === 'DEFENSIVE',
                  patch: { mentality: 'VERY_DEFENSIVE' as const, play_style: 'COUNTER' as const, pressing: 'LOW' as const, defensive_line: 'DEEP' as const },
                },
              ].map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  size="sm"
                  disabled={isFinished}
                  variant={preset.active ? 'default' : 'outline'}
                  onClick={() => handleTacticChange(preset.patch)}
                  className="h-8 text-[11px] font-bold px-2"
                >
                  {preset.label}
                </Button>
              ))}
            </div>

            {/* Controles rápidos de Tática */}
            <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-black/25 border border-white/10">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground">Mentalidade</label>
                <select
                  disabled={isFinished}
                  value={userTeam.tactics?.mentality || 'BALANCED'}
                  onChange={(e) => handleTacticChange({ mentality: e.target.value as any })}
                  className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs font-medium"
                >
                  <option value="VERY_DEFENSIVE">Muito Defensiva</option>
                  <option value="DEFENSIVE">Defensiva</option>
                  <option value="BALANCED">Equilibrada</option>
                  <option value="ATTACKING">Ofensiva</option>
                  <option value="VERY_ATTACKING">Muito Ofensiva</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground">Pressão</label>
                <select
                  disabled={isFinished}
                  value={userTeam.tactics?.pressing || 'MEDIUM'}
                  onChange={(e) => handleTacticChange({ pressing: e.target.value as any })}
                  className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs font-medium"
                >
                  <option value="LOW">Baixa</option>
                  <option value="MEDIUM">Média</option>
                  <option value="HIGH">Alta</option>
                  <option value="GEGENPRESS">Gegenpress</option>
                </select>
              </div>
            </div>

            {/* Alerta do Auxiliar quando há jogadores cansados */}
            {!isFinished && tiredStartersCount > 0 && userSubsUsed < 5 && (
              <div className="px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>
                  ⚠️ <strong>Auxiliar Técnico:</strong> {tiredStartersCount}{' '}
                  {tiredStartersCount === 1 ? 'titular está' : 'titulares estão'} desgastados — vale a pena renovar o fôlego!
                </span>
              </div>
            )}

            {/* Grade Interativa: Campo Tático / Em Campo (Esquerda) x Banco por Posição (Direita) */}
            <div className="grid gap-4 md:grid-cols-2">
              {/* Em Campo (11 Titulares — Campo Tático visual igual Táticas ou Lista) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
                    Em Campo ({userTeam.tactics?.formation || '4-3-3'})
                  </span>
                  <div className="flex items-center gap-1 bg-background/60 p-0.5 rounded-md border border-border">
                    <button
                      type="button"
                      onClick={() => setLineupView('pitch')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                        lineupView === 'pitch' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Campo
                    </button>
                    <button
                      type="button"
                      onClick={() => setLineupView('list')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                        lineupView === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Lista
                    </button>
                  </div>
                </div>

                {lineupView === 'pitch' ? (
                  <div className="relative w-full aspect-[4/5] max-h-[365px] rounded-xl overflow-hidden border border-emerald-500/35 bg-gradient-to-b from-emerald-950/95 via-emerald-900/80 to-emerald-950/95 shadow-inner select-none">
                    {/* Linhas do Mini Campo Tático */}
                    <div className="absolute inset-2.5 border border-white/20 rounded-sm pointer-events-none" />
                    <div className="absolute left-2.5 right-2.5 top-1/2 border-t border-white/20 pointer-events-none" />
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border border-white/20 pointer-events-none" />
                    <div className="absolute left-1/2 bottom-2.5 -translate-x-1/2 w-28 h-10 border border-b-0 border-white/20 pointer-events-none" />
                    <div className="absolute left-1/2 top-2.5 -translate-x-1/2 w-28 h-10 border border-t-0 border-white/20 pointer-events-none" />

                    {livePitchCoords.map((slot, idx) => {
                      const p = sortedStarters[idx]
                      if (!p) return null
                      const fit = Math.round(p.fitness ?? 90)
                      const isSelected = selectedOutId === p.id
                      const fitBarColor =
                        fit >= 75 ? 'bg-emerald-400' : fit >= 58 ? 'bg-amber-400' : 'bg-red-500'
                      const shortName = (p.last_name || p.first_name).split(' ')[0].slice(0, 10)
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={isFinished || userSubsUsed >= 5}
                          onClick={() => setSelectedOutId(isSelected ? '' : p.id)}
                          style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                          title={`${p.first_name} ${p.last_name} (${getLocalizedPosition(p.position, locale)}) • OVR ${p.overall} • Fôlego ${fit}%`}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 transition-transform ${
                            isSelected ? 'scale-115 z-20' : 'z-10 hover:scale-110'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-[11px] font-black shadow-md border-2 transition-all ${
                              isSelected
                                ? 'bg-red-600 text-white border-white ring-2 ring-red-400'
                                : idx === 0
                                ? 'bg-amber-500 text-slate-950 border-white/80'
                                : fit < 60
                                ? 'bg-slate-900 text-amber-300 border-red-400 animate-pulse'
                                : 'bg-emerald-600 text-white border-white/80'
                            }`}
                          >
                            {userJerseyMap[p.id] ?? idx + 1}
                          </div>
                          <div className="px-1.5 py-0.5 rounded bg-black/85 border border-white/15 text-[9px] font-bold text-white leading-none whitespace-nowrap max-w-[74px] truncate">
                            <span className="text-primary mr-0.5">{getLocalizedPosition(p.position, locale)}</span>
                            {shortName}
                          </div>
                          <div className="w-10 h-1 rounded-full bg-black/70 overflow-hidden border border-white/15">
                            <div className={`h-full ${fitBarColor}`} style={{ width: `${fit}%` }} />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-[365px] overflow-y-auto pr-1">
                    {sortedStarters.map((p) => {
                      const fit = Math.round(p.fitness ?? 90)
                      const isSelected = selectedOutId === p.id
                      const fitBarColor =
                        fit >= 75 ? 'bg-emerald-500' : fit >= 58 ? 'bg-amber-400' : 'bg-red-500'
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={isFinished || userSubsUsed >= 5}
                          onClick={() => setSelectedOutId(isSelected ? '' : p.id)}
                          className={`w-full p-2 rounded-lg border text-left transition-all flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'border-red-500 bg-red-500/15 ring-1 ring-red-500/60'
                              : fit < 62
                              ? 'border-amber-500/35 bg-amber-500/5 hover:border-amber-400'
                              : 'border-white/10 bg-background/40 hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded bg-white/10 text-[10px] font-mono font-black flex items-center justify-center shrink-0">
                              {userJerseyMap[p.id] ?? '—'}
                            </span>
                            <Badge
                              variant="outline"
                              className={`${posBadgeClass(p.position)} text-[10px] px-1.5 py-0 font-black shrink-0`}
                            >
                              {getLocalizedPosition(p.position, locale)}
                            </Badge>
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">
                                {p.first_name} {p.last_name}
                              </div>
                              <div className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                                <span>OVR {p.overall}</span>
                                {isSelected && <span className="text-red-400 font-black">• SAI</span>}
                                {fit < 60 && !isSelected && (
                                  <span className="text-red-400 font-bold animate-pulse">• Cansado</span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="w-12 shrink-0 text-right space-y-1">
                            <div className="text-[10px] font-bold tabular-nums">{fit}%</div>
                            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div className={`h-full ${fitBarColor}`} style={{ width: `${fit}%` }} />
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Banco de Reservas Organizado por Posição */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  <span>Banco por Posição (quem entra)</span>
                  <span className="text-[10px] font-normal">{userBench.length} opções</span>
                </div>
                <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                  {groupedBench.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-6 text-center">
                      Nenhum atleta disponível no banco.
                    </p>
                  ) : (
                    groupedBench.map((group) => (
                      <div key={group.id} className="space-y-1.5">
                        <div className={`text-[11px] font-black uppercase tracking-wider ${group.color} flex items-center justify-between px-1`}>
                          <span>{group.label}</span>
                          <span className="text-[10px] opacity-70">{group.players.length}</span>
                        </div>
                        {group.players.map((p) => {
                          const isSelected = selectedInId === p.id
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={isFinished || userSubsUsed >= 5}
                              onClick={() => setSelectedInId(isSelected ? '' : p.id)}
                              className={`w-full p-2 rounded-lg border text-left transition-all flex items-center justify-between gap-2 ${
                                isSelected
                                  ? 'border-emerald-400 bg-emerald-500/20 ring-1 ring-emerald-400/70'
                                  : 'border-white/10 bg-background/50 hover:border-emerald-400/50 hover:bg-emerald-500/5'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-6 h-6 rounded bg-white/10 text-[10px] font-mono font-black flex items-center justify-center shrink-0">
                                  {userJerseyMap[p.id] ?? '—'}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={`${posBadgeClass(p.position)} text-[10px] px-1.5 py-0 font-black shrink-0`}
                                >
                                  {getLocalizedPosition(p.position, locale)}
                                </Badge>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate">
                                    {p.first_name} {p.last_name}
                                  </div>
                                  {isSelected && (
                                    <div className="text-[10px] text-emerald-400 font-black">• ENTRA</div>
                                  )}
                                </div>
                              </div>
                              <Badge
                                variant="secondary"
                                className="font-mono font-black text-[11px] shrink-0 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                              >
                                {p.overall}
                              </Badge>
                            </button>
                          )
                        })}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Botão de Confirmação da Troca */}
            <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs text-muted-foreground">
                {selectedOutId && selectedInId ? (
                  <span className="text-foreground font-semibold">
                    🔴 Sai{' '}
                    <strong>
                      {userTeam.players.find((p) => p.id === selectedOutId)?.last_name || 'Titular'}
                    </strong>{' '}
                    → 🟢 Entra{' '}
                    <strong>
                      {userBench.find((p) => p.id === selectedInId)?.last_name || 'Reserva'}
                    </strong>
                  </span>
                ) : (
                  'Selecione 1 titular na esquerda e 1 reserva na direita para efetuar a troca.'
                )}
              </div>
              <Button
                type="button"
                size="sm"
                disabled={isFinished || userSubsUsed >= 5 || !selectedOutId || !selectedInId}
                onClick={handleMakeSub}
                className="gap-1.5 font-bold shrink-0"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Confirmar Substituição
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
