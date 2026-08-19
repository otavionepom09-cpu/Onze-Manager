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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Táticas e Escalação</h2>
          <p className="text-muted-foreground">Escale seus 11 titulares e banco de reservas.</p>
        </div>
        <Button onClick={handleSave} disabled={isSaving || startingCount !== 11} className="gap-2">
          <Save className="h-4 w-4" />
          {isSaving ? 'Salvando...' : 'Salvar Escalação'}
        </Button>
      </div>

      {startingCount !== 11 && (
        <div className="bg-destructive/15 text-destructive text-sm p-4 rounded-md border border-destructive/20 font-medium">
          Atenção: Você precisa de exatamente 11 titulares selecionados. (Atual: {startingCount})
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="relative w-full overflow-auto">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b bg-muted/50">
                <tr className="border-b transition-colors">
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
                  <tr key={player.player_id} className="border-b transition-colors hover:bg-muted/50">
                    <td className="p-4 align-middle">
                      <Badge variant="outline" className={getStatusColor(player.squad_status)}>
                        {player.squad_status === 'STARTING' ? 'Titular' : player.squad_status === 'BENCH' ? 'Banco' : 'Reserva'}
                      </Badge>
                    </td>
                    <td className="p-4 align-middle text-center font-medium">
                      {player.players.position}
                    </td>
                    <td className="p-4 align-middle font-medium">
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
                        <SelectTrigger className="w-full h-8">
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
