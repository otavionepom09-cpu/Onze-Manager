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
import { getLocalizedPosition } from '@/lib/i18n/positions'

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

  const statRows = [
    { label: 'Posse de bola', home: `${state.homeStats.possession}%`, away: `${state.awayStats.possession}%` },
    { label: 'Gols Esperados (xG)', home: (state.homeStats.xg ?? 0).toFixed(2), away: (state.awayStats.xg ?? 0).toFixed(2) },
    { label: 'Finalizações (Alvo)', home: `${state.homeStats.shots} (${state.homeStats.shotsOnTarget})`, away: `${state.awayStats.shots} (${state.awayStats.shotsOnTarget})` },
    { label: 'Escanteios', home: state.homeStats.corners, away: state.awayStats.corners },
    { label: 'Faltas', home: state.homeStats.fouls, away: state.awayStats.fouls },
    { label: 'Cartões (Am/Vm)', home: `${state.homeStats.yellowCards}/${state.homeStats.redCards}`, away: `${state.awayStats.yellowCards}/${state.awayStats.redCards}` },
  ]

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
                <div className="text-[11px] text-muted-foreground">Mandante</div>
              </div>
              <ClubCrest
                name={homeClub.name}
                shortName={homeClub.shortName}
                primaryColor={homeClub.primaryColor}
                secondaryColor={homeClub.secondaryColor}
                size={48}
              />
            </div>

            <div className="flex items-center justify-center gap-3">
              <span className="text-4xl md:text-5xl font-black px-4 py-2 rounded-xl bg-background/80 border border-white/10 min-w-[64px] text-center">
                {state.homeScore}
              </span>
              <span className="text-muted-foreground font-bold">×</span>
              <span className="text-4xl md:text-5xl font-black px-4 py-2 rounded-xl bg-background/80 border border-white/10 min-w-[64px] text-center">
                {state.awayScore}
              </span>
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
                <div className="text-[11px] text-muted-foreground">Visitante</div>
              </div>
            </div>
          </div>

          {/* Campo 2D Animado ao Vivo (22 jogadores + bola + flash de gol) */}
          <div className="space-y-2">
            <LivePitch2D
              homeName={homeClub.name}
              awayName={awayClub.name}
              homeColor={homeClub.primaryColor}
              awayColor={awayClub.primaryColor}
              homePlayers={state.homeTeam.players}
              awayPlayers={state.awayTeam.players}
              minute={state.minute}
              isRunning={isRunning}
              lastEvent={state.events.length > 0 ? state.events[state.events.length - 1] : null}
              homeTeamId={homeClub.id}
              homePossession={state.homeStats.possession}
            />
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${(state.minute / 90) * 100}%` }}
              />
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

      {/* Main Grid: Commentary + Stats + Live Tactics & Subs */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Lance a Lance */}
        <Card className="lg:col-span-5 bg-card/50 border-border flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Lance a Lance</CardTitle>
            <CardDescription>Principais acontecimentos da partida</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[420px] overflow-y-auto flex-1">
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

        {/* Stats */}
        <Card className="lg:col-span-3 bg-card/50 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Estatísticas</CardTitle>
            <CardDescription>Tempo real</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {statRows.map((row) => (
              <div key={row.label} className="space-y-1 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{row.home}</span>
                  <span className="text-muted-foreground font-normal">{row.label}</span>
                  <span>{row.away}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Live Tactics & Substitutions */}
        <Card className="lg:col-span-4 bg-card/50 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-primary" />
              Área Técnica ({userSubsUsed}/5 trocas)
            </CardTitle>
            <CardDescription>Ajuste tática e faça substituições ao vivo</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Mentalidade</label>
                <select
                  disabled={isFinished}
                  value={userTeam.tactics?.mentality || 'BALANCED'}
                  onChange={(e) => handleTacticChange({ mentality: e.target.value as any })}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="VERY_DEFENSIVE">Muito Defensiva</option>
                  <option value="DEFENSIVE">Defensiva</option>
                  <option value="BALANCED">Equilibrada</option>
                  <option value="ATTACKING">Ofensiva</option>
                  <option value="VERY_ATTACKING">Muito Ofensiva</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Pressão</label>
                <select
                  disabled={isFinished}
                  value={userTeam.tactics?.pressing || 'MEDIUM'}
                  onChange={(e) => handleTacticChange({ pressing: e.target.value as any })}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="LOW">Baixa</option>
                  <option value="MEDIUM">Média</option>
                  <option value="HIGH">Alta</option>
                  <option value="GEGENPRESS">Gegenpress</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-border space-y-2">
              <div className="text-xs font-semibold">Substituição</div>
              <select
                disabled={isFinished || userSubsUsed >= 5}
                value={selectedOutId}
                onChange={(e) => setSelectedOutId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">Quem sai (em campo)...</option>
                {userTeam.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{getLocalizedPosition(p.position, locale)}] {p.first_name} {p.last_name} — {Math.round(p.fitness ?? 90)}% cond.
                  </option>
                ))}
              </select>

              <select
                disabled={isFinished || userSubsUsed >= 5}
                value={selectedInId}
                onChange={(e) => setSelectedInId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">Quem entra (banco)...</option>
                {userBench.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{getLocalizedPosition(p.position, locale)}] {p.first_name} {p.last_name} (OVR {p.overall})
                  </option>
                ))}
              </select>

              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isFinished || userSubsUsed >= 5 || !selectedOutId || !selectedInId}
                onClick={handleMakeSub}
                className="w-full gap-1.5"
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
