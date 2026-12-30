'use client'

import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ArrowLeftRight, Eye, FileSignature, HeartPulse, MessageSquare, Save, Send, Shirt } from 'lucide-react'
import { ClubKit } from '@/components/domain/ClubKit'
import {
  loanOutPlayerAction,
  medicalTreatmentAction,
  recallLoanedPlayerAction,
  renewPlayerContract,
  talkToPlayer,
  updateSquadStatus,
} from './actions'
import {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_LABELS_PT,
  POSITION_LABELS_PT,
  type PlayerAttributesFM,
} from '@/lib/constants/football'
import { formatDateBR, formatMoneyFromEUR, type CurrencyCode } from '@/lib/formatters'
import { useToast } from '@/components/ui/ToastProvider'
import { useLocale } from '@/components/i18n/LocaleProvider'
import {
  getLocalizedPosition,
  getPositionOrder,
  getPositionSector,
  getSectorLabels,
  type PositionSector,
} from '@/lib/i18n/positions'
import { assignSquadJerseyNumbers } from '@/lib/constants/realJerseyNumbers'

interface Player {
  player_id: string
  current_overall?: number
  morale?: number
  fitness?: number
  players: {
    first_name: string
    last_name: string
    full_name?: string | null
    birth_date?: string | null
    is_fictional?: boolean | null
    position: string
    secondary_positions?: string[]
    overall: number
    potential: number
    age: number
    value: number
    wage: number
    contract_until?: string | null
    is_loan?: boolean | null
    loan_from_club_name?: string | null
    height_cm?: number | null
    weight_kg?: number | null
    preferred_foot?: string | null
    countries?: { name?: string | null; code?: string | null } | { name?: string | null; code?: string | null }[] | null
    player_attributes?: PlayerAttributesFM | PlayerAttributesFM[] | null
  }
  squad_status: 'STARTING' | 'BENCH' | 'RESERVE'
}

function getAttrColor(val: number) {
  if (val >= 16) return 'text-emerald-400 font-black'
  if (val >= 12) return 'text-primary font-bold'
  if (val >= 8) return 'text-foreground font-medium'
  return 'text-muted-foreground'
}

function getAttrValue(attrs: PlayerAttributesFM, key: keyof PlayerAttributesFM): number {
  const direct = attrs[key]
  if (typeof direct === 'number') return direct
  if (key === 'short_passing' || key === 'long_passing') return attrs.passing ?? 10
  if (key === 'ball_control') return attrs.first_touch ?? 10
  if (key === 'corners') return attrs.crossing ?? 10
  if (key === 'creativity') return attrs.vision ?? 10
  if (key === 'aggression') return attrs.tackling ?? 10
  if (key === 'consistency') return attrs.concentration ?? 10
  if (key === 'natural_fitness') return attrs.stamina ?? 10
  if (key.startsWith('gk_')) return attrs.goalkeeping ?? 2
  return 10
}

export function SquadManager({
  initialPlayers,
  loanedOutPlayers = [],
  saveId,
  clubName = 'Seu Clube',
  clubShortName = null,
  currency = 'EUR',
}: {
  initialPlayers: Player[]
  loanedOutPlayers?: any[]
  saveId: string
  clubName?: string
  clubShortName?: string | null
  currency?: CurrencyCode
}) {
  const { locale } = useLocale()
  const toast = useToast()
  const [players, setPlayers] = useState(initialPlayers)
  const [showKits, setShowKits] = useState(false)
  const [kitView, setKitView] = useState<'front' | 'back'>('front')
  const [sectorFilter, setSectorFilter] = useState<PositionSector>('ALL')
  const [sortBy, setSortBy] = useState<'POSITION' | 'OVERALL' | 'AGE' | 'STATUS'>('POSITION')
  const [loanedOut, setLoanedOut] = useState(loanedOutPlayers)
  const [isSaving, setIsSaving] = useState(false)
  const [renewingId, setRenewingId] = useState<string | null>(null)
  const [talking, setTalking] = useState(false)
  const [talkReply, setTalkReply] = useState<string | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null)
  const [compareOpen, setCompareOpen] = useState(false)
  const [compareA, setCompareA] = useState<string>(initialPlayers[0]?.player_id || '')
  const [compareB, setCompareB] = useState<string>(initialPlayers[1]?.player_id || initialPlayers[0]?.player_id || '')

  const jerseyMap = useMemo(
    () =>
      assignSquadJerseyNumbers(
        players.map((p) => ({
          id: p.player_id,
          first_name: p.players.first_name,
          last_name: p.players.last_name,
          full_name: p.players.full_name || undefined,
          position: p.players.position,
        }))
      ),
    [players]
  )

  const handleMedical = async (player: Player, mode: 'INTENSIVE' | 'RUSH_RETURN') => {
    setTalking(true)
    const res = await medicalTreatmentAction(saveId, player.player_id, mode)
    setTalking(false)
    if (res?.error) setTalkReply(`DM: ${res.error}`)
    else setTalkReply(`DM: ${res.message}`)
  }

  const handleLoanOut = async (player: Player) => {
    if (!confirm(`Emprestar ${player.players.first_name} ${player.players.last_name} para outro clube ganhar minutos e evoluir?`)) return
    setTalking(true)
    const res = await loanOutPlayerAction(saveId, player.player_id)
    setTalking(false)
    if (res?.error) setTalkReply(`Erro: ${res.error}`)
    else {
      toast.success(`Emprestado ao ${res.destClub} para ganhar minutos e evoluir!`, 'Empréstimo concluído')
      setPlayers((prev) => prev.filter((p) => p.player_id !== player.player_id))
      setSelectedPlayer(null)
    }
  }

  const handleRecall = async (playerId: string) => {
    setTalking(true)
    const res = await recallLoanedPlayerAction(saveId, playerId)
    setTalking(false)
    if (res?.error) toast.error(res.error, 'Erro ao chamar atleta')
    else {
      toast.success(`${res.playerName} retornou do empréstimo com +${res.gain} OVR de evolução!`, 'Retorno de empréstimo')
      setLoanedOut((prev) => prev.filter((p) => p.player_id !== playerId))
    }
  }

  const handleTalk = async (player: Player, tone: 'PRAISE' | 'DEMAND' | 'ASSURE') => {
    setTalking(true)
    setTalkReply(null)
    const res = await talkToPlayer(saveId, player.player_id, tone)
    setTalking(false)
    if (res?.error) {
      setTalkReply(`Erro: ${res.error}`)
      return
    }
    if (res?.morale !== undefined) {
      setPlayers((prev) =>
        prev.map((p) => (p.player_id === player.player_id ? { ...p, morale: res.morale } : p))
      )
      setSelectedPlayer((prev) => (prev ? { ...prev, morale: res.morale } : null))
    }
    setTalkReply(res?.reply || 'Conversa registrada.')
  }

  const handleRenew = async (player: Player) => {
    setRenewingId(player.player_id)
    const res = await renewPlayerContract(saveId, player.player_id)
    setRenewingId(null)
    if (res?.error) toast.error(res.error, 'Erro na renovação')
    else toast.success(`Contrato renovado até ${res.until}! Moral do atleta subiu para 100%.`, 'Contrato renovado')
  }

  const handleStatusChange = (playerId: string, newStatus: string) => {
    setPlayers((prev) =>
      prev.map((p) => (p.player_id === playerId ? { ...p, squad_status: newStatus as any } : p))
    )
  }

  const handleSave = async () => {
    setIsSaving(true)
    const updates = players.map((p) => ({
      player_id: p.player_id,
      status: p.squad_status,
    }))
    const res = await updateSquadStatus(saveId, updates)
    setIsSaving(false)
    if (res?.error) toast.error(res.error, 'Erro ao salvar escalação')
    else toast.success('Escalação salva e sincronizada com o elenco!', 'Elenco salvo')
  }

  const startingCount = players.filter((p) => p.squad_status === 'STARTING').length
  const benchCount = players.filter((p) => p.squad_status === 'BENCH').length

  const getStatusColor = (status: string) => {
    if (status === 'STARTING') return 'bg-green-500/10 text-green-500 border-green-500/20'
    if (status === 'BENCH') return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20'
    return 'bg-secondary text-secondary-foreground'
  }

  const getPositionColor = (pos: string) => {
    if (pos === 'GK') return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50'
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos))
      return 'bg-blue-500/20 text-blue-500 border-blue-500/50'
    if (['DM', 'CM', 'RM', 'LM', 'AM'].includes(pos))
      return 'bg-green-500/20 text-green-500 border-green-500/50'
    if (['ST', 'CF', 'RW', 'LW'].includes(pos)) return 'bg-red-500/20 text-red-500 border-red-500/50'
    return 'bg-secondary text-secondary-foreground'
  }

  const selectedAttrs: PlayerAttributesFM | null = selectedPlayer?.players.player_attributes
    ? Array.isArray(selectedPlayer.players.player_attributes)
      ? selectedPlayer.players.player_attributes[0] || null
      : selectedPlayer.players.player_attributes
    : null

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">Elenco</h2>
          <p className="text-muted-foreground mt-1">
            Gerencie titulares ({startingCount}/11), banco ({benchCount}/7) e consulte os atributos 1–20.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={showKits ? 'default' : 'outline'}
            size="lg"
            onClick={() => setShowKits((v) => !v)}
            className="gap-2 font-bold"
          >
            <Shirt className="h-4 w-4" />
            {showKits ? 'Ocultar Uniformes' : 'Uniformes Reais'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => setCompareOpen(true)}
            className="gap-2 font-bold"
          >
            <ArrowLeftRight className="h-4 w-4 text-primary" />
            Comparar Atletas
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || startingCount !== 11}
            size="lg"
            className="gap-2 font-bold shadow-lg shadow-primary/20"
          >
            <Save className="h-5 w-5" />
            {isSaving ? 'Salvando...' : 'Salvar Escalação'}
          </Button>
        </div>
      </div>

      {showKits && (() => {
        const star = [...players].sort(
          (a, b) => (b.current_overall || b.players.overall) - (a.current_overall || a.players.overall)
        )[0]
        const gk = players.find((p) => p.players.position === 'GK')
        const starNum = star ? jerseyMap[star.player_id] ?? 10 : 10
        const starLast = star ? star.players.last_name || star.players.first_name : clubName
        const gkNum = gk ? jerseyMap[gk.player_id] ?? 1 : 1
        const gkLast = gk ? gk.players.last_name || gk.players.first_name : 'Goleiro'
        return (
          <Card className="bg-gradient-to-br from-card/80 via-card/50 to-primary/10 border-primary/25 shadow-xl">
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Shirt className="h-5 w-5 text-primary" />
                  Uniformes Oficiais — {clubName}
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Mantos oficiais Titular, Reserva e Goleiro com escudo e numeração real do elenco.
                </p>
              </div>
              <div className="flex items-center gap-1 bg-background/60 p-1 rounded-lg border border-border w-fit">
                <Button
                  type="button"
                  size="sm"
                  variant={kitView === 'front' ? 'default' : 'ghost'}
                  onClick={() => setKitView('front')}
                  className="h-7 text-xs font-bold"
                >
                  Frente
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={kitView === 'back' ? 'default' : 'ghost'}
                  onClick={() => setKitView('back')}
                  className="h-7 text-xs font-bold"
                >
                  Costas (Nome &amp; #)
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-4 justify-items-center py-4">
              <ClubKit
                clubName={clubName}
                clubShortName={clubShortName}
                variant="home"
                view={kitView}
                jerseyNumber={starNum}
                playerName={starLast}
                size={132}
              />
              <ClubKit
                clubName={clubName}
                clubShortName={clubShortName}
                variant="away"
                view={kitView}
                jerseyNumber={starNum}
                playerName={starLast}
                size={132}
              />
              <ClubKit
                clubName={clubName}
                clubShortName={clubShortName}
                variant="gk"
                view={kitView}
                jerseyNumber={gkNum}
                playerName={gkLast}
                size={132}
              />
            </CardContent>
          </Card>
        )
      })()}

      {startingCount !== 11 && (
        <div className="bg-destructive/15 text-destructive text-sm p-4 rounded-md border border-destructive/20 font-medium">
          Atenção: Você precisa de exatamente 11 titulares selecionados. (Atual: {startingCount})
        </div>
      )}

      <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl">
        <CardHeader className="border-b border-white/5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle>Jogadores do Clube ({players.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {getSectorLabels(locale).map((sec) => (
                <Button
                  key={sec.id}
                  type="button"
                  size="sm"
                  variant={sectorFilter === sec.id ? 'default' : 'outline'}
                  onClick={() => setSectorFilter(sec.id)}
                  className="h-7 text-xs px-2.5"
                >
                  {sec.label}
                </Button>
              ))}
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="h-7 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="POSITION">Ordenar: Posição (GOL → ATA)</option>
              <option value="OVERALL">Ordenar: Overall</option>
              <option value="STATUS">Ordenar: Titulares primeiro</option>
              <option value="AGE">Ordenar: Idade</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="relative w-full overflow-auto max-h-[65vh]">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b bg-muted/20 sticky top-0 z-10 backdrop-blur-xl">
                <tr className="border-b border-white/5 transition-colors">
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[100px]">Status</th>
                  <th className="h-12 px-3 text-center align-middle font-medium text-muted-foreground w-[52px]">#</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[80px]">Pos</th>
                  <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Nome</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[70px]">Idade</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[80px]">Cond.</th>
                  <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground w-[90px]">Overall</th>
                  <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground w-[180px]">Função</th>
                  <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground w-[70px]">Ficha</th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child]:border-0">
                {[...players]
                  .filter((p) => sectorFilter === 'ALL' || getPositionSector(p.players.position) === sectorFilter)
                  .sort((a, b) => {
                    if (sortBy === 'POSITION') {
                      const diff = getPositionOrder(a.players.position) - getPositionOrder(b.players.position)
                      if (diff !== 0) return diff
                      return (b.current_overall || b.players.overall) - (a.current_overall || a.players.overall)
                    }
                    if (sortBy === 'AGE') return a.players.age - b.players.age
                    if (sortBy === 'STATUS') {
                      const rank = (s: string) => (s === 'STARTING' ? 0 : s === 'BENCH' ? 1 : 2)
                      const diff = rank(a.squad_status) - rank(b.squad_status)
                      if (diff !== 0) return diff
                    }
                    return (b.current_overall || b.players.overall) - (a.current_overall || a.players.overall)
                  })
                  .map((player) => (
                    <tr key={player.player_id} className="border-b border-white/5 transition-colors hover:bg-white/5">
                      <td className="p-4 align-middle">
                        <Badge variant="outline" className={`${getStatusColor(player.squad_status)} shadow-sm`}>
                          {player.squad_status === 'STARTING' ? 'Titular' : player.squad_status === 'BENCH' ? 'Banco' : 'Reserva'}
                        </Badge>
                      </td>
                      <td className="px-3 py-4 align-middle text-center">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-white/5 border border-white/10 font-mono text-xs font-black text-foreground">
                          {jerseyMap[player.player_id] ?? '—'}
                        </span>
                      </td>
                      <td className="p-4 align-middle text-center font-medium">
                        <Badge
                          variant="outline"
                          title={POSITION_LABELS_PT[player.players.position] || player.players.position}
                          className={`${getPositionColor(player.players.position)} w-12 justify-center font-black`}
                        >
                          {getLocalizedPosition(player.players.position, locale)}
                        </Badge>
                      </td>
                      <td className="p-4 align-middle font-medium text-foreground">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{player.players.first_name} {player.players.last_name}</span>
                          {player.players.is_loan && (
                            <Badge
                              variant="outline"
                              title={player.players.loan_from_club_name ? `Emprestado por ${player.players.loan_from_club_name}` : 'Jogador emprestado'}
                              className="text-[10px] px-1.5 py-0 border-sky-400/50 text-sky-300 bg-sky-500/10"
                            >
                              Empréstimo
                            </Badge>
                          )}
                          {player.players.contract_until && player.players.contract_until <= '2026-12-31' && (
                            <Badge
                              variant="outline"
                              title={`Contrato vence em ${formatDateBR(player.players.contract_until)}`}
                              className="text-[10px] px-1.5 py-0 border-amber-400/50 text-amber-300 bg-amber-500/10"
                            >
                              Fim de Contrato
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="p-4 align-middle text-center">{player.players.age}</td>
                      <td className="p-4 align-middle text-center text-xs text-muted-foreground">
                        {player.fitness ?? 100}%
                      </td>
                      <td className="p-4 align-middle text-center">
                        <span className="font-bold text-primary text-lg">
                          {player.current_overall || player.players.overall}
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
                      <td className="p-4 align-middle text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelectedPlayer(player)}
                          title="Ver atributos 1–20"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {loanedOut.length > 0 && (
        <Card className="bg-card/40 border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Emprestados para Evoluir ({loanedOut.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loanedOut.map((lp: any) => {
              const pObj = Array.isArray(lp.players) ? lp.players[0] : lp.players
              const cObj = Array.isArray(lp.clubs) ? lp.clubs[0] : lp.clubs
              return (
                <div key={lp.player_id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-background/40 text-xs">
                  <div>
                    <span className="font-bold">[{getLocalizedPosition(pObj?.position || '', locale)}] {pObj?.first_name} {pObj?.last_name}</span>
                    <span className="text-muted-foreground ml-2">
                      Emprestado ao {cObj?.name || 'Clube'} • OVR {lp.current_overall}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={talking}
                    onClick={() => handleRecall(lp.player_id)}
                    className="h-7 text-xs font-bold"
                  >
                    Chamar de Volta (+OVR)
                  </Button>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Modal de Ficha FM (Atributos 1-20) */}
      <Dialog open={!!selectedPlayer} onOpenChange={(open) => !open && setSelectedPlayer(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          {selectedPlayer && (
            <>
              <DialogHeader>
                <DialogTitle className="text-2xl flex flex-wrap items-center gap-2.5">
                  <Badge variant="outline" className={getPositionColor(selectedPlayer.players.position)}>
                    {getLocalizedPosition(selectedPlayer.players.position, locale)}
                  </Badge>
                  <span>
                    {selectedPlayer.players.full_name || `${selectedPlayer.players.first_name} ${selectedPlayer.players.last_name}`}
                  </span>
                  {selectedPlayer.players.is_fictional === false && (
                    <Badge variant="outline" className="text-[10px] border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                      Base Real Verificada
                    </Badge>
                  )}
                </DialogTitle>
                <DialogDescription>
                  {POSITION_LABELS_PT[selectedPlayer.players.position] || selectedPlayer.players.position}
                  {(() => {
                    const c = Array.isArray(selectedPlayer.players.countries)
                      ? selectedPlayer.players.countries[0]
                      : selectedPlayer.players.countries
                    return c?.name ? ` • ${c.name}` : ''
                  })()} •{' '}
                  {selectedPlayer.players.age} anos
                  {selectedPlayer.players.birth_date ? ` (${formatDateBR(selectedPlayer.players.birth_date)})` : ''} • OVR {selectedPlayer.current_overall || selectedPlayer.players.overall} (Pot. {selectedPlayer.players.potential})
                  {selectedPlayer.players.height_cm ? ` • ${selectedPlayer.players.height_cm} cm` : ''} •{' '}
                  Pé:{' '}
                  {selectedPlayer.players.preferred_foot === 'LEFT'
                    ? 'Esquerdo'
                    : selectedPlayer.players.preferred_foot === 'BOTH'
                    ? 'Ambidestro'
                    : selectedPlayer.players.preferred_foot === 'RIGHT'
                    ? 'Direito'
                    : 'Desconhecido'}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg bg-muted/30 text-xs">
                <div>
                  <span className="text-muted-foreground block">Valor</span>
                  <span className="font-bold">{formatMoneyFromEUR(selectedPlayer.players.value, currency)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Salário/mês</span>
                  <span className="font-bold">{formatMoneyFromEUR(selectedPlayer.players.wage, currency)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Contrato até</span>
                  <span className="font-bold">{formatDateBR(selectedPlayer.players.contract_until)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Moral / Cond.</span>
                  <span className="font-bold">{selectedPlayer.morale ?? 100}% / {selectedPlayer.fitness ?? 100}%</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={talking}
                    onClick={() => handleTalk(selectedPlayer, 'PRAISE')}
                    className="gap-1 text-xs"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
                    Elogiar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={talking}
                    onClick={() => handleTalk(selectedPlayer, 'DEMAND')}
                    className="gap-1 text-xs"
                  >
                    Cobrar Foco
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={talking}
                    onClick={() => handleTalk(selectedPlayer, 'ASSURE')}
                    className="gap-1 text-xs"
                  >
                    Garantir Vaga
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={talking}
                    onClick={() => handleMedical(selectedPlayer, 'INTENSIVE')}
                    className="gap-1 text-xs"
                  >
                    <HeartPulse className="h-3.5 w-3.5 text-rose-400" />
                    DM Intensivo
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={talking}
                    onClick={() => handleLoanOut(selectedPlayer)}
                    className="gap-1 text-xs"
                  >
                    <Send className="h-3.5 w-3.5 text-primary" />
                    Emprestar p/ Evoluir
                  </Button>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={renewingId === selectedPlayer.player_id}
                  onClick={() => handleRenew(selectedPlayer)}
                  className="gap-1.5"
                >
                  <FileSignature className="h-3.5 w-3.5 text-primary" />
                  {renewingId === selectedPlayer.player_id
                    ? 'Renovando...'
                    : 'Renovar Contrato (+2 anos)'}
                </Button>
              </div>
              {talkReply && (
                <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/25 text-xs text-foreground">
                  {talkReply}
                </div>
              )}

              {selectedAttrs ? (
                <div className="grid gap-4 md:grid-cols-3 pt-2">
                  {selectedPlayer.players.position === 'GK' ? (
                    <div className="space-y-2 p-3 rounded-lg border border-yellow-500/30 bg-yellow-500/5">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-yellow-500">Goleiro (8)</h4>
                      {ATTRIBUTE_GROUPS.goalkeeping.map((key) => {
                        const val = getAttrValue(selectedAttrs, key)
                        return (
                          <div key={key} className="flex justify-between text-xs">
                            <span className="text-muted-foreground">{ATTRIBUTE_LABELS_PT[key]}</span>
                            <span className={getAttrColor(val)}>{val}</span>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2 p-3 rounded-lg border border-border">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-primary">Técnicos (14)</h4>
                      {ATTRIBUTE_GROUPS.technical.map((key) => {
                        const val = getAttrValue(selectedAttrs, key)
                        return (
                          <div key={key} className="flex justify-between text-xs">
                            <span className="text-muted-foreground">{ATTRIBUTE_LABELS_PT[key]}</span>
                            <span className={getAttrColor(val)}>{val}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <div className="space-y-2 p-3 rounded-lg border border-border">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-primary">Mentais (12)</h4>
                    {ATTRIBUTE_GROUPS.mental.map((key) => {
                      const val = getAttrValue(selectedAttrs, key)
                      return (
                        <div key={key} className="flex justify-between text-xs">
                          <span className="text-muted-foreground">{ATTRIBUTE_LABELS_PT[key]}</span>
                          <span className={getAttrColor(val)}>{val}</span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="space-y-2 p-3 rounded-lg border border-border">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-primary">Físicos (8)</h4>
                    {ATTRIBUTE_GROUPS.physical.map((key) => {
                      const val = getAttrValue(selectedAttrs, key)
                      return (
                        <div key={key} className="flex justify-between text-xs">
                          <span className="text-muted-foreground">{ATTRIBUTE_LABELS_PT[key]}</span>
                          <span className={getAttrColor(val)}>{val}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Atributos detalhados indisponíveis para este atleta.</p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Comparador de Jogadores (Scout Pro) */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-primary" />
              Comparador de Atletas (Scout Pro)
            </DialogTitle>
            <DialogDescription>
              Compare atributos-chave (1–20), Overall, Potencial e Valor lado a lado.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3">
            <select
              value={compareA}
              onChange={(e) => setCompareA(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-xs"
            >
              {players.map((p) => (
                <option key={p.player_id} value={p.player_id}>
                  [{getLocalizedPosition(p.players.position, locale)}] {p.players.first_name} {p.players.last_name} ({p.current_overall || p.players.overall})
                </option>
              ))}
            </select>
            <select
              value={compareB}
              onChange={(e) => setCompareB(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-xs"
            >
              {players.map((p) => (
                <option key={p.player_id} value={p.player_id}>
                  [{getLocalizedPosition(p.players.position, locale)}] {p.players.first_name} {p.players.last_name} ({p.current_overall || p.players.overall})
                </option>
              ))}
            </select>
          </div>

          {(() => {
            const pA = players.find((p) => p.player_id === compareA)
            const pB = players.find((p) => p.player_id === compareB)
            if (!pA || !pB) return null
            const aA: any = Array.isArray(pA.players.player_attributes)
              ? pA.players.player_attributes[0]
              : pA.players.player_attributes
            const aB: any = Array.isArray(pB.players.player_attributes)
              ? pB.players.player_attributes[0]
              : pB.players.player_attributes
            const avg = (obj: any, keys: string[]) =>
              obj ? Math.round((keys.reduce((s, k) => s + Number(obj[k] ?? 10), 0) / keys.length) * 10) / 10 : 10
            const rows = [
              { label: 'Overall', vA: pA.current_overall || pA.players.overall, vB: pB.current_overall || pB.players.overall },
              { label: 'Potencial', vA: pA.players.potential, vB: pB.players.potential },
              { label: 'Ataque / Finalização', vA: avg(aA, ['finishing', 'composure', 'anticipation']), vB: avg(aB, ['finishing', 'composure', 'anticipation']) },
              { label: 'Passe / Técnica', vA: avg(aA, ['short_passing', 'technique', 'first_touch']), vB: avg(aB, ['short_passing', 'technique', 'first_touch']) },
              { label: 'Defesa / Marcação', vA: avg(aA, ['marking', 'tackling', 'positioning']), vB: avg(aB, ['marking', 'tackling', 'positioning']) },
              { label: 'Velocidade / Físico', vA: avg(aA, ['pace', 'acceleration', 'stamina', 'strength']), vB: avg(aB, ['pace', 'acceleration', 'stamina', 'strength']) },
            ]
            return (
              <div className="space-y-2.5 pt-2">
                {rows.map((r) => (
                  <div key={r.label} className="grid grid-cols-3 items-center text-xs p-2 rounded-lg bg-muted/30">
                    <span className={`font-black text-left ${r.vA > r.vB ? 'text-emerald-400' : ''}`}>{r.vA}</span>
                    <span className="text-center text-muted-foreground font-medium">{r.label}</span>
                    <span className={`font-black text-right ${r.vB > r.vA ? 'text-emerald-400' : ''}`}>{r.vB}</span>
                  </div>
                ))}
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
