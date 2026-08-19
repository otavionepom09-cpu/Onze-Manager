'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Euro, Search, TrendingUp } from 'lucide-react'
import { buyPlayer } from './actions'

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
  }
}

export function MarketBrowser({ 
  availablePlayers, 
  saveId, 
  financeBalance 
}: { 
  availablePlayers: Player[], 
  saveId: string,
  financeBalance: number
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [isBuying, setIsBuying] = useState<string | null>(null)

  const handleBuy = async (playerId: string, price: number) => {
    if (confirm(`Deseja comprar este jogador por ${formatCurrency(price)}?`)) {
      setIsBuying(playerId)
      try {
        const res = await buyPlayer(saveId, playerId, price)
        if (res.error) {
          alert(res.error)
        } else {
          alert("Jogador contratado com sucesso!")
        }
      } catch (e) {
        alert("Erro na negociação.")
      }
      setIsBuying(null)
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value)
  }

  const filtered = availablePlayers.filter(p => {
    const fullName = `${p.players.first_name} ${p.players.last_name}`.toLowerCase()
    return fullName.includes(searchTerm.toLowerCase()) || p.players.position.toLowerCase().includes(searchTerm.toLowerCase())
  })

  const getPositionColor = (pos: string) => {
    if (pos === 'GK') return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50'
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'bg-blue-500/20 text-blue-500 border-blue-500/50'
    if (['DM', 'CM', 'RM', 'LM', 'AM'].includes(pos)) return 'bg-green-500/20 text-green-500 border-green-500/50'
    if (['ST', 'CF', 'RW', 'LW'].includes(pos)) return 'bg-red-500/20 text-red-500 border-red-500/50'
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
          <p className="text-muted-foreground mt-1">Encontre novos talentos para reforçar seu elenco.</p>
        </div>
        
        <div className="bg-black/30 backdrop-blur-md border border-white/10 px-6 py-3 rounded-xl flex items-center gap-4 shadow-xl">
          <div className="p-2 bg-primary/20 rounded-full">
            <Euro className="h-6 w-6 text-primary" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Orçamento</div>
            <div className="font-bold text-xl text-primary">{formatCurrency(financeBalance)}</div>
          </div>
        </div>
      </div>

      <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl">
        <CardHeader className="border-b border-white/5 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input 
              placeholder="Buscar por nome ou posição (ex: ST)..." 
              className="pl-10 h-12 bg-background/50 border-white/10 text-base shadow-inner"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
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
                {filtered.sort((a, b) => (b.current_overall || b.players.overall) - (a.current_overall || a.players.overall)).map((player) => (
                  <tr key={player.player_id} className="border-b border-white/5 transition-colors hover:bg-white/5">
                    <td className="p-4 align-middle font-medium text-foreground">
                      {player.players.first_name} {player.players.last_name}
                    </td>
                    <td className="p-4 align-middle text-center font-bold">
                      <Badge variant="outline" className={`${getPositionColor(player.players.position)} w-12 justify-center font-black`}>
                        {player.players.position}
                      </Badge>
                    </td>
                    <td className="p-4 align-middle text-center">
                      {player.players.age}
                    </td>
                    <td className="p-4 align-middle text-center">
                      <span className="font-bold text-primary text-lg">
                        {player.current_overall || player.players.overall}
                        {player.current_overall && player.current_overall > player.players.overall && (
                          <span className="text-xs text-green-500 ml-1">▲</span>
                        )}
                        {player.current_overall && player.current_overall < player.players.overall && (
                          <span className="text-xs text-red-500 ml-1">▼</span>
                        )}
                      </span>
                    </td>
                    <td className="p-4 align-middle text-muted-foreground">
                      {player.clubs?.name || 'Sem Clube'}
                    </td>
                    <td className="p-4 align-middle text-right font-bold text-foreground">
                      {formatCurrency(player.players.value)}
                    </td>
                    <td className="p-4 align-middle text-right">
                      <Button 
                        size="sm" 
                        className={financeBalance >= player.players.value ? "bg-primary text-primary-foreground hover:bg-primary/90 font-bold shadow-md shadow-primary/20" : "font-bold"}
                        variant={financeBalance >= player.players.value ? "default" : "secondary"}
                        disabled={financeBalance < player.players.value || isBuying === player.player_id}
                        onClick={() => handleBuy(player.player_id, player.players.value)}
                      >
                        {isBuying === player.player_id ? 'Comprando...' : 'Comprar'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
