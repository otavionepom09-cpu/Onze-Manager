'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            Mercado de Transferências
            <TrendingUp className="h-5 w-5 text-primary" />
          </h2>
          <p className="text-muted-foreground">Encontre novos talentos para reforçar seu elenco.</p>
        </div>
        
        <div className="bg-secondary/20 border px-4 py-2 rounded-lg flex items-center gap-3">
          <Euro className="h-5 w-5 text-primary" />
          <div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Orçamento</div>
            <div className="font-bold text-lg">{formatCurrency(financeBalance)}</div>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por nome ou posição (ex: ST)..." 
              className="pl-9"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="relative w-full overflow-auto max-h-[60vh]">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b bg-muted/50 sticky top-0 z-10">
                <tr className="border-b transition-colors">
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
                  <tr key={player.player_id} className="border-b transition-colors hover:bg-muted/50">
                    <td className="p-4 align-middle font-medium">
                      {player.players.first_name} {player.players.last_name}
                    </td>
                    <td className="p-4 align-middle text-center font-bold">
                      {player.players.position}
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
                    <td className="p-4 align-middle text-right font-medium">
                      {formatCurrency(player.players.value)}
                    </td>
                    <td className="p-4 align-middle text-right">
                      <Button 
                        size="sm" 
                        variant="secondary"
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
