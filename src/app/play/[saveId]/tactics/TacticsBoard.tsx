'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Save, Shield } from 'lucide-react'
import { saveTactics } from './actions'

interface Player {
  player_id: string
  squad_status: string
  current_overall?: number
  players: {
    first_name: string
    last_name: string
    position: string
    overall: number
  }
}

interface TacticsData {
  formation: '4-3-3' | '4-4-2' | '4-2-3-1' | '3-5-2' | '5-3-2'
  mentality: 'VERY_DEFENSIVE' | 'DEFENSIVE' | 'BALANCED' | 'ATTACKING' | 'VERY_ATTACKING'
  play_style: 'POSSESSION' | 'COUNTER' | 'DIRECT' | 'WING_PLAY' | 'BALANCED'
  pressing: 'LOW' | 'MEDIUM' | 'HIGH' | 'GEGENPRESS'
  defensive_line: 'DEEP' | 'NORMAL' | 'HIGH'
  captain_player_id?: string | null
  penalty_taker_id?: string | null
  free_kick_taker_id?: string | null
  corner_taker_id?: string | null
}

const FORMATION_COORDS: Record<TacticsData['formation'], { label: string; x: number; y: number }[]> = {
  '4-3-3': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'CM', x: 28, y: 48 },
    { label: 'DM', x: 50, y: 55 },
    { label: 'CM', x: 72, y: 48 },
    { label: 'LW', x: 18, y: 22 },
    { label: 'ST', x: 50, y: 16 },
    { label: 'RW', x: 82, y: 22 },
  ],
  '4-4-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'LM', x: 15, y: 46 },
    { label: 'CM', x: 38, y: 50 },
    { label: 'CM', x: 62, y: 50 },
    { label: 'RM', x: 85, y: 46 },
    { label: 'ST', x: 37, y: 18 },
    { label: 'ST', x: 63, y: 18 },
  ],
  '4-2-3-1': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LB', x: 15, y: 72 },
    { label: 'CB', x: 38, y: 75 },
    { label: 'CB', x: 62, y: 75 },
    { label: 'RB', x: 85, y: 72 },
    { label: 'DM', x: 37, y: 56 },
    { label: 'DM', x: 63, y: 56 },
    { label: 'LW', x: 18, y: 34 },
    { label: 'AM', x: 50, y: 36 },
    { label: 'RW', x: 82, y: 34 },
    { label: 'ST', x: 50, y: 15 },
  ],
  '3-5-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'CB', x: 25, y: 74 },
    { label: 'CB', x: 50, y: 76 },
    { label: 'CB', x: 75, y: 74 },
    { label: 'LM', x: 12, y: 48 },
    { label: 'DM', x: 35, y: 54 },
    { label: 'AM', x: 50, y: 38 },
    { label: 'DM', x: 65, y: 54 },
    { label: 'RM', x: 88, y: 48 },
    { label: 'ST', x: 37, y: 18 },
    { label: 'ST', x: 63, y: 18 },
  ],
  '5-3-2': [
    { label: 'GK', x: 50, y: 90 },
    { label: 'LWB', x: 12, y: 66 },
    { label: 'CB', x: 30, y: 75 },
    { label: 'CB', x: 50, y: 76 },
    { label: 'CB', x: 70, y: 75 },
    { label: 'RWB', x: 88, y: 66 },
    { label: 'CM', x: 28, y: 48 },
    { label: 'CM', x: 50, y: 52 },
    { label: 'CM', x: 72, y: 48 },
    { label: 'ST', x: 37, y: 18 },
    { label: 'ST', x: 63, y: 18 },
  ],
}

export function TacticsBoard({
  saveId,
  initialTactics,
  players,
}: {
  saveId: string
  initialTactics: TacticsData
  players: Player[]
}) {
  const [tactics, setTactics] = useState<TacticsData>(initialTactics)
  const [isSaving, setIsSaving] = useState(false)

  const starters = players
    .filter((p) => p.squad_status === 'STARTING')
    .sort((a, b) => (b.current_overall ?? b.players.overall) - (a.current_overall ?? a.players.overall))
  const displayEleven =
    starters.length >= 11
      ? starters.slice(0, 11)
      : [...players]
          .sort((a, b) => (b.current_overall ?? b.players.overall) - (a.current_overall ?? a.players.overall))
          .slice(0, 11)

  const coords = FORMATION_COORDS[tactics.formation]

  const handleSave = async () => {
    setIsSaving(true)
    const res = await saveTactics({ saveId, ...tactics })
    setIsSaving(false)
    if (res?.error) alert(res.error)
    else alert('Táticas salvas com sucesso!')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Shield className="h-7 w-7 text-primary" />
            Táticas & Instruções
          </h2>
          <p className="text-muted-foreground mt-1">
            Configure formação, estilo de jogo, pressão e cobradores oficiais.
          </p>
        </div>
        <Button onClick={handleSave} disabled={isSaving} size="lg" className="gap-2 font-bold">
          <Save className="h-4 w-4" />
          {isSaving ? 'Salvando...' : 'Salvar Táticas'}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Campo visual */}
        <Card className="lg:col-span-7 bg-card/50 border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Esquema Tático</CardTitle>
              <CardDescription>Visualização em campo dos 11 titulares</CardDescription>
            </div>
            <Badge variant="outline" className="text-base px-3 py-1 font-bold text-primary">
              {tactics.formation}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="relative w-full aspect-[4/5] max-h-[540px] rounded-xl overflow-hidden border-2 border-emerald-500/30 bg-gradient-to-b from-emerald-950/90 via-emerald-900/80 to-emerald-950/90 shadow-inner">
              {/* Linhas do campo */}
              <div className="absolute inset-4 border border-white/20 rounded-sm pointer-events-none" />
              <div className="absolute left-4 right-4 top-1/2 border-t border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 bottom-4 -translate-x-1/2 w-44 h-16 border border-b-0 border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 top-4 -translate-x-1/2 w-44 h-16 border border-t-0 border-white/20 pointer-events-none" />

              {coords.map((slot, idx) => {
                const player = displayEleven[idx]
                return (
                  <div
                    key={`${slot.label}-${idx}`}
                    style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
                  >
                    <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground font-black text-xs flex items-center justify-center shadow-lg border-2 border-white/80">
                      {player ? (player.current_overall ?? player.players.overall) : slot.label}
                    </div>
                    <div className="px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-semibold whitespace-nowrap max-w-[96px] truncate">
                      {player ? `${player.players.last_name}` : slot.label}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Instruções & Batedores */}
        <Card className="lg:col-span-5 bg-card/50 border-border">
          <CardHeader>
            <CardTitle>Instruções Coletivas</CardTitle>
            <CardDescription>Influenciam o comportamento da equipe</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Formação</Label>
              <select
                value={tactics.formation}
                onChange={(e) => setTactics({ ...tactics, formation: e.target.value as any })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="4-3-3">4-3-3</option>
                <option value="4-4-2">4-4-2</option>
                <option value="4-2-3-1">4-2-3-1</option>
                <option value="3-5-2">3-5-2</option>
                <option value="5-3-2">5-3-2</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>Mentalidade</Label>
              <select
                value={tactics.mentality}
                onChange={(e) => setTactics({ ...tactics, mentality: e.target.value as any })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="VERY_DEFENSIVE">Muito Defensiva</option>
                <option value="DEFENSIVE">Defensiva</option>
                <option value="BALANCED">Equilibrada</option>
                <option value="ATTACKING">Ofensiva</option>
                <option value="VERY_ATTACKING">Muito Ofensiva</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>Estilo de Jogo</Label>
              <select
                value={tactics.play_style}
                onChange={(e) => setTactics({ ...tactics, play_style: e.target.value as any })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="BALANCED">Equilibrado</option>
                <option value="POSSESSION">Posse de Bola</option>
                <option value="COUNTER">Contra-ataque</option>
                <option value="DIRECT">Jogo Direto</option>
                <option value="WING_PLAY">Pelos Lados</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Pressão</Label>
                <select
                  value={tactics.pressing}
                  onChange={(e) => setTactics({ ...tactics, pressing: e.target.value as any })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="LOW">Baixa</option>
                  <option value="MEDIUM">Média</option>
                  <option value="HIGH">Alta</option>
                  <option value="GEGENPRESS">Gegenpress</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Linha Defensiva</Label>
                <select
                  value={tactics.defensive_line}
                  onChange={(e) => setTactics({ ...tactics, defensive_line: e.target.value as any })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="DEEP">Recuada</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">Adiantada</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-border space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Liderança & Bolas Paradas
              </div>
              {[
                { key: 'captain_player_id', label: 'Capitão' },
                { key: 'penalty_taker_id', label: 'Batedor de Pênaltis' },
                { key: 'free_kick_taker_id', label: 'Batedor de Faltas' },
                { key: 'corner_taker_id', label: 'Batedor de Escanteios' },
              ].map((field) => (
                <div key={field.key} className="space-y-1">
                  <Label className="text-xs">{field.label}</Label>
                  <select
                    value={(tactics as any)[field.key] || ''}
                    onChange={(e) =>
                      setTactics({ ...tactics, [field.key]: e.target.value || null })
                    }
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs"
                  >
                    <option value="">Automático</option>
                    {players.map((p) => (
                      <option key={p.player_id} value={p.player_id}>
                        {p.players.first_name} {p.players.last_name} ({p.players.position})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
