'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Save } from 'lucide-react'
import { updateSquadStatus } from './actions'

interface Player {
  player_id: string
  current_overall?: number
  players: {
    first_name: string
    last_name: string
    position: string
    overall: number
    age: number
  }
  squad_status: 'STARTING' | 'BENCH' | 'RESERVE'
}

export function SquadManager({ initialPlayers, saveId }: { initialPlayers: Player[], saveId: string }) {
  const [players, setPlayers] = useState(initialPlayers)
  const [isSaving, setIsSaving] = useState(false)

  const handleStatusChange = (playerId: string, newStatus: string) => {
    setPlayers(prev => prev.map(p => 
      p.player_id === playerId ? { ...p, squad_status: newStatus as any } : p
    ))
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const updates = players.map(p => ({
        player_id: p.player_id,
        status: p.squad_status
      }))
      await updateSquadStatus(saveId, updates)
      alert("Táticas salvas com sucesso!")
    } catch (e) {
      alert("Erro ao salvar táticas.")
    }
    setIsSaving(false)
  }

  const startingCount = players.filter(p => p.squad_status === 'STARTING').length
  const benchCount = players.filter(p => p.squad_status === 'BENCH').length

  const getStatusColor = (status: string) => {
    if (status === 'STARTING') return 'bg-green-500/10 text-green-500 border-green-500/20'
    if (status === 'BENCH') return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20'
    return 'bg-secondary text-secondary-foreground'
  }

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
          <h2 className="text-3xl font-extrabold tracking-tight">Táticas & Escalação</h2>
          <p className="text-muted-foreground mt-1">Defina seus 11 titulares para a próxima partida.</p>
        </div>
        <Button onClick={handleSave} disabled={isSaving || startingCount !== 11} size="lg" className="gap-2 font-bold shadow-lg shadow-primary/20">
          <Save className="h-5 w-5" />
          {isSaving ? 'Salvando...' : 'Salvar Escalação'}
        </Button>
      </div>

      {startingCount !== 11 && (
        <div className="bg-destructive/15 text-destructive text-sm p-4 rounded-md border border-destructive/20 font-medium">
          Atenção: Você precisa de exatamente 11 titulares selecionados. (Atual: {startingCount})
        </div>
      )}

      <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl">
        <CardHeader className="border-b border-white/5 pb-4">
          <CardTitle>Seu Elenco</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="relative w-full overflow-auto max-h-[65vh]">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b bg-muted/20 sticky top-0 z-10 backdrop-blur-xl">
                <tr className="border-b border-white/5 transition-colors">
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[100px]">Status</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[80px]">Pos</th>
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Nome</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[80px]">Idade</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[100px]">Overall</th>
                  <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground w-[180px]">Ação</th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child]:border-0">
                {players.sort((a, b) => (b.current_overall || b.players.overall) - (a.current_overall || a.players.overall)).map((player) => (
                  <tr key={player.player_id} className="border-b border-white/5 transition-colors hover:bg-white/5">
                    <td className="p-4 align-middle">
                      <Badge variant="outline" className={`${getStatusColor(player.squad_status)} shadow-sm`}>
                        {player.squad_status === 'STARTING' ? 'Titular' : player.squad_status === 'BENCH' ? 'Banco' : 'Reserva'}
                      </Badge>
                    </td>
                    <td className="p-4 align-middle text-center font-medium">
                      <Badge variant="outline" className={`${getPositionColor(player.players.position)} w-12 justify-center font-black`}>
                        {player.players.position}
                      </Badge>
                    </td>
                    <td className="p-4 align-middle font-medium text-foreground">
                      {player.players.first_name} {player.players.last_name}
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
                    <td className="p-4 align-middle text-right">
                      <Select 
                        value={player.squad_status} 
                        onValueChange={(val: any) => handleStatusChange(player.player_id, val || 'RESERVE')}
                      >
                        <SelectTrigger className="w-full h-8 bg-background/50">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="STARTING">Titular (11)</SelectItem>
                          <SelectItem value="BENCH">Banco (7)</SelectItem>
                          <SelectItem value="RESERVE">Reserva</SelectItem>
                        </SelectContent>
                      </Select>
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
