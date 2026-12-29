'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  ChevronLeft,
  ChevronRight,
  Handshake,
  Landmark,
  Loader2,
  Search,
  Tag,
  TrendingUp,
} from 'lucide-react'
import {
  acquirePlayerDealAction,
  negotiateTransfer,
  sellPlayer,
  triggerReleaseClauseAction,
  type NegotiateResult,
} from './actions'
import {
  EUR_TO_BRL_RATE,
  formatMoneyFromEUR,
  getClubCurrency,
  getDualCurrencyDisplay,
  type CurrencyCode,
} from '@/lib/formatters'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition } from '@/lib/i18n/positions'
import { useToast } from '@/components/ui/ToastProvider'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { CountryFlag } from '@/components/domain/CountryFlag'

interface CountryInfo {
  code?: string | null
  name?: string | null
}

interface Player {
  player_id: string
  club_id: string
  current_overall?: number
  players: {
    first_name: string
    last_name: string
    position: string
    overall: number
    potential?: number
    age: number
    value: number
    contract_until?: string | null
  }
  clubs?: {
    name: string
    short_name?: string | null
    countries?: CountryInfo | CountryInfo[] | null
  }
}

interface MySquadPlayer {
  player_id: string
  current_overall?: number
  squad_status: string
  players: {
    first_name: string
    last_name: string
    position: string
    age: number
    overall: number
    value: number
  }
}

function unwrapCountry(c?: CountryInfo | CountryInfo[] | null): CountryInfo | null {
  if (!c) return null
  return Array.isArray(c) ? c[0] || null : c
}

export function MarketBrowser({
  availablePlayers,
  mySquad,
  saveId,
  financeBalance,
  marketMode = 'REALISTIC',
  userCurrency = 'EUR',
  filters,
  totalCount,
  pageSize,
}: {
  availablePlayers: Player[]
  mySquad: MySquadPlayer[]
  saveId: string
  financeBalance: number
  marketMode?: string
  userCurrency?: CurrencyCode
  filters: {
    q: string
    club?: string
    sector?: string
    pos: string
    country?: string
    minOvr: number
    maxOvr?: number
    minAge?: number
    maxAge: number
    affordable?: boolean
    expiring?: boolean
    sort?: string
    page: number
  }
  totalCount: number
  pageSize: number
}) {
  const router = useRouter()
  const { locale } = useLocale()
  const toast = useToast()
  const [q, setQ] = useState(filters.q)
  const [clubQ, setClubQ] = useState(filters.club || '')
  const [sector, setSector] = useState(filters.sector || 'ALL')
  const [pos, setPos] = useState(filters.pos)
  const [country, setCountry] = useState(filters.country || 'ALL')
  const [minOvr, setMinOvr] = useState(filters.minOvr)
  const [maxOvr, setMaxOvr] = useState(filters.maxOvr || 99)
  const [minAge, setMinAge] = useState(filters.minAge || 15)
  const [maxAge, setMaxAge] = useState(filters.maxAge)
  const [affordable, setAffordable] = useState(Boolean(filters.affordable))
  const [expiring, setExpiring] = useState(Boolean(filters.expiring))
  const [sort, setSort] = useState(filters.sort || 'ovr_desc')

  // Negociação interativa
  const [negPlayer, setNegPlayer] = useState<Player | null>(null)
  const [offerEur, setOfferEur] = useState<number>(0)
  const [negBusy, setNegBusy] = useState(false)
  const [negResult, setNegResult] = useState<NegotiateResult | null>(null)

  // Venda
  const [sellingId, setSellingId] = useState<string | null>(null)

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  const pushFilters = (
    nextPage = 1,
    overrides?: {
      q?: string
      club?: string
      sector?: string
      pos?: string
      country?: string
      minOvr?: number
      maxOvr?: number
      minAge?: number
      maxAge?: number
      affordable?: boolean
      expiring?: boolean
      sort?: string
    }
  ) => {
    const nextQ = overrides?.q ?? q
    const nextClub = overrides?.club ?? clubQ
    const nextSector = overrides?.sector ?? sector
    const nextPos = overrides?.pos ?? pos
    const nextCountry = overrides?.country ?? country
    const nextMinOvr = overrides?.minOvr ?? minOvr
    const nextMaxOvr = overrides?.maxOvr ?? maxOvr
    const nextMinAge = overrides?.minAge ?? minAge
    const nextMaxAge = overrides?.maxAge ?? maxAge
    const nextAffordable = overrides?.affordable ?? affordable
    const nextExpiring = overrides?.expiring ?? expiring
    const nextSort = overrides?.sort ?? sort
    const params = new URLSearchParams()
    if (nextQ.trim()) params.set('q', nextQ.trim())
    if (nextClub.trim()) params.set('club', nextClub.trim())
    if (nextSector !== 'ALL') params.set('sector', nextSector)
    if (nextPos !== 'ALL') params.set('pos', nextPos)
    if (nextCountry !== 'ALL') params.set('country', nextCountry)
    if (nextMinOvr !== 40) params.set('minOvr', String(nextMinOvr))
    if (nextMaxOvr !== 99) params.set('maxOvr', String(nextMaxOvr))
    if (nextMinAge !== 15) params.set('minAge', String(nextMinAge))
    if (nextMaxAge !== 55) params.set('maxAge', String(nextMaxAge))
    if (nextAffordable) params.set('affordable', '1')
    if (nextExpiring) params.set('expiring', '1')
    if (nextSort !== 'ovr_desc') params.set('sort', nextSort)
    if (nextPage > 1) params.set('page', String(nextPage))
    const qs = params.toString()
    router.push(`/play/${saveId}/market${qs ? `?${qs}` : ''}`)
  }

  const handleResetFilters = () => {
    setQ('')
    setClubQ('')
    setSector('ALL')
    setPos('ALL')
    setCountry('ALL')
    setMinOvr(40)
    setMaxOvr(99)
    setMinAge(15)
    setMaxAge(55)
    setAffordable(false)
    setExpiring(false)
    setSort('ovr_desc')
    router.push(`/play/${saveId}/market`)
  }

  const getEffectivePrice = (baseValue: number) =>
    marketMode === 'ACCESSIBLE' ? Math.max(50000, Math.round(baseValue * 0.8)) : baseValue

  const openNegotiation = (player: Player) => {
    const suggested = getEffectivePrice(player.players.value)
    setNegPlayer(player)
    setOfferEur(suggested)
    setNegResult(null)
  }

  const handleSubmitOffer = async (amountToSend?: number) => {
    if (!negPlayer) return
    const finalOffer = amountToSend ?? offerEur
    setNegBusy(true)
    const res = await negotiateTransfer(saveId, negPlayer.player_id, finalOffer)
    setNegBusy(false)
    setNegResult(res)
    if (res.status === 'ACCEPTED') {
      router.refresh()
    }
  }

  const handleDeal = async (dealType: 'LOAN' | 'PRE_CONTRACT') => {
    if (!negPlayer) return
    setNegBusy(true)
    const res = await acquirePlayerDealAction(saveId, negPlayer.player_id, dealType)
    setNegBusy(false)
    if (res?.error) {
      setNegResult({ status: 'ERROR', message: res.error })
    } else {
      setNegResult({
        status: 'ACCEPTED',
        finalPriceEur: res.fee || 0,
        message:
          dealType === 'LOAN'
            ? `Empréstimo fechado! ${res.playerName} chegou ao elenco com opção de compra.`
            : `Pré-contrato assinado! ${res.playerName} reforça seu elenco sem taxa de transferência.`,
      })
      router.refresh()
    }
  }

  const handleReleaseClause = async () => {
    if (!negPlayer) return
    setNegBusy(true)
    const res = await triggerReleaseClauseAction(saveId, negPlayer.player_id)
    setNegBusy(false)
    if (res?.error) {
      setNegResult({ status: 'ERROR', message: res.error })
    } else {
      setNegResult({
        status: 'ACCEPTED',
        finalPriceEur: res.clause || 0,
        message: `Multa rescisória paga! ${res.playerName} chegou imediatamente ao seu elenco sem negociação!`,
      })
      router.refresh()
    }
  }

  const handleSell = async (p: MySquadPlayer) => {
    const estPrice = Math.max(50000, Math.round(p.players.value * 0.85))
    const label = formatMoneyFromEUR(estPrice, userCurrency)
    if (!confirm(`Vender ${p.players.first_name} ${p.players.last_name} por aproximadamente ${label}?`)) {
      return
    }
    setSellingId(p.player_id)
    const res = await sellPlayer(saveId, p.player_id)
    setSellingId(null)
    if (res?.error) {
      toast.error(res.error, 'Erro na venda')
    } else {
      toast.success(`Transferência concluída para ${res.buyerName}!`, 'Jogador vendido')
      router.refresh()
    }
  }

  const getPositionColor = (p: string) => {
    if (p === 'GK') return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50'
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p))
      return 'bg-blue-500/20 text-blue-500 border-blue-500/50'
    if (['DM', 'CM', 'RM', 'LM', 'AM'].includes(p))
      return 'bg-green-500/20 text-green-500 border-green-500/50'
    if (['ST', 'CF', 'RW', 'LW'].includes(p))
      return 'bg-red-500/20 text-red-500 border-red-500/50'
    return 'bg-secondary text-secondary-foreground'
  }

  const negSellerCountry = negPlayer ? unwrapCountry(negPlayer.clubs?.countries) : null
  const negSellerCurrency = getClubCurrency(negSellerCountry?.code)
  const negMoney = negPlayer
    ? getDualCurrencyDisplay(offerEur, negSellerCurrency, userCurrency)
    : null

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            Mercado Global
            <TrendingUp className="h-6 w-6 text-primary" />
          </h2>
          <p className="text-muted-foreground mt-1">
            {totalCount.toLocaleString('pt-BR')} jogadores encontrados no universo.
            {userCurrency === 'BRL' && (
              <span className="ml-2 text-xs text-primary">
                Câmbio: € 1 = R$ {EUR_TO_BRL_RATE.toFixed(2).replace('.', ',')}
              </span>
            )}
          </p>
        </div>

        <div className="bg-black/30 backdrop-blur-md border border-white/10 px-6 py-3 rounded-xl flex items-center gap-4 shadow-xl">
          <div className="p-2 bg-primary/20 rounded-full">
            <Landmark className="h-6 w-6 text-primary" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-bold">
              Orçamento
            </div>
            <div className="font-bold text-xl text-primary">
              {formatMoneyFromEUR(financeBalance, userCurrency)}
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="buy" className="space-y-4">
        <TabsList>
          <TabsTrigger value="buy" className="gap-1.5">
            <Handshake className="h-4 w-4" /> Contratar ({totalCount})
          </TabsTrigger>
          <TabsTrigger value="sell" className="gap-1.5">
            <Tag className="h-4 w-4" /> Vender do Meu Elenco ({mySquad.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="buy">
          <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl">
            <CardHeader className="border-b border-white/5 pb-4 space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  pushFilters(1)
                }}
                className="space-y-3"
              >
                {/* Linha 1: Busca Jogador + Busca Clube + Botão Filtrar */}
                <div className="grid gap-2 md:grid-cols-12">
                  <div className="relative md:col-span-6">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar jogador (ex: Mbappé, Garro, Estevão, Endrick)..."
                      className="pl-9 h-10 bg-background/50 border-white/10"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                    />
                  </div>
                  <div className="relative md:col-span-4">
                    <Input
                      placeholder="Filtrar por clube (ex: Flamengo, Real Madrid)..."
                      className="h-10 bg-background/50 border-white/10"
                      value={clubQ}
                      onChange={(e) => setClubQ(e.target.value)}
                    />
                  </div>
                  <div className="md:col-span-2 flex gap-1.5">
                    <Button type="submit" className="h-10 flex-1 font-bold">
                      Filtrar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleResetFilters}
                      className="h-10 px-2.5 text-xs text-muted-foreground"
                      title="Limpar todos os filtros"
                    >
                      Limpar
                    </Button>
                  </div>
                </div>

                {/* Linha 2: País, Setor, Posição, Faixas de OVR/Idade, Ordenação */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value)
                      pushFilters(1, { country: e.target.value })
                    }}
                    className="h-9 rounded-md border border-input bg-background px-2.5"
                  >
                    <option value="ALL">Todos os países (16)</option>
                    <option value="BRA">Brasil</option>
                    <option value="ESP">Espanha</option>
                    <option value="ENG">Inglaterra</option>
                    <option value="ITA">Itália (Serie A)</option>
                    <option value="GER">Alemanha (Bundesliga)</option>
                    <option value="FRA">França (Ligue 1)</option>
                    <option value="POR">Portugal</option>
                    <option value="ARG">Argentina</option>
                    <option value="NED">Países Baixos</option>
                    <option value="USA">EUA (MLS)</option>
                    <option value="KSA">Arábia Saudita</option>
                    <option value="MEX">México</option>
                    <option value="URU">Uruguai</option>
                    <option value="COL">Colômbia</option>
                    <option value="CHI">Chile</option>
                    <option value="JPN">Japão</option>
                  </select>

                  <select
                    value={sector}
                    onChange={(e) => {
                      setSector(e.target.value)
                      setPos('ALL')
                      pushFilters(1, { sector: e.target.value, pos: 'ALL' })
                    }}
                    className="h-9 rounded-md border border-input bg-background px-2.5"
                  >
                    <option value="ALL">Todos os setores</option>
                    <option value="GK">Goleiros</option>
                    <option value="DEF">Defensores (ZAG/LAT)</option>
                    <option value="MID">Meio-Campistas (VOL/MC/MEI)</option>
                    <option value="FWD">Atacantes (PE/PD/ATA)</option>
                  </select>

                  <select
                    value={pos}
                    onChange={(e) => {
                      setPos(e.target.value)
                      pushFilters(1, { pos: e.target.value })
                    }}
                    className="h-9 rounded-md border border-input bg-background px-2.5"
                  >
                    <option value="ALL">Posição exata: Todas</option>
                    {['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'CF', 'ST'].map((code) => (
                      <option key={code} value={code}>
                        {getLocalizedPosition(code, locale)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value)
                      pushFilters(1, { sort: e.target.value })
                    }}
                    className="h-9 rounded-md border border-input bg-background px-2.5"
                  >
                    <option value="ovr_desc">Ordenar: Maior OVR</option>
                    <option value="pot_desc">Ordenar: Maior Potencial</option>
                    <option value="val_asc">Ordenar: Menor Preço</option>
                    <option value="val_desc">Ordenar: Maior Preço</option>
                    <option value="age_asc">Ordenar: Mais Jovens</option>
                  </select>

                  <label className="flex items-center gap-1.5 bg-background/50 border border-input rounded-md px-2 h-9">
                    <span className="text-muted-foreground">OVR:</span>
                    <input
                      type="number"
                      min={35}
                      max={99}
                      value={minOvr}
                      onChange={(e) => setMinOvr(Number(e.target.value) || 35)}
                      className="w-11 bg-transparent text-center font-semibold focus:outline-none"
                    />
                    <span className="text-muted-foreground">–</span>
                    <input
                      type="number"
                      min={35}
                      max={99}
                      value={maxOvr}
                      onChange={(e) => setMaxOvr(Number(e.target.value) || 99)}
                      className="w-11 bg-transparent text-center font-semibold focus:outline-none"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 bg-background/50 border border-input rounded-md px-2 h-9">
                    <span className="text-muted-foreground">Idade:</span>
                    <input
                      type="number"
                      min={15}
                      max={55}
                      value={minAge}
                      onChange={(e) => setMinAge(Number(e.target.value) || 15)}
                      className="w-10 bg-transparent text-center font-semibold focus:outline-none"
                    />
                    <span className="text-muted-foreground">–</span>
                    <input
                      type="number"
                      min={15}
                      max={55}
                      value={maxAge}
                      onChange={(e) => setMaxAge(Number(e.target.value) || 55)}
                      className="w-10 bg-transparent text-center font-semibold focus:outline-none"
                    />
                  </label>
                </div>

                {/* Linha 3: Atalhos Inteligentes de Scout */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant={affordable ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 text-xs font-semibold"
                    onClick={() => {
                      const next = !affordable
                      setAffordable(next)
                      pushFilters(1, { affordable: next })
                    }}
                  >
                    💰 Cabe no Orçamento
                  </Button>
                  <Button
                    type="button"
                    variant={expiring ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 text-xs font-semibold"
                    onClick={() => {
                      const next = !expiring
                      setExpiring(next)
                      pushFilters(1, { expiring: next })
                    }}
                  >
                    ⏳ Fim de Contrato 2026
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => {
                      setMaxAge(21)
                      setMinOvr(68)
                      setSort('pot_desc')
                      pushFilters(1, { maxAge: 21, minOvr: 68, sort: 'pot_desc' })
                    }}
                  >
                    🌟 Joias Sub-21
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => {
                      setCountry('BRA')
                      pushFilters(1, { country: 'BRA' })
                    }}
                  >
                    🇧🇷 Mercado Brasil
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => {
                      setCountry('ARG')
                      setMaxAge(23)
                      setMinOvr(68)
                      pushFilters(1, { country: 'ARG', maxAge: 23, minOvr: 68 })
                    }}
                  >
                    🇦🇷 Joias Argentina
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => {
                      setCountry('POR')
                      setMaxAge(24)
                      setMinOvr(72)
                      pushFilters(1, { country: 'POR', maxAge: 24, minOvr: 72 })
                    }}
                  >
                    🇵🇹 Liga Portuguesa
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => {
                      setMinOvr(80)
                      setMaxAge(55)
                      pushFilters(1, { minOvr: 80, maxAge: 55 })
                    }}
                  >
                    🔥 Craques 80+
                  </Button>
                  <Badge variant="outline" className="ml-auto">
                    {marketMode === 'ACCESSIBLE' ? 'Mercado Facilitado' : 'Mercado Realista'}
                  </Badge>
                </div>
              </form>
            </CardHeader>

            <CardContent className="p-0">
              <div className="relative w-full overflow-auto max-h-[60vh]">
                <table className="w-full caption-bottom text-sm">
                  <thead className="[&_tr]:border-b bg-muted/20 sticky top-0 z-10 backdrop-blur-xl">
                    <tr className="border-b border-white/5">
                      <th className="h-11 px-4 text-left font-medium text-muted-foreground">Jogador</th>
                      <th className="h-11 px-3 text-center font-medium text-muted-foreground w-[76px]">Pos</th>
                      <th className="h-11 px-3 text-center font-medium text-muted-foreground w-[64px]">Idade</th>
                      <th className="h-11 px-3 text-center font-medium text-muted-foreground w-[92px]">OVR / POT</th>
                      <th className="h-11 px-4 text-left font-medium text-muted-foreground">Clube</th>
                      <th className="h-11 px-4 text-right font-medium text-muted-foreground">Valor</th>
                      <th className="h-11 px-4 text-right font-medium text-muted-foreground w-[126px]">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {availablePlayers.map((player) => {
                      const eurPrice = getEffectivePrice(player.players.value)
                      const sellerCountry = unwrapCountry(player.clubs?.countries)
                      const sellerCurrency = getClubCurrency(sellerCountry?.code)
                      const money = getDualCurrencyDisplay(eurPrice, sellerCurrency, userCurrency)
                      const ovr = player.current_overall || player.players.overall
                      const pot = player.players.potential || ovr
                      const canAfford = financeBalance >= eurPrice
                      const ovrColor =
                        ovr >= 86
                          ? 'text-amber-300'
                          : ovr >= 78
                          ? 'text-emerald-400'
                          : ovr >= 70
                          ? 'text-sky-400'
                          : 'text-foreground'

                      return (
                        <tr
                          key={player.player_id}
                          className="border-b border-white/5 transition-colors hover:bg-white/5"
                        >
                          <td className="p-3.5 font-medium text-foreground">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold">
                                {player.players.first_name} {player.players.last_name}
                              </span>
                              {player.players.contract_until && player.players.contract_until <= '2026-12-31' && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 border-amber-500/40 bg-amber-500/10 text-amber-300"
                                  title={`Contrato expira em ${player.players.contract_until} — elegível para pré-contrato`}
                                >
                                  Fim de Contrato
                                </Badge>
                              )}
                              {canAfford && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                                >
                                  No Orçamento
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="p-3 text-center">
                            <Badge
                              variant="outline"
                              className={`${getPositionColor(player.players.position)} w-12 justify-center font-black`}
                            >
                              {getLocalizedPosition(player.players.position, locale)}
                            </Badge>
                          </td>
                          <td className="p-3 text-center tabular-nums">{player.players.age}</td>
                          <td className="p-3 text-center">
                            <div className={`font-black text-base leading-none ${ovrColor}`}>{ovr}</div>
                            {pot > ovr && (
                              <div className="text-[10px] text-muted-foreground mt-0.5">
                                POT <span className="text-emerald-400 font-bold">{pot}</span>
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ClubCrest
                                name={player.clubs?.name || 'Sem Clube'}
                                shortName={player.clubs?.short_name}
                                size={30}
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-foreground truncate">
                                  {player.clubs?.name || 'Sem Clube'}
                                </div>
                                {sellerCountry?.name && (
                                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                                    <CountryFlag code={sellerCountry.code} className="w-4 h-2.5" />
                                    <span className="truncate">{sellerCountry.name}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-3.5 text-right">
                            <div className="font-bold text-foreground">{money.primary}</div>
                            {money.converted && (
                              <div className="text-[11px] text-muted-foreground">
                                ≈ {money.converted}
                              </div>
                            )}
                          </td>
                          <td className="p-3.5 text-right">
                            <Button
                              size="sm"
                              onClick={() => openNegotiation(player)}
                              className="gap-1.5 font-bold"
                            >
                              <Handshake className="h-3.5 w-3.5" />
                              Negociar
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Paginação */}
              <div className="flex items-center justify-between p-4 border-t border-white/5 text-xs text-muted-foreground">
                <span>
                  Página <strong className="text-foreground">{filters.page}</strong> de{' '}
                  <strong className="text-foreground">{totalPages}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={filters.page <= 1}
                    onClick={() => pushFilters(filters.page - 1)}
                    className="gap-1"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Anterior
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={filters.page >= totalPages}
                    onClick={() => pushFilters(filters.page + 1)}
                    className="gap-1"
                  >
                    Próxima <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sell">
          <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl">
            <CardContent className="p-0">
              <div className="relative w-full overflow-auto max-h-[60vh]">
                <table className="w-full caption-bottom text-sm">
                  <thead className="[&_tr]:border-b bg-muted/20 sticky top-0 z-10 backdrop-blur-xl">
                    <tr className="border-b border-white/5">
                      <th className="h-12 px-4 text-left font-medium text-muted-foreground">Atleta</th>
                      <th className="h-12 px-4 text-center font-medium text-muted-foreground">Pos</th>
                      <th className="h-12 px-4 text-center font-medium text-muted-foreground">Idade</th>
                      <th className="h-12 px-4 text-center font-medium text-muted-foreground">OVR</th>
                      <th className="h-12 px-4 text-right font-medium text-muted-foreground">Venda Estimada (85%)</th>
                      <th className="h-12 px-4 text-right font-medium text-muted-foreground">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mySquad.map((p) => {
                      const saleVal = Math.max(50000, Math.round(p.players.value * 0.85))
                      return (
                        <tr key={p.player_id} className="border-b border-white/5 hover:bg-white/5">
                          <td className="p-3.5 font-medium">
                            {p.players.first_name} {p.players.last_name}
                          </td>
                          <td className="p-3.5 text-center">
                            <Badge variant="outline" className={getPositionColor(p.players.position)}>
                              {getLocalizedPosition(p.players.position, locale)}
                            </Badge>
                          </td>
                          <td className="p-3.5 text-center">{p.players.age}</td>
                          <td className="p-3.5 text-center font-bold text-primary">
                            {p.current_overall || p.players.overall}
                          </td>
                          <td className="p-3.5 text-right font-bold text-emerald-400">
                            {formatMoneyFromEUR(saleVal, userCurrency)}
                          </td>
                          <td className="p-3.5 text-right">
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={sellingId === p.player_id}
                              onClick={() => handleSell(p)}
                            >
                              {sellingId === p.player_id ? 'Vendendo...' : 'Vender'}
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog de Negociação Interativa */}
      <Dialog open={!!negPlayer} onOpenChange={(open) => !open && setNegPlayer(null)}>
        <DialogContent className="max-w-lg">
          {negPlayer && negMoney && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Handshake className="h-5 w-5 text-primary" />
                  Negociar {negPlayer.players.first_name} {negPlayer.players.last_name}
                </DialogTitle>
                <DialogDescription>
                  {negPlayer.clubs?.name || 'Sem Clube'}
                  {negSellerCountry?.name ? ` (${negSellerCountry.name})` : ''} • {getLocalizedPosition(negPlayer.players.position, locale)} • OVR{' '}
                  {negPlayer.current_overall || negPlayer.players.overall} • {negPlayer.players.age} anos
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
                <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Sua proposta atual</span>
                    <span>
                      Caixa: <strong className="text-primary">{formatMoneyFromEUR(financeBalance, userCurrency)}</strong>
                    </span>
                  </div>
                  <div className="text-2xl font-black text-foreground">{negMoney.primary}</div>
                  {negMoney.converted && (
                    <div className="text-xs text-muted-foreground">
                      ≈ {negMoney.converted} (conversão automática)
                    </div>
                  )}

                  <input
                    type="range"
                    min={Math.max(50000, Math.round(negPlayer.players.value * 0.65))}
                    max={Math.round(negPlayer.players.value * 1.4)}
                    step={50000}
                    value={offerEur}
                    onChange={(e) => {
                      setOfferEur(Number(e.target.value))
                      setNegResult(null)
                    }}
                    className="w-full accent-emerald-500 mt-2"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>-35%</span>
                    <span>Valor de mercado</span>
                    <span>+40%</span>
                  </div>
                </div>

                {negResult && (
                  <div
                    className={`p-3 rounded-lg border text-sm space-y-2 ${
                      negResult.status === 'ACCEPTED'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : negResult.status === 'COUNTER'
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                        : 'bg-destructive/15 border-destructive/40 text-destructive'
                    }`}
                  >
                    <p>{negResult.message}</p>
                    {negResult.status === 'COUNTER' && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="font-bold">
                          Contraproposta:{' '}
                          {
                            getDualCurrencyDisplay(
                              negResult.counterOfferEur,
                              negSellerCurrency,
                              userCurrency
                            ).primary
                          }
                        </span>
                        <Button
                          size="sm"
                          disabled={negBusy || financeBalance < negResult.counterOfferEur}
                          onClick={() => {
                            setOfferEur(negResult.counterOfferEur)
                            handleSubmitOffer(negResult.counterOfferEur)
                          }}
                        >
                          Aceitar Contraproposta
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <DialogFooter className="flex-wrap gap-2">
                <Button type="button" variant="ghost" onClick={() => setNegPlayer(null)}>
                  Fechar
                </Button>
                {negResult?.status !== 'ACCEPTED' && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={negBusy}
                      onClick={() => handleDeal('LOAN')}
                      className="text-xs"
                    >
                      Empréstimo (15%)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={negBusy}
                      onClick={() => handleDeal('PRE_CONTRACT')}
                      className="text-xs"
                    >
                      Pré-Contrato (8%)
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={negBusy}
                      onClick={handleReleaseClause}
                      className="text-xs font-bold"
                    >
                      Pagar Multa (1.45x)
                    </Button>
                    <Button
                      type="button"
                      disabled={negBusy || financeBalance < offerEur}
                      onClick={() => handleSubmitOffer()}
                      className="gap-2 font-bold"
                    >
                      {negBusy ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Negociando...
                        </>
                      ) : (
                        'Comprar Definitivo'
                      )}
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
