'use client'

import { useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { ArrowRight, CheckCircle2, Compass, Play, Sparkles, X } from 'lucide-react'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition, getPositionOrder } from '@/lib/i18n/positions'
import {
  getPositionAffinity,
  POSITION_NAMES_PT,
  RETRAINABLE_POSITIONS,
  type PositionTrainingEntry,
} from '@/lib/game/positionTraining'
import { cancelPositionTrainingAction, startPositionTrainingAction } from './actions'
import { useToast } from '@/components/ui/ToastProvider'

interface SquadPlayerOption {
  player_id: string
  current_overall?: number
  players: {
    first_name: string
    last_name: string
    position: string
    secondary_positions?: string[]
    overall: number
    age: number
  }
}

export function PositionTrainingPanel({
  saveId,
  players,
  initialTraining,
  initialLearned,
  assistantLevel = 1,
}: {
  saveId: string
  players: SquadPlayerOption[]
  initialTraining: Record<string, PositionTrainingEntry>
  initialLearned: Record<string, string[]>
  assistantLevel?: number
}) {
  const { locale } = useLocale()
  const toast = useToast()

  // Apenas jogadores de linha (goleiro não muda de posição de linha)
  const outfieldPlayers = useMemo(
    () =>
      players
        .filter((p) => p.players.position !== 'GK')
        .sort((a, b) => {
          const posDiff = getPositionOrder(a.players.position) - getPositionOrder(b.players.position)
          if (posDiff !== 0) return posDiff
          return (b.current_overall ?? b.players.overall) - (a.current_overall ?? a.players.overall)
        }),
    [players]
  )

  const [trainingMap, setTrainingMap] = useState<Record<string, PositionTrainingEntry>>(initialTraining)
  const [learnedMap] = useState<Record<string, string[]>>(initialLearned)
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(outfieldPlayers[0]?.player_id || '')
  const [targetPos, setTargetPos] = useState<string>('RM')
  const [busy, setBusy] = useState(false)

  const playerById = useMemo(
    () => new Map(players.map((p) => [p.player_id, p])),
    [players]
  )

  const selectedPlayer = playerById.get(selectedPlayerId)

  // Posições disponíveis para o atleta selecionado (exclui posição atual e já aprendidas)
  const availableTargets = useMemo(() => {
    if (!selectedPlayer) return [...RETRAINABLE_POSITIONS]
    const known = new Set<string>([
      selectedPlayer.players.position,
      ...(selectedPlayer.players.secondary_positions || []),
      ...(learnedMap[selectedPlayer.player_id] || []),
    ])
    return RETRAINABLE_POSITIONS.filter((pos) => !known.has(pos))
  }, [selectedPlayer, learnedMap])

  const effectiveTarget = availableTargets.includes(targetPos as any)
    ? targetPos
    : availableTargets[0] || 'CM'

  const affinity = selectedPlayer
    ? getPositionAffinity(selectedPlayer.players.position, effectiveTarget)
    : null

  const activeList = useMemo(
    () =>
      Object.entries(trainingMap)
        .map(([playerId, entry]) => ({
          playerId,
          entry,
          player: playerById.get(playerId),
        }))
        .filter((x) => !!x.player),
    [trainingMap, playerById]
  )

  const learnedList = useMemo(
    () =>
      Object.entries(learnedMap)
        .filter(([, positions]) => positions && positions.length > 0)
        .map(([playerId, positions]) => ({
          playerId,
          positions,
          player: playerById.get(playerId),
        }))
        .filter((x) => !!x.player),
    [learnedMap, playerById]
  )

  const handleStart = async () => {
    if (!selectedPlayer || !effectiveTarget) return
    setBusy(true)
    const res = await startPositionTrainingAction(saveId, selectedPlayer.player_id, effectiveTarget)
    setBusy(false)
    if (res?.error) {
      toast.error(res.error, 'Treino Posicional')
      return
    }
    setTrainingMap((prev) => ({
      ...prev,
      [selectedPlayer.player_id]: {
        targetPosition: effectiveTarget,
        progress: 0,
        startedDate: new Date().toISOString().slice(0, 10),
      },
    }))
    toast.success(
      `${selectedPlayer.players.first_name} ${selectedPlayer.players.last_name} iniciou adaptação para ${POSITION_NAMES_PT[effectiveTarget] || effectiveTarget}!`,
      'Treino de Nova Função'
    )
  }

  const handleCancel = async (playerId: string) => {
    setBusy(true)
    const res = await cancelPositionTrainingAction(saveId, playerId)
    setBusy(false)
    if (res?.error) {
      toast.error(res.error, 'Treino Posicional')
      return
    }
    setTrainingMap((prev) => {
      const next = { ...prev }
      delete next[playerId]
      return next
    })
    toast.info('Treino de nova posição cancelado.', 'CT')
  }

  return (
    <Card className="bg-card/50 border-border">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Compass className="h-5 w-5 text-primary" />
              Treino de Nova Posição / Função
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Adapte atletas para novas funções no campo (ex: Ponta-Direita → Meia-Direita ou Atacante, Lateral → Meia). Quando chegar a 100%, a posição é liberada automaticamente nas Táticas!
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-[11px] shrink-0 w-fit border-primary/40 text-primary">
            Auxiliar {assistantLevel}★ • Velocidade {Math.round((1 + (assistantLevel - 1) * 0.14) * 100)}%
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Formulário para iniciar novo treino posicional */}
        <div className="grid gap-3 md:grid-cols-12 items-end p-3.5 rounded-xl bg-background/50 border border-border">
          <div className="md:col-span-5 space-y-1">
            <Label className="text-xs">Atleta do Elenco</Label>
            <select
              value={selectedPlayerId}
              onChange={(e) => setSelectedPlayerId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              {outfieldPlayers.map((p) => {
                const learned = learnedMap[p.player_id] || []
                const extra = learned.length > 0 ? ` (+${learned.map((l) => getLocalizedPosition(l, locale)).join('/')})` : ''
                return (
                  <option key={p.player_id} value={p.player_id}>
                    [{getLocalizedPosition(p.players.position, locale)}] {p.players.first_name} {p.players.last_name} ({p.players.age}a • OVR {p.current_overall ?? p.players.overall}){extra}
                  </option>
                )
              })}
            </select>
          </div>

          <div className="md:col-span-4 space-y-1">
            <Label className="text-xs">Nova Função Alvo</Label>
            <select
              value={effectiveTarget}
              onChange={(e) => setTargetPos(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              {availableTargets.map((pos) => (
                <option key={pos} value={pos}>
                  {getLocalizedPosition(pos, locale)} — {POSITION_NAMES_PT[pos] || pos}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <Button
              type="button"
              onClick={handleStart}
              disabled={busy || !selectedPlayer || availableTargets.length === 0}
              className="w-full h-9 gap-1.5 text-xs font-bold"
            >
              <Play className="h-3.5 w-3.5" />
              Iniciar Adaptação
            </Button>
          </div>

          {selectedPlayer && affinity && (
            <div className="md:col-span-12 flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground">
                {getLocalizedPosition(selectedPlayer.players.position, locale)}
              </span>
              <ArrowRight className="h-3 w-3 text-primary" />
              <span className="font-semibold text-primary">
                {getLocalizedPosition(effectiveTarget, locale)} ({POSITION_NAMES_PT[effectiveTarget]})
              </span>
              <span>•</span>
              <span>
                Afinidade:{' '}
                <strong
                  className={
                    affinity.level === 'HIGH'
                      ? 'text-emerald-400'
                      : affinity.level === 'MEDIUM'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }
                >
                  {affinity.label}
                </strong>
              </span>
              <span>•</span>
              <span>Jovens (≤22 anos) aprendem 25% mais rápido.</span>
            </div>
          )}
        </div>

        {/* Lista de atletas atualmente em adaptação */}
        {activeList.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Em Adaptação no CT ({activeList.length})
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              {activeList.map(({ playerId, entry, player }) => {
                if (!player) return null
                const pct = Math.min(100, Math.round(entry.progress))
                return (
                  <div
                    key={playerId}
                    className="p-3 rounded-xl border border-primary/25 bg-primary/5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-xs truncate">
                          {player.players.first_name} {player.players.last_name}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            {getLocalizedPosition(player.players.position, locale)}
                          </Badge>
                          <ArrowRight className="h-3 w-3 text-primary" />
                          <Badge className="text-[10px] px-1.5 py-0 bg-primary/20 text-primary border border-primary/40">
                            {getLocalizedPosition(entry.targetPosition, locale)}
                          </Badge>
                          <span>({POSITION_NAMES_PT[entry.targetPosition] || entry.targetPosition})</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-black text-primary">{pct}%</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCancel(playerId)}
                          title="Cancelar treino posicional"
                          className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-background/80 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-primary transition-all duration-500"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Posições já aprendidas neste save */}
        {learnedList.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Novas Funções Dominadas ({learnedList.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {learnedList.map(({ playerId, positions, player }) => {
                if (!player) return null
                return (
                  <div
                    key={playerId}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs"
                  >
                    <span className="font-bold">
                      {player.players.first_name} {player.players.last_name}
                    </span>
                    <span className="text-muted-foreground">→</span>
                    {positions.map((pos) => (
                      <Badge
                        key={pos}
                        variant="outline"
                        className="text-[10px] border-emerald-400/50 text-emerald-300 bg-emerald-500/15"
                      >
                        {getLocalizedPosition(pos, locale)}
                      </Badge>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
