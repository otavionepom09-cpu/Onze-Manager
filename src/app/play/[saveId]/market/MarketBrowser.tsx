'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Landmark, Search, TrendingUp } from 'lucide-react'
import { buyPlayer } from './actions'
import {
  formatMoneyFromEUR,
  getClubCurrency,
  getDualCurrencyDisplay,
  EUR_TO_BRL_RATE,
  type CurrencyCode,
} from '@/lib/formatters'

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
    age: number
    value: number
  }
  clubs?: {
    name: string
    countries?: CountryInfo | CountryInfo[] | null
  }
}

function unwrapCountry(c?: CountryInfo | CountryInfo[] | null): CountryInfo | null {
  if (!c) return null
  return Array.isArray(c) ? c[0] || null : c
}

export function MarketBrowser({
  availablePlayers,
  saveId,
  financeBalance,
  marketMode = 'REALISTIC',
  userCurrency = 'EUR',
}: {
  availablePlayers: Player[]
  saveId: string
  financeBalance: number
  marketMode?: string
  userCurrency?: CurrencyCode
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [posFilter, setPosFilter] = useState('ALL')
  const [maxAge, setMaxAge] = useState(45)
  const [minOvr, setMinOvr] = useState(40)
  const [isBuying, setIsBuying] = useState<string | null>(null)

  const handleBuy = async (player: Player, eurPrice: number) => {
    const sellerCountry = unwrapCountry(player.clubs?.countries)
    const sellerCurrency = getClubCurrency(sellerCountry?.code)
    const money = getDualCurrencyDisplay(eurPrice, sellerCurrency, userCurrency)

    const confirmText = money.converted
      ? `Deseja contratar ${player.players.first_name} ${player.players.last_name} por ${money.primary} (≈ ${money.converted})?`
      : `Deseja contratar ${player.players.first_name} ${player.players.last_name} por ${money.primary}?`

    if (confirm(confirmText)) {
      setIsBuying(player.player_id)
      try {
        const res = await buyPlayer(saveId, player.player_id)
        if (res.error) {
          alert(res.error)
        } else {
          alert('Jogador contratado com sucesso!')
        }
      } catch {
        alert('Erro na negociação.')
      }
      setIsBuying(null)
    }
  }

  const getEffectivePrice = (baseValue: number) =>
    marketMode === 'ACCESSIBLE' ? Math.max(50000, Math.round(baseValue * 0.8)) : baseValue

  const filtered = availablePlayers.filter((p) => {
    const fullName = `${p.players.first_name} ${p.players.last_name}`.toLowerCase()
    const matchesText =
      fullName.includes(searchTerm.toLowerCase()) ||
      p.players.position.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesPos = posFilter === 'ALL' || p.players.position === posFilter
    const matchesAge = p.players.age <= maxAge
    const matchesOvr = (p.current_overall || p.players.overall) >= minOvr
    return matchesText && matchesPos && matchesAge && matchesOvr
  })

  const getPositionColor = (pos: string) => {
    if (pos === 'GK') return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50'
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos))
      return 'bg-blue-500/20 text-blue-500 border-blue-500/50'
    if (['DM', 'CM', 'RM', 'LM', 'AM'].includes(pos))
      return 'bg-green-500/20 text-green-500 border-green-500/50'
    if (['ST', 'CF', 'RW', 'LW'].includes(pos))
      return 'bg-red-500/20 text-red-500 border-red-500/50'
    return 'bg-secondary text-secondary-foreground'
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            Mercado de Transferências
            <TrendingUp className="h-6 w-6 text-primary" />
          </h2>
          <p className="text-muted-foreground mt-1">
            Encontre novos talentos para reforçar seu elenco.
            {userCurrency === 'BRL' && (
              <span className="ml-2 text-xs text-primary">
                Câmbio atual: € 1 = R$ {EUR_TO_BRL_RATE.toFixed(2).replace('.', ',')}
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

      <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl">
        <CardHeader className="border-b border-white/5 pb-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome ou posição (ex: ST)..."
              className="pl-10 h-12 bg-background/50 border-white/10 text-base shadow-inner"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3"
            >
              <option value="ALL">Todas posições</option>
              <option value="GK">GK</option>
              <option value="CB">CB</option>
              <option value="LB">LB</option>
              <option value="RB">RB</option>
              <option value="DM">DM</option>
              <option value="CM">CM</option>
              <option value="AM">AM</option>
              <option value="LW">LW</option>
              <option value="RW">RW</option>
              <option value="ST">ST</option>
            </select>
            <label className="flex items-center gap-2">
              <span className="text-muted-foreground">OVR mín:</span>
              <input
                type="number"
                min={35}
                max={95}
                value={minOvr}
                onChange={(e) => setMinOvr(Number(e.target.value) || 35)}
                className="w-16 h-9 rounded-md border border-input bg-background px-2"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-muted-foreground">Idade máx:</span>
              <input
                type="number"
                min={17}
                max={45}
                value={maxAge}
                onChange={(e) => setMaxAge(Number(e.target.value) || 45)}
                className="w-16 h-9 rounded-md border border-input bg-background px-2"
              />
            </label>
            <Badge variant="outline">
              {marketMode === 'ACCESSIBLE' ? 'Mercado Facilitado (-20%)' : 'Mercado Realista'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="relative w-full overflow-auto max-h-[65vh]">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b bg-muted/20 sticky top-0 z-10 backdrop-blur-xl">
                <tr className="border-b border-white/5 transition-colors">
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Nome</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[80px]">Pos</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[80px]">Idade</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[100px]">Overall</th>
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Clube Atual</th>
                  <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Valor (Passe)</th>
                  <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground w-[120px]">Ação</th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child]:border-0">
                {filtered
                  .sort(
                    (a, b) =>
                      (b.current_overall || b.players.overall) -
                      (a.current_overall || a.players.overall)
                  )
                  .map((player) => {
                    const eurPrice = getEffectivePrice(player.players.value)
                    const sellerCountry = unwrapCountry(player.clubs?.countries)
                    const sellerCurrency = getClubCurrency(sellerCountry?.code)
                    const money = getDualCurrencyDisplay(eurPrice, sellerCurrency, userCurrency)

                    return (
                      <tr
                        key={player.player_id}
                        className="border-b border-white/5 transition-colors hover:bg-white/5"
                      >
                        <td className="p-4 align-middle font-medium text-foreground">
                          {player.players.first_name} {player.players.last_name}
                        </td>
                        <td className="p-4 align-middle text-center font-bold">
                          <Badge
                            variant="outline"
                            className={`${getPositionColor(player.players.position)} w-12 justify-center font-black`}
                          >
                            {player.players.position}
                          </Badge>
                        </td>
                        <td className="p-4 align-middle text-center">{player.players.age}</td>
                        <td className="p-4 align-middle text-center">
                          <span className="font-bold text-primary text-lg">
                            {player.current_overall || player.players.overall}
                          </span>
                        </td>
                        <td className="p-4 align-middle text-muted-foreground">
                          <div>{player.clubs?.name || 'Sem Clube'}</div>
                          {sellerCountry?.name && (
                            <div className="text-[11px] opacity-75">{sellerCountry.name}</div>
                          )}
                        </td>
                        <td className="p-4 align-middle text-right">
                          <div className="font-bold text-foreground">{money.primary}</div>
                          {money.converted && (
                            <div className="text-[11px] text-muted-foreground">
                              ≈ {money.converted}
                            </div>
                          )}
                        </td>
                        <td className="p-4 align-middle text-right">
                          <Button
                            size="sm"
                            className={
                              financeBalance >= eurPrice
                                ? 'bg-primary text-primary-foreground hover:bg-primary/90 font-bold shadow-md shadow-primary/20'
                                : 'font-bold'
                            }
                            variant={financeBalance >= eurPrice ? 'default' : 'secondary'}
                            disabled={financeBalance < eurPrice || isBuying === player.player_id}
                            onClick={() => handleBuy(player, eurPrice)}
                          >
                            {isBuying === player.player_id ? 'Comprando...' : 'Comprar'}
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
    </div>
  )
}
