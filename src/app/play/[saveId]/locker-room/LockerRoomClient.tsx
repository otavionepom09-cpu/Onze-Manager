'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  Crown,
  Flame,
  Handshake,
  Heart,
  Loader2,
  Megaphone,
  MessageCircle,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/ToastProvider'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition } from '@/lib/i18n/positions'
import { assignSquadJerseyNumbers } from '@/lib/constants/realJerseyNumbers'
import { formatDateBR } from '@/lib/formatters'
import {
  holdTeamMeetingAction,
  privatePlayerTalkAction,
  updatePromiseMoraleAction,
  type PrivateTalkTopic,
  type TeamMeetingTone,
} from './actions'

export interface LockerPlayer {
  player_id: string
  current_overall: number
  morale: number
  fitness: number
  squad_status: 'STARTING' | 'BENCH' | 'RESERVE'
  first_name: string
  last_name: string
  position: string
  age: number
}

interface ClubPromise {
  id: string
  playerId: string
  playerName: string
  type: 'STARTER' | 'TITLE' | 'RENEWAL' | 'YOUTH_MINUTES' | 'BIG_MOVE'
  title: string
  createdDate: string
  status: 'ACTIVE' | 'FULFILLED' | 'BROKEN'
}

interface StoredLockerState {
  captainId: string | null
  viceCaptainId: string | null
  promises: ClubPromise[]
  lastMeetingDate: string | null
}

const PROMISE_OPTIONS: {
  type: ClubPromise['type']
  title: string
  desc: string
}[] = [
  {
    type: 'STARTER',
    title: 'Prometer Titularidade no Time Principal',
    desc: 'O atleta espera estar entre os 11 titulares nos próximos jogos.',
  },
  {
    type: 'TITLE',
    title: 'Prometer Briga Direta por Títulos',
    desc: 'Compromisso de montar um time competitivo e levantar taças na temporada.',
  },
  {
    type: 'RENEWAL',
    title: 'Prometer Renovação e Valorização Salarial',
    desc: 'Deixa o jogador tranquilo sabendo que terá novo contrato em breve.',
  },
  {
    type: 'YOUTH_MINUTES',
    title: 'Prometer Mais Minutos em Campo (Projeto Base)',
    desc: 'Ideal para jovens promessas que querem espaço no profissional.',
  },
  {
    type: 'BIG_MOVE',
    title: 'Prometer Ouvir Propostas em Caso de Oferta Gigante',
    desc: 'Acalma estrelas cobiçadas por clubes maiores sem perder foco agora.',
  },
]

function computeLeadershipScore(p: LockerPlayer): number {
  const ageFactor = p.age >= 30 ? 22 : p.age >= 26 ? 16 : p.age >= 23 ? 10 : 4
  const ovrFactor = Math.round(p.current_overall * 0.65)
  const moraleFactor = Math.round((p.morale || 75) * 0.14)
  return Math.min(99, Math.max(45, ageFactor + ovrFactor + moraleFactor))
}

export function LockerRoomClient({
  saveId,
  clubName,
  currentDate,
  initialPlayers,
}: {
  saveId: string
  clubName: string
  currentDate: string
  initialPlayers: LockerPlayer[]
}) {
  const router = useRouter()
  const toast = useToast()
  const { locale } = useLocale()
  const storageKey = `onze_locker_room_v1_${saveId}`

  const [players, setPlayers] = useState<LockerPlayer[]>(initialPlayers)
  const [lockerState, setLockerState] = useState<StoredLockerState>({
    captainId: null,
    viceCaptainId: null,
    promises: [],
    lastMeetingDate: null,
  })
  const [busy, setBusy] = useState(false)

  // Conversa 1-a-1
  const [talkPlayerId, setTalkPlayerId] = useState<string>(initialPlayers[0]?.player_id || '')
  const [lastTalkLog, setLastTalkLog] = useState<{
    playerName: string
    reply: string
    delta: number
  } | null>(null)
  const [lastMeetingReply, setLastMeetingReply] = useState<string | null>(null)

  // Nova promessa
  const [promisePlayerId, setPromisePlayerId] = useState<string>(initialPlayers[0]?.player_id || '')
  const [promiseType, setPromiseType] = useState<ClubPromise['type']>('STARTER')

  const jerseyMap = useMemo(
    () =>
      assignSquadJerseyNumbers(
        players.map((p) => ({
          id: p.player_id,
          first_name: p.first_name,
          last_name: p.last_name,
          position: p.position,
        }))
      ),
    [players]
  )

  const leadersSorted = useMemo(
    () => [...players].sort((a, b) => computeLeadershipScore(b) - computeLeadershipScore(a)),
    [players]
  )

  // Carrega estado salvo do vestiário por saveId (e escolhe capitão inicial mais experiente se vazio)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as StoredLockerState
        setLockerState(parsed)
        return
      }
    } catch {
      // ignore
    }
    if (leadersSorted.length > 0) {
      setLockerState({
        captainId: leadersSorted[0].player_id,
        viceCaptainId: leadersSorted[1]?.player_id || null,
        promises: [],
        lastMeetingDate: null,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey])

  const persistLocker = (next: StoredLockerState) => {
    setLockerState(next)
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const captain = players.find((p) => p.player_id === lockerState.captainId) || leadersSorted[0] || null
  const viceCaptain =
    players.find((p) => p.player_id === lockerState.viceCaptainId && p.player_id !== captain?.player_id) ||
    leadersSorted[1] ||
    null

  const avgMorale = useMemo(() => {
    if (players.length === 0) return 75
    return Math.round(players.reduce((acc, p) => acc + (p.morale || 75), 0) / players.length)
  }, [players])

  const unhappyCount = useMemo(() => players.filter((p) => (p.morale || 75) < 65).length, [players])
  const activePromisesCount = lockerState.promises.filter((pr) => pr.status === 'ACTIVE').length
  const brokenPromisesCount = lockerState.promises.filter((pr) => pr.status === 'BROKEN').length

  const cohesionScore = Math.max(
    20,
    Math.min(
      100,
      avgMorale +
        (captain && computeLeadershipScore(captain) >= 80 ? 5 : 0) -
        brokenPromisesCount * 6
    )
  )

  const handleSetCaptain = async (playerId: string, role: 'CAPTAIN' | 'VICE') => {
    const next: StoredLockerState =
      role === 'CAPTAIN'
        ? {
            ...lockerState,
            captainId: playerId,
            viceCaptainId: lockerState.viceCaptainId === playerId ? null : lockerState.viceCaptainId,
          }
        : {
            ...lockerState,
            viceCaptainId: playerId,
            captainId: lockerState.captainId === playerId ? null : lockerState.captainId,
          }
    persistLocker(next)

    if (role === 'CAPTAIN') {
      setBusy(true)
      const res = await privatePlayerTalkAction(saveId, playerId, 'APPOINT_CAPTAIN')
      setBusy(false)
      if (res?.error) {
        toast.error(res.error, 'Vestiário')
      } else if (res?.success) {
        setPlayers((prev) =>
          prev.map((p) => (p.player_id === playerId ? { ...p, morale: res.nextMorale } : p))
        )
        setLastTalkLog({
          playerName: res.playerName,
          reply: res.reply,
          delta: res.delta,
        })
        toast.success(`${res.playerName} é o novo Capitão do ${clubName}!`, 'Braçadeira definida')
        router.refresh()
      }
    } else {
      const p = players.find((pl) => pl.player_id === playerId)
      toast.success(
        `${p ? `${p.first_name} ${p.last_name}` : 'Atleta'} definido como Vice-Capitão!`,
        'Liderança'
      )
    }
  }

  const handleTeamMeeting = async (tone: TeamMeetingTone) => {
    setBusy(true)
    const res = await holdTeamMeetingAction(saveId, tone)
    setBusy(false)
    if (res?.error) {
      toast.error(res.error, 'Reunião')
      return
    }
    if (res?.success) {
      setPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          morale: Math.max(25, Math.min(100, (p.morale || 75) + res.delta)),
        }))
      )
      setLastMeetingReply(res.reaction)
      persistLocker({ ...lockerState, lastMeetingDate: currentDate })
      toast.success(`Moral do elenco +${res.delta}!`, 'Reunião de Vestiário')
      router.refresh()
    }
  }

  const handlePrivateTalk = async (topic: PrivateTalkTopic) => {
    if (!talkPlayerId) return
    setBusy(true)
    const res = await privatePlayerTalkAction(saveId, talkPlayerId, topic)
    setBusy(false)
    if (res?.error) {
      toast.error(res.error, 'Conversa')
      return
    }
    if (res?.success) {
      setPlayers((prev) =>
        prev.map((p) => (p.player_id === talkPlayerId ? { ...p, morale: res.nextMorale } : p))
      )
      setLastTalkLog({
        playerName: res.playerName,
        reply: res.reply,
        delta: res.delta,
      })
      toast.success(
        `Conversa com ${res.playerName} concluída (${res.delta >= 0 ? `+${res.delta}` : res.delta} moral).`,
        'Vestiário'
      )
      router.refresh()
    }
  }

  const handleCreatePromise = async () => {
    const p = players.find((pl) => pl.player_id === promisePlayerId)
    const opt = PROMISE_OPTIONS.find((o) => o.type === promiseType)
    if (!p || !opt) return

    setBusy(true)
    const res = await updatePromiseMoraleAction(saveId, p.player_id, opt.title, 'CREATE')
    setBusy(false)
    if (res?.error) {
      toast.error(res.error, 'Promessa')
      return
    }

    const newPromise: ClubPromise = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playerId: p.player_id,
      playerName: `${p.first_name} ${p.last_name}`.trim(),
      type: opt.type,
      title: opt.title,
      createdDate: currentDate,
      status: 'ACTIVE',
    }
    persistLocker({
      ...lockerState,
      promises: [newPromise, ...lockerState.promises],
    })
    if (res?.success) {
      setPlayers((prev) =>
        prev.map((pl) => (pl.player_id === p.player_id ? { ...pl, morale: res.nextMorale } : pl))
      )
    }
    toast.success(`Promessa firmada com ${newPromise.playerName}! (+6 moral)`, 'Compromisso')
    router.refresh()
  }

  const handleResolvePromise = async (pr: ClubPromise, status: 'FULFILLED' | 'BROKEN') => {
    setBusy(true)
    const res = await updatePromiseMoraleAction(
      saveId,
      pr.playerId,
      pr.title,
      status === 'FULFILLED' ? 'FULFILL' : 'BREAK'
    )
    setBusy(false)
    if (res?.error) {
      toast.error(res.error, 'Promessa')
      return
    }
    persistLocker({
      ...lockerState,
      promises: lockerState.promises.map((item) =>
        item.id === pr.id ? { ...item, status } : item
      ),
    })
    if (res?.success) {
      setPlayers((prev) =>
        prev.map((pl) => (pl.player_id === pr.playerId ? { ...pl, morale: res.nextMorale } : pl))
      )
    }
    if (status === 'FULFILLED') {
      toast.success(`Promessa cumprida com ${pr.playerName}! (+12 moral)`, 'Confiança em alta')
    } else {
      toast.error(`Promessa quebrada com ${pr.playerName} (-16 moral).`, 'Atrito no vestiário')
    }
    router.refresh()
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Users className="h-7 w-7 text-primary" />
            Vestiário — {clubName}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie a braçadeira de capitão, conduza reuniões de elenco, converse 1-a-1 e cumpra promessas com seus jogadores.
          </p>
        </div>
        <Badge
          className={`px-3.5 py-1.5 text-xs font-black w-fit ${
            cohesionScore >= 80
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : cohesionScore >= 60
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : 'bg-red-500/20 text-red-300 border-red-500/40'
          }`}
        >
          Clima do Vestiário: {cohesionScore}%
        </Badge>
      </div>

      {/* KPIs do Vestiário */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card/60 border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Capitão Oficial</div>
              <div className="font-black text-base mt-0.5 truncate max-w-[170px]">
                {captain ? `${captain.first_name} ${captain.last_name}` : 'Não definido'}
              </div>
              {captain && (
                <div className="text-[11px] text-amber-400 font-semibold">
                  #{jerseyMap[captain.player_id]} • Liderança {computeLeadershipScore(captain)}
                </div>
              )}
            </div>
            <Crown className="h-7 w-7 text-amber-400 shrink-0" />
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Moral Média do Elenco</div>
              <div className="font-black text-2xl text-emerald-400">{avgMorale}%</div>
              <div className="text-[11px] text-muted-foreground">
                {unhappyCount === 0 ? 'Grupo 100% fechado' : `${unhappyCount} atleta(s) insatisfeito(s)`}
              </div>
            </div>
            <Heart className="h-7 w-7 text-emerald-400 shrink-0" />
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Promessas Ativas</div>
              <div className="font-black text-2xl text-sky-400">{activePromisesCount}</div>
              <div className="text-[11px] text-muted-foreground">
                {brokenPromisesCount > 0 ? `${brokenPromisesCount} quebrada(s)` : 'Palavra mantida'}
              </div>
            </div>
            <Handshake className="h-7 w-7 text-sky-400 shrink-0" />
          </CardContent>
        </Card>

        <Card className="bg-card/60 border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Vice-Capitão</div>
              <div className="font-black text-base mt-0.5 truncate max-w-[170px]">
                {viceCaptain ? `${viceCaptain.first_name} ${viceCaptain.last_name}` : 'Não definido'}
              </div>
              {viceCaptain && (
                <div className="text-[11px] text-muted-foreground">
                  #{jerseyMap[viceCaptain.player_id]} • {viceCaptain.age} anos
                </div>
              )}
            </div>
            <Shield className="h-7 w-7 text-primary shrink-0" />
          </CardContent>
        </Card>
      </div>

      {/* Abas Principais do Vestiário */}
      <Tabs defaultValue="captain" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 group-data-horizontal/tabs:h-auto p-1.5 gap-1.5 rounded-xl bg-card/70 border border-border">
          <TabsTrigger
            value="captain"
            className="h-10 gap-2 rounded-lg px-3 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground data-active:bg-amber-500/15 data-active:text-amber-300 data-active:border-amber-500/40 focus-visible:ring-0 focus-visible:outline-none"
          >
            <Crown className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="truncate">Capitão &amp; Líderes</span>
          </TabsTrigger>
          <TabsTrigger
            value="talks"
            className="h-10 gap-2 rounded-lg px-3 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground data-active:bg-emerald-500/15 data-active:text-emerald-300 data-active:border-emerald-500/40 focus-visible:ring-0 focus-visible:outline-none"
          >
            <MessageCircle className="h-4 w-4 text-emerald-400 shrink-0" />
            <span className="truncate">Conversas &amp; Reunião</span>
          </TabsTrigger>
          <TabsTrigger
            value="promises"
            className="h-10 gap-2 rounded-lg px-3 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground data-active:bg-sky-500/15 data-active:text-sky-300 data-active:border-sky-500/40 focus-visible:ring-0 focus-visible:outline-none"
          >
            <Handshake className="h-4 w-4 text-sky-400 shrink-0" />
            <span className="truncate">Promessas ({activePromisesCount})</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: CAPITÃO E HIERARQUIA */}
        <TabsContent value="captain" className="space-y-4">
          <Card className="bg-card/60 border-border">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Crown className="h-5 w-5 text-amber-400" />
                Escolha do Capitão e Vice-Capitão
              </CardTitle>
              <CardDescription>
                Atletas mais experientes e com maior Índice de Liderança elevam a coesão do vestiário e a confiança em clássicos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
              {leadersSorted.map((p) => {
                const isCap = captain?.player_id === p.player_id
                const isVice = viceCaptain?.player_id === p.player_id
                const leadership = computeLeadershipScore(p)
                return (
                  <div
                    key={p.player_id}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                      isCap
                        ? 'border-amber-400/60 bg-amber-500/10'
                        : isVice
                        ? 'border-sky-400/50 bg-sky-500/10'
                        : 'border-border bg-background/40'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 font-mono text-xs font-black flex items-center justify-center shrink-0">
                        #{jerseyMap[p.player_id]}
                      </span>
                      <div>
                        <div className="font-bold text-sm flex items-center gap-2 flex-wrap">
                          <span>
                            {p.first_name} {p.last_name}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {getLocalizedPosition(p.position, locale)}
                          </Badge>
                          {isCap && (
                            <Badge className="bg-amber-400 text-slate-950 font-black text-[10px]">
                              © CAPITÃO
                            </Badge>
                          )}
                          {isVice && (
                            <Badge className="bg-sky-500 text-slate-950 font-black text-[10px]">
                              VC VICE-CAPITÃO
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {p.age} anos • OVR {p.current_overall} • Moral {p.morale}% •{' '}
                          <strong className="text-amber-300">Liderança {leadership}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy || isCap}
                        onClick={() => handleSetCaptain(p.player_id, 'CAPTAIN')}
                        className="text-xs font-bold gap-1"
                      >
                        <Crown className="h-3.5 w-3.5" />
                        {isCap ? 'Capitão Atual' : 'Dar Braçadeira'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy || isVice || isCap}
                        onClick={() => handleSetCaptain(p.player_id, 'VICE')}
                        className="text-xs"
                      >
                        {isVice ? 'Vice Atual' : 'Vice'}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: REUNIÃO COLETIVA & CONVERSAS INDIVIDUAIS */}
        <TabsContent value="talks" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Reunião Coletiva */}
            <Card className="bg-card/60 border-border">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-amber-400" />
                  Reunião Coletiva de Elenco
                </CardTitle>
                <CardDescription>
                  Chame todo o grupo no vestiário para alinhar o discurso e mexer na moral coletiva.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTeamMeeting('MOTIVATE')}
                  className="w-full justify-start gap-2.5 h-auto py-3 text-left"
                >
                  <Flame className="h-4 w-4 text-amber-300 shrink-0" />
                  <div>
                    <div className="font-bold text-xs sm:text-sm">Inflamar o Vestiário (+7 moral)</div>
                    <div className="text-[11px] opacity-80 font-normal">
                      &quot;Confio nesse grupo — vamos entrar em campo para atropelar!&quot;
                    </div>
                  </div>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => handleTeamMeeting('DEMAND')}
                  className="w-full justify-start gap-2.5 h-auto py-3 text-left"
                >
                  <Megaphone className="h-4 w-4 text-rose-400 shrink-0" />
                  <div>
                    <div className="font-bold text-xs sm:text-sm">Cobrar Foco e Entrega (+4 moral)</div>
                    <div className="text-[11px] opacity-80 font-normal">
                      &quot;Ninguém tem vaga cativa aqui. Quero intensidade do primeiro ao último minuto!&quot;
                    </div>
                  </div>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleTeamMeeting('CELEBRATE')}
                  className="w-full justify-start gap-2.5 h-auto py-3 text-left"
                >
                  <Sparkles className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-bold text-xs sm:text-sm">Elogiar Fase e União (+8 moral)</div>
                    <div className="text-[11px] text-muted-foreground font-normal">
                      &quot;Orgulho do trabalho que estamos construindo juntos. Continuem assim!&quot;
                    </div>
                  </div>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleTeamMeeting('PROTECT')}
                  className="w-full justify-start gap-2.5 h-auto py-3 text-left"
                >
                  <Shield className="h-4 w-4 text-sky-400 shrink-0" />
                  <div>
                    <div className="font-bold text-xs sm:text-sm">Blindar o Grupo da Pressão (+6 moral)</div>
                    <div className="text-[11px] text-muted-foreground font-normal">
                      &quot;A responsabilidade é minha. Joguem leve e confiem no nosso plano.&quot;
                    </div>
                  </div>
                </Button>

                {lastMeetingReply && (
                  <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-100 mt-2">
                    <strong>Reação do Vestiário:</strong> {lastMeetingReply}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Conversa Particular 1-a-1 */}
            <Card className="bg-card/60 border-border">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-emerald-400" />
                  Conversa Particular (1-a-1)
                </CardTitle>
                <CardDescription>
                  Chame um jogador à sua sala para elogiar, cobrar rendimento ou acalmar sobre a reserva.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Selecione o atleta</label>
                  <select
                    value={talkPlayerId}
                    onChange={(e) => setTalkPlayerId(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {players.map((p) => (
                      <option key={p.player_id} value={p.player_id}>
                        #{jerseyMap[p.player_id]} {p.first_name} {p.last_name} ({getLocalizedPosition(p.position, locale)} • Moral {p.morale}%)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy || !talkPlayerId}
                    onClick={() => handlePrivateTalk('PRAISE')}
                    className="text-xs font-bold"
                  >
                    👏 Elogiar Atuações
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busy || !talkPlayerId}
                    onClick={() => handlePrivateTalk('MOTIVATE_DERBY')}
                    className="text-xs font-bold"
                  >
                    🔥 Pilhar p/ Jogo Grande
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || !talkPlayerId}
                    onClick={() => handlePrivateTalk('CALM_BENCH')}
                    className="text-xs"
                  >
                    🤝 Explicar Banco
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || !talkPlayerId}
                    onClick={() => handlePrivateTalk('WARN')}
                    className="text-xs"
                  >
                    ⚠️ Cobrar Rendimento
                  </Button>
                </div>

                {busy && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Conversando no vestiário...
                  </div>
                )}

                {lastTalkLog && (
                  <div className="p-3.5 rounded-xl border border-primary/35 bg-primary/10 space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Resposta de {lastTalkLog.playerName}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {lastTalkLog.delta >= 0 ? `+${lastTalkLog.delta}` : lastTalkLog.delta} moral
                      </Badge>
                    </div>
                    <p className="text-xs italic text-foreground/90">{lastTalkLog.reply}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 3: PROMESSAS AO ELENCO */}
        <TabsContent value="promises" className="space-y-4">
          <Card className="bg-card/60 border-border">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Handshake className="h-5 w-5 text-sky-400" />
                Firmar Nova Promessa
              </CardTitle>
              <CardDescription>
                Faça acordos claros com seus jogadores para ganhar confiança imediata — mas cumpra sua palavra para não rachar o elenco!
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Atleta</label>
                  <select
                    value={promisePlayerId}
                    onChange={(e) => setPromisePlayerId(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {players.map((p) => (
                      <option key={p.player_id} value={p.player_id}>
                        #{jerseyMap[p.player_id]} {p.first_name} {p.last_name} ({getLocalizedPosition(p.position, locale)} • {p.squad_status === 'STARTING' ? 'Titular' : 'Reserva'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Tipo de Promessa</label>
                  <select
                    value={promiseType}
                    onChange={(e) => setPromiseType(e.target.value as ClubPromise['type'])}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {PROMISE_OPTIONS.map((opt) => (
                      <option key={opt.type} value={opt.type}>
                        {opt.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <span className="text-xs text-muted-foreground">
                  {PROMISE_OPTIONS.find((o) => o.type === promiseType)?.desc}
                </span>
                <Button
                  type="button"
                  disabled={busy || !promisePlayerId}
                  onClick={handleCreatePromise}
                  className="gap-1.5 font-bold shrink-0"
                >
                  <Handshake className="h-4 w-4" />
                  Firmar Promessa (+6 moral)
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/60 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Histórico de Promessas ({lockerState.promises.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {lockerState.promises.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  Nenhuma promessa firmada ainda. Use o formulário acima para selar compromissos com seus jogadores.
                </p>
              ) : (
                lockerState.promises.map((pr) => {
                  const targetPlayer = players.find((p) => p.player_id === pr.playerId)
                  const starterReady =
                    pr.type === 'STARTER' && targetPlayer?.squad_status === 'STARTING'
                  return (
                    <div
                      key={pr.id}
                      className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        pr.status === 'FULFILLED'
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : pr.status === 'BROKEN'
                          ? 'border-red-500/40 bg-red-500/10'
                          : 'border-border bg-background/40'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-sm flex items-center gap-2 flex-wrap">
                          <span>{pr.playerName}</span>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-black ${
                              pr.status === 'FULFILLED'
                                ? 'border-emerald-400 text-emerald-300'
                                : pr.status === 'BROKEN'
                                ? 'border-red-400 text-red-300'
                                : 'border-sky-400 text-sky-300'
                            }`}
                          >
                            {pr.status === 'FULFILLED'
                              ? 'CUMPRIDA ✅'
                              : pr.status === 'BROKEN'
                              ? 'QUEBRADA ❌'
                              : 'EM ANDAMENTO'}
                          </Badge>
                          {pr.status === 'ACTIVE' && starterReady && (
                            <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px]">
                              Já é Titular!
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-foreground/90">{pr.title}</div>
                        <div className="text-[11px] text-muted-foreground">
                          Firmada em {formatDateBR(pr.createdDate)}
                        </div>
                      </div>

                      {pr.status === 'ACTIVE' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            onClick={() => handleResolvePromise(pr, 'FULFILLED')}
                            className="gap-1 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Cumprir (+12)
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => handleResolvePromise(pr, 'BROKEN')}
                            className="gap-1 text-xs text-red-400 border-red-500/40 hover:bg-red-500/10"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Quebrar
                          </Button>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
