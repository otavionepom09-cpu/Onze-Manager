'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  Flame,
  Loader2,
  Mail,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { formatCurrencyCompact, formatMoneyFromEUR, getClubCurrency } from '@/lib/formatters'
import { useToast } from '@/components/ui/ToastProvider'
import { acceptJobOffer, applyForClubJob, type ClubOfferProposal } from './actions'

interface JobClub {
  id: string
  name: string
  short_name: string | null
  reputation: number
  finance_balance: number
  stadium_capacity: number
  countryName: string
  countryCode: string
  leagueName: string
  monthlySalaryEur: number
  titleBonusEur: number
  isLowerTier: boolean
}

interface CurrentClubInfo {
  id: string
  name: string
  short_name: string | null
  reputation: number
  countryCode: string
  leagueName: string
  monthlySalaryEur: number
}

export function JobsBoard({
  saveId,
  managerName,
  managerRep,
  boardConfidence,
  fanConfidence,
  monthsInCharge = 0,
  matchesPlayed = 0,
  isEligibleForOffers = false,
  currentClub,
  incomingOffers,
  clubs,
}: {
  saveId: string
  managerName: string
  managerRep: number
  boardConfidence: number
  fanConfidence: number
  monthsInCharge?: number
  matchesPlayed?: number
  isEligibleForOffers?: boolean
  currentClub: CurrentClubInfo
  incomingOffers: JobClub[]
  clubs: JobClub[]
}) {
  const router = useRouter()
  const toast = useToast()
  const [activeTab, setActiveTab] = useState<'OFFERS' | 'APPLY'>('OFFERS')
  const [countryFilter, setCountryFilter] = useState<string>('ALL')
  const [clubSearch, setClubSearch] = useState('')
  const [dismissedOffers, setDismissedOffers] = useState<Set<string>>(new Set())
  const [rejectedMap, setRejectedMap] = useState<Record<string, string>>({})
  const [approvedOffer, setApprovedOffer] = useState<{ club: JobClub; terms: ClubOfferProposal } | null>(null)
  const [confirmClub, setConfirmClub] = useState<JobClub | null>(null)
  const [busyClubId, setBusyClubId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const userCurr = getClubCurrency(currentClub.countryCode)

  const visibleOffers = incomingOffers.filter((c) => !dismissedOffers.has(c.id))
  const filteredCatalog = clubs.filter((c) => {
    if (countryFilter !== 'ALL' && c.countryCode !== countryFilter) return false
    if (clubSearch.trim()) {
      const q = clubSearch.trim().toLowerCase()
      return c.name.toLowerCase().includes(q) || c.leagueName.toLowerCase().includes(q)
    }
    return true
  })

  const handleApply = (club: JobClub) => {
    setBusyClubId(club.id)
    startTransition(async () => {
      const res = await applyForClubJob(saveId, club.id)
      setBusyClubId(null)
      if (!res.accepted) {
        setRejectedMap((prev) => ({ ...prev, [club.id]: res.reason }))
        toast.error(res.reason, `${club.name} recusou sua proposta`)
        return
      }
      setApprovedOffer({ club, terms: res.offer })
      toast.success(
        `${club.name} aprovou seu perfil e enviou uma proposta formal de contrato!`,
        'Proposta Recebida!'
      )
    })
  }

  const handleSignContract = (club: JobClub) => {
    setBusyClubId(club.id)
    startTransition(async () => {
      const res = await acceptJobOffer(saveId, club.id)
      setBusyClubId(null)
      setConfirmClub(null)
      setApprovedOffer(null)
      if (!res.success) {
        toast.error(res.error, 'Não foi possível assinar')
        return
      }
      toast.success(`Você agora é o novo treinador do ${res.clubName}!`, 'Contrato Assinado')
      router.push(`/play/${saveId}`)
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      {/* Banner do Contrato Atual do Treinador */}
      <Card className="bg-gradient-to-br from-card via-card/90 to-primary/10 border-primary/25 overflow-hidden">
        <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <ClubCrest name={currentClub.name} shortName={currentClub.short_name} size={56} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className="border-primary/40 text-primary text-[10px] uppercase tracking-wider">
                  Contrato Vigente
                </Badge>
                <span className="text-xs text-muted-foreground">{currentClub.leagueName}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black tracking-tight truncate mt-0.5">
                {managerName} • {currentClub.name}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground mt-1.5">
                <span>
                  Salário Atual:{' '}
                  <strong className="text-emerald-400">
                    {formatMoneyFromEUR(currentClub.monthlySalaryEur, userCurr)}/mês
                  </strong>
                </span>
                <span>
                  Sua Reputação: <strong className="text-foreground">{managerRep}</strong>
                </span>
                <span>
                  Alcance de Candidatura: <strong className="text-primary">até Rep. {Math.min(100, managerRep + 22)}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:w-80 shrink-0">
            <div className="p-3 rounded-xl border border-border/70 bg-background/50 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                <span>Diretoria</span>
                <span className={boardConfidence < 30 ? 'text-destructive' : 'text-primary'}>{boardConfidence}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full ${boardConfidence < 30 ? 'bg-destructive' : 'bg-primary'}`}
                  style={{ width: `${boardConfidence}%` }}
                />
              </div>
            </div>
            <div className="p-3 rounded-xl border border-border/70 bg-background/50 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                <span>Torcida</span>
                <span className="text-emerald-400">{fanConfidence}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${fanConfidence}%` }} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cabeçalho + Abas */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-primary" />
            Mercado de Técnicos
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Analise propostas com salários e bônus por metas, ou envie seu currículo para outros clubes.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-card/60 p-1 rounded-xl border border-border w-fit">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'OFFERS' ? 'default' : 'ghost'}
            onClick={() => setActiveTab('OFFERS')}
            className="gap-1.5 font-bold"
          >
            <Mail className="h-4 w-4" />
            Propostas Recebidas
            <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0">
              {visibleOffers.length}
            </Badge>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'APPLY' ? 'default' : 'ghost'}
            onClick={() => setActiveTab('APPLY')}
            className="gap-1.5 font-bold"
          >
            <Send className="h-4 w-4" />
            Enviar Proposta a Clubes
          </Button>
        </div>
      </div>

      {/* Modal In-Game de Proposta Aprovada / Confirmação */}
      {(approvedOffer || confirmClub) && (() => {
        const target = approvedOffer ? approvedOffer.club : confirmClub!
        const salaryEur = approvedOffer ? approvedOffer.terms.monthlySalaryEur : target.monthlySalaryEur
        const bonusEur = approvedOffer ? approvedOffer.terms.titleBonusEur : target.titleBonusEur
        const clubCurr = getClubCurrency(target.countryCode)
        const diffPct = Math.round(((salaryEur - currentClub.monthlySalaryEur) / Math.max(1, currentClub.monthlySalaryEur)) * 100)

        return (
          <Card className="border-emerald-500/50 bg-emerald-950/25 shadow-2xl">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <ClubCrest name={target.name} shortName={target.short_name} size={48} />
                  <div>
                    <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 mb-1">
                      <Sparkles className="h-3 w-3 mr-1" /> Proposta Oficial na Mesa
                    </Badge>
                    <CardTitle className="text-xl">{target.name}</CardTitle>
                    <CardDescription>{target.countryName} • {target.leagueName}</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => {
                      setApprovedOffer(null)
                      setConfirmClub(null)
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleSignContract(target)}
                    className="gap-1.5 font-bold bg-emerald-500 hover:bg-emerald-400 text-black"
                  >
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Assinar Contrato com {target.name}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3 text-sm pt-2 border-t border-white/10">
              <div className="p-3 rounded-lg bg-background/50">
                <div className="text-xs text-muted-foreground">Salário Mensal</div>
                <div className="font-black text-base text-emerald-400">
                  {formatMoneyFromEUR(salaryEur, clubCurr)}/mês
                </div>
                <div className={`text-[11px] font-semibold ${diffPct >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {diffPct >= 0 ? `+${diffPct}%` : `${diffPct}%`} em relação ao {currentClub.name}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-background/50">
                <div className="text-xs text-muted-foreground">Bônus por Título / Acesso</div>
                <div className="font-black text-base text-amber-300">
                  +{formatMoneyFromEUR(bonusEur, clubCurr)}
                </div>
                <div className="text-[11px] text-muted-foreground">Pago ao cumprir a meta da temporada</div>
              </div>
              <div className="p-3 rounded-lg bg-background/50">
                <div className="text-xs text-muted-foreground">Caixa do Clube</div>
                <div className="font-black text-base text-foreground">
                  {formatCurrencyCompact(target.finance_balance, clubCurr)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {approvedOffer?.terms.objective || (target.isLowerTier ? 'Projeto de Acesso + Autonomia' : 'Briga por Títulos')}
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })()}

      {/* ABA 1: PROPOSTAS RECEBIDAS */}
      {activeTab === 'OFFERS' && (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleOffers.length === 0 ? (
            <Card className="md:col-span-2 bg-card/40 border-border">
              <CardContent className="p-6 md:p-8 space-y-4">
                {!isEligibleForOffers ? (
                  <>
                    <div className="space-y-1">
                      <Badge variant="outline" className="border-amber-500/40 text-amber-300 bg-amber-500/10 text-[10px] uppercase tracking-wider">
                        Período de Avaliação no Mercado
                      </Badge>
                      <h4 className="text-lg font-extrabold text-foreground pt-1">
                        Nenhuma proposta oficial ainda — os clubes estão observando seu trabalho no {currentClub.name}
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        No futebol real, clubes só enviam propostas concretas após acompanhar pelo menos{' '}
                        <strong className="text-foreground">6 meses de temporada</strong> ou{' '}
                        <strong className="text-foreground">15 partidas comandadas</strong>, sempre compatíveis com a sua reputação atual (Rep. {managerRep}).
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 pt-2">
                      <div className="p-3.5 rounded-xl bg-background/50 border border-border/70 space-y-1.5">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-muted-foreground">Tempo no Cargo</span>
                          <span className="text-primary">{Math.min(6, monthsInCharge)} / 6 meses</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-primary transition-all"
                            style={{ width: `${Math.min(100, Math.round((monthsInCharge / 6) * 100))}%` }}
                          />
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-background/50 border border-border/70 space-y-1.5">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-muted-foreground">Jogos Comandados</span>
                          <span className="text-emerald-400">{Math.min(15, matchesPlayed)} / 15 jogos</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${Math.min(100, Math.round((matchesPlayed / 15) * 100))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Dica: você ainda pode acessar a aba <strong className="text-foreground">Enviar Proposta a Clubes</strong> se quiser se candidatar proativamente a alguma vaga compatível com sua reputação.
                    </p>
                  </>
                ) : (
                  <div className="text-center text-muted-foreground">
                    Você recusou todas as propostas atuais. Avance a temporada ou acesse a aba{' '}
                    <strong className="text-foreground">Enviar Proposta a Clubes</strong> para buscar novos desafios.
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            visibleOffers.map((club) => {
              const clubCurr = getClubCurrency(club.countryCode)
              const diffPct = Math.round(
                ((club.monthlySalaryEur - currentClub.monthlySalaryEur) /
                  Math.max(1, currentClub.monthlySalaryEur)) *
                  100
              )
              const isLowerSalaryHighBonus = diffPct < 0

              return (
                <Card
                  key={club.id}
                  className="bg-card/50 border-border hover:border-primary/50 transition-all flex flex-col justify-between overflow-hidden"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ClubCrest name={club.name} shortName={club.short_name} size={48} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <CountryFlag code={club.countryCode} className="w-4 h-3" />
                            <span className="text-[11px] text-muted-foreground truncate">
                              {club.countryName} • {club.leagueName}
                            </span>
                          </div>
                          <CardTitle className="text-lg truncate mt-0.5">{club.name}</CardTitle>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          isLowerSalaryHighBonus
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 shrink-0'
                            : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 shrink-0'
                        }
                      >
                        {isLowerSalaryHighBonus ? (
                          <span className="flex items-center gap-1"><Flame className="h-3 w-3" /> Super Bônus</span>
                        ) : (
                          <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Salário Maior</span>
                        )}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <p className="text-xs text-muted-foreground leading-relaxed bg-background/40 p-3 rounded-lg border border-border/60">
                      {isLowerSalaryHighBonus
                        ? `"Sabemos que nosso salário base é ${Math.abs(diffPct)}% menor que no ${currentClub.name}, mas oferecemos um bônus milionário pelo acesso na ${club.leagueName} e autonomia total para montar o elenco."`
                        : `"Queremos você comandando o ${club.name}. Oferecemos aumento salarial, respaldo total da diretoria e orçamento competitivo para brigar no topo."`}
                    </p>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-lg bg-background/50 border border-border/60">
                        <div className="text-muted-foreground flex items-center gap-1">
                          {diffPct >= 0 ? (
                            <TrendingUp className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <TrendingDown className="h-3 w-3 text-amber-400" />
                          )}
                          Salário Mensal
                        </div>
                        <div className="font-black text-sm text-foreground mt-0.5">
                          {formatMoneyFromEUR(club.monthlySalaryEur, clubCurr)}
                        </div>
                        <div className={`text-[10px] font-bold ${diffPct >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {diffPct >= 0 ? `+${diffPct}% vs atual` : `${diffPct}% vs atual`}
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-background/50 border border-border/60">
                        <div className="text-muted-foreground flex items-center gap-1">
                          <Award className="h-3 w-3 text-amber-400" />
                          Bônus por Meta
                        </div>
                        <div className="font-black text-sm text-amber-300 mt-0.5">
                          +{formatMoneyFromEUR(club.titleBonusEur, clubCurr)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {club.isLowerTier ? 'Acesso / Título' : 'Título / Copa'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/60">
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Rep. {club.reputation}
                      </span>
                      <span className="flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5 text-emerald-400" /> Caixa {formatCurrencyCompact(club.finance_balance, clubCurr)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" /> {club.stadium_capacity.toLocaleString('pt-BR')}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        onClick={() => setConfirmClub(club)}
                        className="flex-1 gap-1.5 font-bold"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Analisar & Assinar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => {
                          setDismissedOffers((prev) => new Set(prev).add(club.id))
                          toast.info(`Proposta do ${club.name} recusada.`, 'Mercado de Técnicos')
                        }}
                        className="gap-1 text-muted-foreground hover:text-destructive"
                      >
                        <XCircle className="h-4 w-4" /> Recusar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>
      )}

      {/* ABA 2: ENVIAR PROPOSTA / CANDIDATAR-SE A QUALQUER CLUBE */}
      {activeTab === 'APPLY' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { code: 'ALL', label: `Todos (${clubs.length})` },
                { code: 'BRA', label: 'Brasil' },
                { code: 'ESP', label: 'Espanha' },
                { code: 'ENG', label: 'Inglaterra' },
                { code: 'ITA', label: 'Itália' },
                { code: 'GER', label: 'Alemanha' },
                { code: 'FRA', label: 'França' },
                { code: 'POR', label: 'Portugal' },
                { code: 'ARG', label: 'Argentina' },
              ].map((f) => (
                <Button
                  key={f.code}
                  type="button"
                  size="sm"
                  variant={countryFilter === f.code ? 'default' : 'outline'}
                  onClick={() => setCountryFilter(f.code)}
                  className="gap-1.5 text-xs h-8"
                >
                  {f.code !== 'ALL' && <CountryFlag code={f.code} className="w-4 h-3" />}
                  {f.label}
                </Button>
              ))}
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar qualquer clube (ex: Real Madrid)..."
                className="pl-9 h-9 bg-background/50"
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map((club) => {
              const clubCurr = getClubCurrency(club.countryCode)
              const busy = isPending && busyClubId === club.id
              const rejectionReason = rejectedMap[club.id]
              const highChance = club.reputation <= managerRep + 22

              return (
                <Card
                  key={club.id}
                  className="bg-card/40 border-border hover:border-primary/40 transition-colors flex flex-col justify-between"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <ClubCrest name={club.name} shortName={club.short_name} size={42} />
                      <div className="min-w-0 flex-1">
                        <CardTitle className="text-base truncate">{club.name}</CardTitle>
                        <CardDescription className="text-xs truncate">
                          {club.countryName} • {club.leagueName}
                        </CardDescription>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          highChance
                            ? 'text-[10px] border-emerald-500/40 text-emerald-400'
                            : 'text-[10px] border-amber-500/40 text-amber-400'
                        }
                      >
                        {highChance ? 'Interesse Alto' : 'Difícil'}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-border/60">
                      <div>
                        <div className="text-muted-foreground">Reputação</div>
                        <div className="font-bold text-foreground">{club.reputation}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Salário Est.</div>
                        <div className="font-bold text-emerald-400">
                          {formatCurrencyCompact(club.monthlySalaryEur, clubCurr)}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Bônus</div>
                        <div className="font-bold text-amber-300">
                          {formatCurrencyCompact(club.titleBonusEur, clubCurr)}
                        </div>
                      </div>
                    </div>

                    {rejectionReason ? (
                      <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/30 text-[11px] text-red-300 leading-relaxed">
                        <strong>Recusado:</strong> {rejectionReason}
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant={highChance ? 'default' : 'outline'}
                        disabled={isPending}
                        onClick={() => handleApply(club)}
                        className="w-full gap-1.5 font-bold"
                      >
                        {busy ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Enviando proposta...
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" /> Enviar Proposta
                          </>
                        )}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
