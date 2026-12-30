'use client'

import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Globe2,
  HeartPulse,
  Lock,
  Play,
  RefreshCw,
  Search,
  Shield,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { TrophyIllustration } from '@/components/domain/TrophyIllustration'
import { ChampionCelebrationModal } from '@/components/domain/ChampionCelebrationModal'
import {
  getRealMenSquadForCountry,
  getTournamentScheduleStatus,
  getWomenSquadForCountry,
  NATIONAL_TEAMS,
  NATIONAL_TOURNAMENTS,
  type Confederation,
  type GenderCategory,
  type NationalTournament,
} from '@/lib/constants/nationalTeams'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition } from '@/lib/i18n/positions'
import { useToast } from '@/components/ui/ToastProvider'
import { recordNationalTitleAction } from './actions'

interface NatPlayer {
  id: string
  name: string
  pos: string
  age: number
  ovr: number
}

interface ActiveJob {
  countryCode: string
  gender: GenderCategory
}

interface MatchLogRow {
  round: string
  opponentCode: string
  opponentName: string
  score: string
  won: boolean
  penalties?: string
}

export function NationalTeamsClient({
  saveId,
  managerName,
  managerRep,
  clubName,
  clubCountryCode,
  currentDate = '2026-01-01',
  currentSeason,
  menPoolByCountry,
}: {
  saveId: string
  managerName: string
  managerRep: number
  clubName: string
  clubCountryCode: string
  currentDate?: string
  currentSeason: number
  menPoolByCountry: Record<string, NatPlayer[]>
}) {
  const { locale } = useLocale()
  const toast = useToast()
  const storageKey = `onze_national_job_${saveId}`
  const playedStorageKey = `onze_national_played_${saveId}`

  const [genderFilter, setGenderFilter] = useState<GenderCategory>('MEN')
  const [confedFilter, setConfedFilter] = useState<'ALL' | Confederation>('ALL')
  const [searchTeam, setSearchTeam] = useState('')
  const [onlyEligible, setOnlyEligible] = useState(false)
  const [offerSeed, setOfferSeed] = useState(0)
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null)
  const [playedEditions, setPlayedEditions] = useState<string[]>([])
  const [calledUpIds, setCalledUpIds] = useState<string[]>([])
  const [injuredId, setInjuredId] = useState<string | null>(null)
  const [injuryReason, setInjuryReason] = useState<string>('')

  // Estado do torneio ativo
  const [activeTournament, setActiveTournament] = useState<NationalTournament | null>(null)
  const [roundIdx, setRoundIdx] = useState(0)
  const [matchLog, setMatchLog] = useState<MatchLogRow[]>([])
  const [tournamentEnded, setTournamentEnded] = useState<'WON' | 'ELIMINATED' | null>(null)
  const [championModal, setChampionModal] = useState<{
    tournamentName: string
    tournamentSlug: string
    summary: string
  } | null>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed?.countryCode && (parsed?.gender === 'MEN' || parsed?.gender === 'WOMEN')) {
          setActiveJob(parsed)
        }
      }
      const rawPlayed = localStorage.getItem(playedStorageKey)
      if (rawPlayed) {
        const arr = JSON.parse(rawPlayed)
        if (Array.isArray(arr)) setPlayedEditions(arr)
      }
    } catch {
      // ignore
    }
  }, [storageKey, playedStorageKey])

  const markEditionPlayed = (tournamentId: string, year: number) => {
    const key = `${tournamentId}_${year}`
    setPlayedEditions((prev) => {
      if (prev.includes(key)) return prev
      const next = [...prev, key]
      try {
        localStorage.setItem(playedStorageKey, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const teamInfo = useMemo(
    () => (activeJob ? NATIONAL_TEAMS.find((t) => t.code === activeJob.countryCode) || null : null),
    [activeJob]
  )

  const fullPool: NatPlayer[] = useMemo(() => {
    if (!activeJob) return []
    if (activeJob.gender === 'WOMEN') {
      return getWomenSquadForCountry(activeJob.countryCode)
    }
    const dbPool = menPoolByCountry[activeJob.countryCode] || []
    const tmPool = getRealMenSquadForCountry(activeJob.countryCode)
    // Mescla jogadores reais do banco + dataset Transfermarkt sem duplicar nomes
    const seen = new Set<string>()
    const merged: NatPlayer[] = []
    for (const p of [...tmPool, ...dbPool]) {
      const key = p.name.toLowerCase().trim()
      if (!key || seen.has(key)) continue
      seen.add(key)
      merged.push(p)
    }
    return merged.sort((a, b) => b.ovr - a.ovr).slice(0, 32)
  }, [activeJob, menPoolByCountry])

  // Auto-convoca os 23 melhores quando assume uma seleção
  useEffect(() => {
    if (!activeJob || fullPool.length === 0) return
    setCalledUpIds(fullPool.slice(0, Math.min(23, fullPool.length)).map((p) => p.id))
    setInjuredId(null)
    setInjuryReason('')
    setActiveTournament(null)
    setMatchLog([])
    setTournamentEnded(null)
  }, [activeJob, fullPool])

  const handleAcceptJob = (countryCode: string, gender: GenderCategory) => {
    const job: ActiveJob = { countryCode, gender }
    setActiveJob(job)
    try {
      localStorage.setItem(storageKey, JSON.stringify(job))
    } catch {
      // ignore
    }
    const team = NATIONAL_TEAMS.find((t) => t.code === countryCode)
    toast.success(
      `Você assumiu a Seleção ${team?.name || countryCode} (${gender === 'WOMEN' ? 'Feminina' : 'Masculina'}) mantendo o comando do ${clubName}!`,
      'Comando Simultâneo Ativo'
    )
  }

  const handleResignNational = () => {
    setActiveJob(null)
    setActiveTournament(null)
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // ignore
    }
    toast.info('Você deixou o comando da Seleção Nacional e segue focado no seu clube.')
  }

  const calledUpPlayers = useMemo(
    () => fullPool.filter((p) => calledUpIds.includes(p.id)),
    [fullPool, calledUpIds]
  )
  const standbyPlayers = useMemo(
    () => fullPool.filter((p) => !calledUpIds.includes(p.id) && p.id !== injuredId),
    [fullPool, calledUpIds, injuredId]
  )

  const avgSquadOvr = useMemo(() => {
    const healthy = calledUpPlayers.filter((p) => p.id !== injuredId)
    if (healthy.length === 0) return 75
    return Math.round(healthy.reduce((acc, p) => acc + p.ovr, 0) / healthy.length)
  }, [calledUpPlayers, injuredId])

  const toggleCallUp = (playerId: string) => {
    if (playerId === injuredId) return
    if (calledUpIds.includes(playerId)) {
      setCalledUpIds((prev) => prev.filter((id) => id !== playerId))
    } else {
      if (calledUpIds.length >= 23) {
        toast.info('A lista oficial da FIFA permite no máximo 23 convocados. Remova alguém antes.')
        return
      }
      setCalledUpIds((prev) => [...prev, playerId])
    }
  }

  const handleReplaceInjured = (replacementId: string) => {
    if (!injuredId) return
    const rep = fullPool.find((p) => p.id === replacementId)
    setCalledUpIds((prev) => [...prev.filter((id) => id !== injuredId), replacementId])
    setInjuredId(null)
    setInjuryReason('')
    toast.success(`${rep?.name || 'Atleta'} convocado(a) para a vaga do atleta cortado por lesão!`, 'Corte Médico Reposto')
  }

  const startTournament = (t: NationalTournament) => {
    if (calledUpPlayers.length < 11) {
      toast.error('Convoque pelo menos 11 atletas antes de iniciar o torneio!')
      return
    }
    setActiveTournament(t)
    setRoundIdx(0)
    setMatchLog([])
    setTournamentEnded(null)

    // Realismo FIFA: chance de 45% de perder 1 atleta convocado por lesão na véspera da Data FIFA!
    if (calledUpPlayers.length > 12 && Math.random() < 0.45) {
      const victim = calledUpPlayers[Math.floor(Math.random() * Math.min(11, calledUpPlayers.length))]
      const reasons = [
        'Estiramento muscular na coxa (21 dias)',
        'Entorse no tornozelo em treino pelo clube (18 dias)',
        'Lesão na panturrilha antes da apresentação (15 dias)',
      ]
      setInjuredId(victim.id)
      setInjuryReason(reasons[Math.floor(Math.random() * reasons.length)])
      toast.error(
        `${victim.name} se lesionou antes da estreia e foi cortado(a)! Convoque um substituto na lista.`,
        '🚨 Corte Médico na Seleção'
      )
    }
  }

  const handlePlayNextRound = async () => {
    if (!activeTournament || !activeJob || !teamInfo) return
    if (injuredId) {
      toast.error('Você tem um atleta cortado por lesão! Convoque um substituto antes de entrar em campo.')
      return
    }

    const roundName = activeTournament.rounds[roundIdx]
    const candidates = NATIONAL_TEAMS.filter((n) => {
      if (n.code === activeJob.countryCode) return false
      if (activeTournament.confederation === 'CONMEBOL') return n.confederation === 'CONMEBOL'
      if (activeTournament.confederation === 'UEFA') return n.confederation === 'UEFA'
      return true
    })
    const opp = candidates[Math.floor(Math.random() * candidates.length)] || NATIONAL_TEAMS[0]
    const oppStr = activeJob.gender === 'WOMEN' ? opp.womenRep : opp.menRep
    const myStr = avgSquadOvr + (activeJob.gender === 'WOMEN' ? 4 : 2)

    const diff = myStr - oppStr
    const myGoals = Math.max(0, Math.round(1.35 + diff * 0.055 + (Math.random() * 2.2 - 0.8)))
    const oppGoals = Math.max(0, Math.round(1.15 - diff * 0.045 + (Math.random() * 2.2 - 0.8)))

    let won = myGoals > oppGoals
    let penalties: string | undefined
    if (myGoals === oppGoals) {
      const myPen = 4 + (Math.random() < 0.55 + diff * 0.01 ? 1 : 0)
      const oppPen = myPen === 5 ? (Math.random() < 0.35 ? 4 : 3) : 5
      won = myPen > oppPen
      penalties = `${myPen}–${oppPen} pên.`
    }

    const row: MatchLogRow = {
      round: roundName,
      opponentCode: opp.code,
      opponentName: opp.name,
      score: `${myGoals} x ${oppGoals}`,
      won,
      penalties,
    }

    setMatchLog((prev) => [...prev, row])

    if (!won) {
      setTournamentEnded('ELIMINATED')
      markEditionPlayed(activeTournament.id, currentSeason)
      toast.error(
        `Eliminação na ${roundName} diante de ${opp.name} (${row.score}${penalties ? ` · ${penalties}` : ''}).`,
        activeTournament.name
      )
      return
    }

    const isFinal = roundIdx >= activeTournament.rounds.length - 1
    if (isFinal) {
      setTournamentEnded('WON')
      markEditionPlayed(activeTournament.id, currentSeason)
      await recordNationalTitleAction({
        saveId,
        teamName: teamInfo.name,
        gender: activeJob.gender,
        tournamentName: activeTournament.name,
        finalScore: `${row.score}${penalties ? ` (${penalties})` : ''}`,
        opponentName: opp.name,
      })
      setChampionModal({
        tournamentName: activeTournament.name,
        tournamentSlug: activeTournament.slug,
        summary: `Vitória épica na Grande Final contra ${opp.name} (${row.score}${penalties ? ` · ${penalties}` : ''})! Taça registrada na sua Galeria de Troféus.`,
      })
    } else {
      setRoundIdx((r) => r + 1)
      toast.success(
        `Classificado! ${teamInfo.name} ${row.score} ${opp.name}${penalties ? ` (${penalties})` : ''}.`,
        `${roundName} vencida`
      )
    }
  }

  const eligibleTournaments = useMemo(() => {
    if (!activeJob || !teamInfo) return []
    return NATIONAL_TOURNAMENTS.filter((t) => {
      if (t.gender !== activeJob.gender) return false
      if (t.confederation === 'WORLD') return true
      return t.confederation === teamInfo.confederation
    })
  }, [activeJob, teamInfo])

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Flag className="h-7 w-7 text-primary" />
            Seleções Nacionais (Masculino &amp; Feminino)
          </h2>
          <p className="text-muted-foreground mt-1">
            Comande o <strong>{clubName}</strong> e uma Seleção Nacional simultaneamente — Copa do Mundo 2026, Copa América, Euro, Nations League e Confederações.
          </p>
        </div>

        {activeJob && teamInfo && (
          <div
            className={`flex items-center gap-3 p-3 rounded-xl border ${
              activeJob.gender === 'WOMEN'
                ? 'border-fuchsia-500/45 bg-fuchsia-500/10'
                : 'border-emerald-500/45 bg-emerald-500/10'
            }`}
          >
            <CountryFlag code={teamInfo.code} className="w-9 h-6" />
            <div>
              <div
                className={`text-[10px] font-black uppercase tracking-wider ${
                  activeJob.gender === 'WOMEN' ? 'text-fuchsia-300' : 'text-emerald-400'
                }`}
              >
                {activeJob.gender === 'WOMEN'
                  ? 'Categoria Feminina • Somente Jogadoras'
                  : 'Categoria Masculina • Somente Jogadores'}
              </div>
              <div className="font-bold text-sm">
                Seleção {teamInfo.name} {activeJob.gender === 'WOMEN' ? 'Feminina' : 'Masculina'}
              </div>
            </div>
            <Button size="sm" variant="ghost" onClick={handleResignNational} className="text-xs ml-2">
              Deixar Seleção
            </Button>
          </div>
        )}
      </div>

      {/* Se ainda não comanda seleção: Propostas Diretas (Masculinas E Femininas separadas) + Catálogo completo */}
      {!activeJob ? (
        <div className="space-y-6">
          {/* Propostas Recebidas na Mesa — combinações orgânicas (só M, só F, países diferentes ou mesmo país nas duas!) */}
          {(() => {
            const eligibleOffers: { team: (typeof NATIONAL_TEAMS)[number]; gender: GenderCategory }[] = []
            for (const team of NATIONAL_TEAMS) {
              if (managerRep >= team.minManagerRep) {
                eligibleOffers.push({ team, gender: 'MEN' })
              }
              if (managerRep >= Math.max(5, team.minManagerRep - 8)) {
                eligibleOffers.push({ team, gender: 'WOMEN' })
              }
            }

            // Hash determinístico por save + temporada + seed para gerar cenários orgânicos e variados
            let h = currentSeason * 31 + offerSeed * 97
            for (let i = 0; i < saveId.length; i++) {
              h = (h * 33 + saveId.charCodeAt(i)) >>> 0
            }
            const nextRand = () => {
              h = (h * 1664525 + 1013904223) >>> 0
              return h / 0xffffffff
            }

            // 4 cenários reais de mercado de seleções:
            // 0 = Misto de países diferentes (ex: Brasil M + Espanha F)
            // 1 = Mesmo país nas duas + outra seleção (ex: Brasil M + Brasil F + outra M/F)
            // 2 = Somente propostas Masculinas nesta janela
            // 3 = Somente propostas Femininas nesta janela
            const scenario = Math.floor(nextRand() * 4)
            const menPool = eligibleOffers.filter((o) => o.gender === 'MEN')
            const womenPool = eligibleOffers.filter((o) => o.gender === 'WOMEN')

            const pickUnique = (
              pool: { team: (typeof NATIONAL_TEAMS)[number]; gender: GenderCategory }[],
              count: number,
              used: Set<string>
            ) => {
              const out: { team: (typeof NATIONAL_TEAMS)[number]; gender: GenderCategory }[] = []
              const copy = [...pool]
              while (out.length < count && copy.length > 0) {
                const idx = Math.floor(nextRand() * copy.length)
                const item = copy.splice(idx, 1)[0]
                const k = `${item.team.code}-${item.gender}`
                if (!used.has(k)) {
                  used.add(k)
                  out.push(item)
                }
              }
              return out
            }

            const usedKeys = new Set<string>()
            let offers: { team: (typeof NATIONAL_TEAMS)[number]; gender: GenderCategory }[] = []
            const targetCount = 2 + Math.floor(nextRand() * 3) // 2 a 4 propostas na mesa

            if (scenario === 2 && menPool.length >= 2) {
              offers = pickUnique(menPool, targetCount, usedKeys)
            } else if (scenario === 3 && womenPool.length >= 2) {
              offers = pickUnique(womenPool, targetCount, usedKeys)
            } else if (scenario === 1 && menPool.length > 0 && womenPool.length > 0) {
              const shared = menPool.find((m) => womenPool.some((w) => w.team.code === m.team.code))
              if (shared) {
                usedKeys.add(`${shared.team.code}-MEN`)
                usedKeys.add(`${shared.team.code}-WOMEN`)
                offers.push({ team: shared.team, gender: 'MEN' }, { team: shared.team, gender: 'WOMEN' })
              }
              offers.push(...pickUnique(eligibleOffers, Math.max(0, targetCount - offers.length), usedKeys))
            } else {
              // Misto orgânico de países independentes
              offers = pickUnique(eligibleOffers, targetCount, usedKeys)
            }

            return (
              <Card className="bg-gradient-to-br from-card/70 via-card/50 to-primary/5 border-primary/30">
                <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Flag className="h-4 w-4 text-primary" />
                      Propostas Oficiais de Seleções na Sua Mesa ({offers.length})
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Convites orgânicos das federações conforme sua reputação — podem chegar propostas masculinas, femininas, de países diferentes ou da mesma federação.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setOfferSeed((s) => s + 1)}
                    className="gap-1.5 text-xs shrink-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Verificar Novos Convites
                  </Button>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {offers.map(({ team, gender }, i) => {
                    const isW = gender === 'WOMEN'
                    return (
                      <div
                        key={`offer-${team.code}-${gender}-${i}`}
                        className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                          isW
                            ? 'border-fuchsia-500/40 bg-fuchsia-500/10'
                            : 'border-emerald-500/40 bg-emerald-500/10'
                        }`}
                      >
                        <div className="space-y-2">
                          <Badge
                            variant="outline"
                            className={`text-[9px] font-black uppercase ${
                              isW
                                ? 'border-fuchsia-400/60 text-fuchsia-200'
                                : 'border-emerald-400/60 text-emerald-200'
                            }`}
                          >
                            {isW ? 'Proposta Seleção Feminina' : 'Proposta Seleção Masculina'}
                          </Badge>
                          <div className="flex items-center gap-2.5">
                            <CountryFlag code={team.code} className="w-9 h-6" />
                            <div className="min-w-0">
                              <div className="font-black text-sm truncate">
                                {team.name} {isW ? 'Feminina' : 'Masculina'}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {team.confederation} • Força {isW ? team.womenRep : team.menRep}
                              </div>
                            </div>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleAcceptJob(team.code, gender)}
                          className={`w-full font-bold text-xs ${
                            isW
                              ? 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          }`}
                        >
                          Aceitar {isW ? 'Seleção Feminina' : 'Seleção Masculina'}
                        </Button>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
            )
          })()}

          <Card className="bg-card/40 border-border">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Globe2 className="h-5 w-5 text-primary" />
                  Convites de Seleções Nacionais ({NATIONAL_TEAMS.length} Países FIFA)
                </CardTitle>
                <CardDescription>
                  Sua reputação atual: <strong className="text-primary">{managerRep}</strong>. Comece treinando seleções emergentes (ex: RD Congo, África do Sul, Bolívia, Panamá, Nova Zelândia) ou suba sua reputação para comandar gigantes!
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5 bg-muted/50 p-1 rounded-xl border border-border">
                <Button
                  size="sm"
                  variant={genderFilter === 'MEN' ? 'default' : 'ghost'}
                  onClick={() => setGenderFilter('MEN')}
                  className="text-xs font-bold"
                >
                  Seleções Masculinas
                </Button>
                <Button
                  size="sm"
                  variant={genderFilter === 'WOMEN' ? 'default' : 'ghost'}
                  onClick={() => setGenderFilter('WOMEN')}
                  className="text-xs font-bold"
                >
                  Seleções Femininas
                </Button>
              </div>
            </div>

            {/* Filtros por Confederação + Busca + Reputação */}
            <div className="flex flex-col md:flex-row gap-3 pt-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchTeam}
                  onChange={(e) => setSearchTeam(e.target.value)}
                  placeholder="Buscar seleção (ex: RD Congo, África do Sul, Brasil...)"
                  className="pl-9 h-9 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'CONMEBOL', 'UEFA', 'CAF', 'CONCACAF', 'AFC', 'OFC'] as const).map((cf) => (
                  <Button
                    key={cf}
                    size="sm"
                    variant={confedFilter === cf ? 'default' : 'outline'}
                    onClick={() => setConfedFilter(cf)}
                    className="h-8 text-[11px] font-bold px-2.5"
                  >
                    {cf === 'ALL' ? `Todas (${NATIONAL_TEAMS.length})` : cf}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant={onlyEligible ? 'secondary' : 'outline'}
                  onClick={() => setOnlyEligible((v) => !v)}
                  className="h-8 text-[11px] font-bold px-2.5"
                >
                  {onlyEligible ? '✓ Apenas Convites Disponíveis' : 'Filtrar p/ Minha Reputação'}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {NATIONAL_TEAMS.filter((team) => {
              if (confedFilter !== 'ALL' && team.confederation !== confedFilter) return false
              if (searchTeam.trim()) {
                const q = searchTeam.trim().toLowerCase()
                if (!team.name.toLowerCase().includes(q) && !team.code.toLowerCase().includes(q)) return false
              }
              const reqRep = genderFilter === 'WOMEN' ? Math.max(5, team.minManagerRep - 8) : team.minManagerRep
              if (onlyEligible && managerRep < reqRep) return false
              return true
            }).map((team) => {
              const rep = genderFilter === 'WOMEN' ? team.womenRep : team.menRep
              const reqRep = genderFilter === 'WOMEN' ? Math.max(5, team.minManagerRep - 8) : team.minManagerRep
              const canAccept = managerRep >= reqRep
              const isHomeNation = team.code === clubCountryCode
              return (
                <div
                  key={`${team.code}-${genderFilter}`}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-all ${
                    isHomeNation
                      ? 'border-primary/50 bg-primary/10'
                      : canAccept
                      ? 'border-border bg-background/40 hover:border-primary/40'
                      : 'border-border/50 bg-background/20 opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CountryFlag code={team.code} className="w-10 h-7" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{team.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {team.confederation} • Força {rep}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{genderFilter === 'WOMEN' ? 'Feminino' : 'Masculino'}</span>
                    {canAccept ? (
                      <Badge variant="outline" className="text-[9px] border-emerald-500/50 text-emerald-400">
                        Convite Aberto
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[9px] border-amber-500/40 text-amber-300">
                        Requer Rep. {reqRep}+
                      </Badge>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant={canAccept ? 'default' : 'outline'}
                    disabled={!canAccept}
                    className="w-full font-bold text-xs gap-1.5"
                    onClick={() => handleAcceptJob(team.code, genderFilter)}
                  >
                    {canAccept ? (
                      'Assumir Seleção'
                    ) : (
                      <>
                        <Lock className="h-3 w-3" /> Requer Rep. {reqRep}+
                      </>
                    )}
                  </Button>
                </div>
              )
            })}
          </CardContent>
        </Card>
        </div>
      ) : (
        <Tabs defaultValue="tournaments" className="space-y-4">
          <TabsList>
            <TabsTrigger value="tournaments" className="gap-1.5">
              <Trophy className="h-4 w-4" /> Competições &amp; Copa 2026
            </TabsTrigger>
            <TabsTrigger value="callup" className="gap-1.5">
              <Users className="h-4 w-4" /> Convocação ({calledUpPlayers.length}/23)
            </TabsTrigger>
          </TabsList>

          {/* Alerta de Corte por Lesão (visível em qualquer aba!) */}
          {injuredId && (() => {
            const injuredPlayer = fullPool.find((p) => p.id === injuredId)
            return (
              <Card className="border-destructive/50 bg-destructive/15">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                    <div>
                      <div className="font-black text-sm text-destructive">
                        CORTE MÉDICO NA SELEÇÃO: {injuredPlayer?.name}
                      </div>
                      <p className="text-xs text-foreground/90 mt-0.5">
                        Diagnóstico: <strong>{injuryReason}</strong>. Selecione um substituto da lista de suplentes abaixo antes de entrar em campo!
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {standbyPlayers.slice(0, 6).map((sub) => (
                      <Button
                        key={sub.id}
                        size="sm"
                        variant="secondary"
                        onClick={() => handleReplaceInjured(sub.id)}
                        className="text-xs gap-1.5 font-bold"
                      >
                        <UserPlus className="h-3.5 w-3.5 text-emerald-400" />
                        Convocar {sub.name} ({getLocalizedPosition(sub.pos, locale)} · {sub.ovr})
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })()}

          {/* ABA 1: COMPETIÇÕES OFICIAIS DE SELEÇÕES */}
          <TabsContent value="tournaments" className="space-y-5">
            {activeTournament ? (
              <Card className="bg-card/50 border-primary/35">
                <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <TrophyIllustration
                      slug={activeTournament.slug}
                      name={activeTournament.name}
                      className="w-16 h-16 shrink-0"
                    />
                    <div>
                      <Badge variant="outline" className="text-[10px] text-primary border-primary/40 mb-1">
                        {activeJob.gender === 'WOMEN' ? 'SELEÇÃO FEMININA' : 'SELEÇÃO MASCULINA'} • {currentSeason}
                      </Badge>
                      <CardTitle className="text-xl">{activeTournament.name}</CardTitle>
                      <CardDescription>
                        Força da sua convocação: <strong className="text-primary">{avgSquadOvr} OVR</strong> •{' '}
                        {tournamentEnded === 'WON'
                          ? 'CAMPEÃO!'
                          : tournamentEnded === 'ELIMINATED'
                          ? 'Torneio encerrado'
                          : `Próxima fase: ${activeTournament.rounds[roundIdx]}`}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!tournamentEnded ? (
                      <Button
                        size="lg"
                        onClick={handlePlayNextRound}
                        disabled={Boolean(injuredId)}
                        className="font-black gap-2"
                      >
                        <Play className="h-4 w-4" />
                        Jogar {activeTournament.rounds[roundIdx]}
                      </Button>
                    ) : (
                      <Button variant="outline" onClick={() => setActiveTournament(null)} className="gap-1.5">
                        <RefreshCw className="h-4 w-4" /> Escolher Outro Torneio
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {matchLog.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Tudo pronto para a estreia na <strong>{activeTournament.rounds[0]}</strong>!
                    </p>
                  ) : (
                    matchLog.map((m, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-sm ${
                          m.won
                            ? 'border-emerald-500/35 bg-emerald-500/10'
                            : 'border-destructive/40 bg-destructive/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Badge variant="outline" className="text-[10px]">
                            {m.round}
                          </Badge>
                          <CountryFlag code={teamInfo?.code} className="w-5 h-3.5" />
                          <span className="font-bold">{teamInfo?.name}</span>
                          <span className="font-black text-base px-1">{m.score}</span>
                          <span className="font-bold">{m.opponentName}</span>
                          <CountryFlag code={m.opponentCode} className="w-5 h-3.5" />
                          {m.penalties && (
                            <span className="text-xs text-amber-300 font-bold">({m.penalties})</span>
                          )}
                        </div>
                        <Badge variant={m.won ? 'default' : 'destructive'}>
                          {m.won ? 'Vitória' : 'Eliminado'}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {eligibleTournaments.map((t) => {
                  const alreadyPlayed = playedEditions.includes(`${t.id}_${currentSeason}`)
                  const sched = getTournamentScheduleStatus(t, currentDate, alreadyPlayed)
                  return (
                    <Card
                      key={t.id}
                      className={`bg-card/40 border transition-all ${
                        sched.canPlayNow ? 'border-emerald-500/50 shadow-lg shadow-emerald-500/10' : 'border-border'
                      }`}
                    >
                      <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
                        <div className="flex items-start gap-4">
                          <TrophyIllustration slug={t.slug} name={t.name} className="w-16 h-16 shrink-0" />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" className="text-[10px]">
                                {t.gender === 'WOMEN' ? 'Feminino' : 'Masculino'} • {sched.periodLabel}
                              </Badge>
                              {sched.canPlayNow && (
                                <Badge className="text-[9px] bg-emerald-500 text-slate-950 font-black">
                                  EM DISPUTA ({currentSeason})
                                </Badge>
                              )}
                            </div>
                            <div className="font-black text-base leading-tight">{t.name}</div>
                            <p className="text-xs text-muted-foreground">{t.description}</p>
                            <p className="text-[11px] font-semibold text-primary pt-0.5">{sched.statusText}</p>
                          </div>
                        </div>
                        <Button
                          onClick={() => startTournament(t)}
                          disabled={!sched.canPlayNow}
                          variant={sched.canPlayNow ? 'default' : 'outline'}
                          className="w-full font-bold gap-1.5 text-xs"
                        >
                          {sched.canPlayNow ? (
                            <>
                              <Play className="h-3.5 w-3.5" /> Disputar Edição {currentSeason}
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" /> Abre em {sched.nextStartFormatted}
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </TabsContent>

          {/* ABA 2: CONVOCAÇÃO OFICIAL (23 ATLETAS REAIS) */}
          <TabsContent value="callup" className="space-y-4">
            <Card className="bg-card/40 border-border">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-primary" />
                    {activeJob.gender === 'WOMEN'
                      ? `Convocação Feminina (Somente Jogadoras) — ${teamInfo?.name}`
                      : `Convocação Masculina (Somente Jogadores) — ${teamInfo?.name}`}
                  </span>
                  <Badge variant="outline" className="text-primary font-black">
                    Média {avgSquadOvr} OVR • {calledUpPlayers.length}/23
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {activeJob.gender === 'WOMEN'
                    ? 'Elenco 100% separado para a Seleção Feminina — disputa exclusivamente competições femininas.'
                    : 'Elenco 100% separado para a Seleção Masculina — disputa exclusivamente competições masculinas.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {fullPool.map((p) => {
                  const isCalled = calledUpIds.includes(p.id)
                  const isInj = p.id === injuredId
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isInj}
                      onClick={() => toggleCallUp(p.id)}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                        isInj
                          ? 'border-destructive/50 bg-destructive/15 opacity-70 cursor-not-allowed'
                          : isCalled
                          ? 'border-primary/50 bg-primary/10'
                          : 'border-border bg-background/40 hover:border-primary/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Badge variant="outline" className="w-10 justify-center text-[10px] font-black">
                          {getLocalizedPosition(p.pos, locale)}
                        </Badge>
                        <div className="min-w-0">
                          <div className="font-bold text-xs truncate">{p.name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {isInj ? '🏥 Cortado por lesão' : `${p.age} anos`}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-black text-sm text-primary">{p.ovr}</span>
                        {isInj ? (
                          <HeartPulse className="h-4 w-4 text-destructive" />
                        ) : isCalled ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : null}
                      </div>
                    </button>
                  )
                })}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Modal Cinematográfico de Campeão da Seleção */}
      {championModal && teamInfo && activeJob && (
        <ChampionCelebrationModal
          open={true}
          onClose={() => setChampionModal(null)}
          teamName={`Seleção ${teamInfo.name}`}
          managerName={managerName}
          competitionName={championModal.tournamentName}
          competitionSlug={championModal.tournamentSlug}
          seasonYear={currentSeason}
          countryCode={teamInfo.code}
          summaryLine={championModal.summary}
        />
      )}
    </div>
  )
}
