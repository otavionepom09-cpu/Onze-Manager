'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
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
  const [selectedOutId, setSelectedOutId] = useState<string>('')
  const [selectedInId, setSelectedInId] = useState<string>('')
  const [varAlert, setVarAlert] = useState<{ status: 'CHECKING' | 'CONFIRMED'; text: string } | null>(null)
  const [livePossessionSide, setLivePossessionSide] = useState<'home' | 'away'>('home')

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
    const groups: { id: string; label: string; color: string; players: Player[] }[] = [
      { id: 'GK', label: '🧤 Goleiros', color: 'text-amber-400', players: [] },
      { id: 'DEF', label: '🛡️ Defesa', color: 'text-sky-400', players: [] },
      { id: 'MID', label: '⚙️ Meio-Campo', color: 'text-emerald-400', players: [] },
      { id: 'ATT', label: '⚡ Ataque', color: 'text-rose-400', players: [] },
    ]
    const sorted = [...userBench].sort((a, b) => {
      const diff = getPositionOrder(a.position) - getPositionOrder(b.position)
      if (diff !== 0) return diff
      return b.overall - a.overall
    })
    for (const p of sorted) {
      const sec = getPositionSector(p.position)
      const target =
        groups.find((g) => g.id === sec) || groups[2]
      target.players.push(p)
    }
    return groups.filter((g) => g.players.length > 0)
  }, [userBench])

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

  const handleHalfTimeTalk = (boost: number, label: string) => {
    setHalfTimeTalkUsed(true)
    setHalfTimePaused(false)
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
          description: `Intervalo — Palestra do treinador: "${label}".`,
        },
      ],
    }))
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
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-foreground">
                  Estatísticas
                </span>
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
              </div>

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

      {/* Half-Time Team Talk */}
      {halfTimePaused && !halfTimeTalkUsed && (
        <Card className="border-amber-400/50 bg-amber-500/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-amber-400" />
              Intervalo — Palestra no Vestiário
            </CardTitle>
            <CardDescription>Escolha a abordagem para o segundo tempo:</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => handleHalfTimeTalk(2.5, 'Vamos com tudo, vocês podem vencer!')} className="gap-2">
              <Zap className="h-4 w-4" /> Motivar o elenco (+ataque)
            </Button>
            <Button type="button" variant="secondary" onClick={() => handleHalfTimeTalk(1.8, 'Foco total na marcação e concentração!')} className="gap-2">
              <Shield className="h-4 w-4" /> Cobrar concentração (+equilíbrio)
            </Button>
            <Button type="button" variant="outline" onClick={() => handleHalfTimeTalk(1.0, 'Mantenham a calma e controlem a bola.')}>
              Manter a calma
            </Button>
          </CardContent>
        </Card>
      )}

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
        <Card className="lg:col-span-7 bg-card/60 border-primary/20 shadow-lg">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4 text-primary" />
                  Área Técnica &amp; Banco de Reservas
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

            {/* Grade Interativa: Em Campo (Esquerda) x Banco por Posição (Direita) */}
            <div className="grid gap-4 md:grid-cols-2">
              {/* Em Campo (11 Titulares) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  <span>Em Campo (selecione quem sai)</span>
                  <span className="text-[10px] font-normal">Fôlego</span>
                </div>
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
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
