'use client'

import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Crown, Sparkles } from 'lucide-react'
import { TrophyIllustration } from './TrophyIllustration'
import { ClubCrest } from './ClubCrest'
import { ShareCareerButton } from './ShareCareerButton'

export interface SeasonAwardRow {
  season_year: number
  award_type: string
  winner_name: string
  club_name?: string | null
  metric_label?: string | null
}

export function BallonDorModal({
  saveId,
  managerName,
  awards,
  showReplayButton = false,
}: {
  saveId: string
  managerName: string
  awards: SeasonAwardRow[]
  showReplayButton?: boolean
}) {
  const latestYear = awards.length > 0 ? Math.max(...awards.map((a) => Number(a.season_year))) : 0
  const yearAwards = awards.filter((a) => Number(a.season_year) === latestYear)
  const ballonWinner = yearAwards.find((a) => a.award_type === 'BALLON_DOR')

  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!ballonWinner || !latestYear) return
    const key = `onze_ballon_dor_seen_${saveId}_${latestYear}`
    try {
      if (!localStorage.getItem(key)) {
        setOpen(true)
        localStorage.setItem(key, '1')
      }
    } catch {
      // ignore
    }
  }, [saveId, latestYear, ballonWinner])

  if (!ballonWinner) return null

  const euroSeason = `${latestYear - 1}/${String(latestYear).slice(-2)}`
  const otherLabels: Record<string, string> = {
    TOP_SCORER: '⚽ Chuteira de Ouro',
    GOLDEN_GLOVE: '🧤 Troféu Yashin',
    YOUNG_PLAYER: '🌟 Troféu Kopa Sub-21',
    BEST_MANAGER: '👔 Técnico do Ano',
  }
  const otherAwards = yearAwards.filter((a) => a.award_type !== 'BALLON_DOR')

  return (
    <>
      {showReplayButton && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setOpen(true)}
          className="border-amber-400/50 text-amber-300 hover:bg-amber-500/15 text-xs font-bold gap-1.5"
        >
          <Crown className="h-3.5 w-3.5" /> Rever Cerimônia {euroSeason}
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg border-amber-400/55 bg-gradient-to-b from-[#171206] via-[#0B101C] to-[#060A12] text-center overflow-hidden">
          <DialogHeader className="items-center space-y-2">
            <Badge className="bg-amber-400 text-slate-950 font-black uppercase tracking-[0.22em] px-4 py-1 text-[10px] shadow-lg shadow-amber-500/30">
              <Sparkles className="h-3 w-3 mr-1.5 inline" />
              NOITE DA BOLA DE OURO • TEMPORADA {euroSeason}
            </Badge>
            <DialogTitle className="text-2xl sm:text-3xl font-black tracking-tight bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-300 bg-clip-text text-transparent pt-1">
              {ballonWinner.winner_name.toUpperCase()}
            </DialogTitle>
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-200">
              {ballonWinner.club_name && <ClubCrest name={ballonWinner.club_name} size={22} />}
              <span>{ballonWinner.club_name || 'Futebol Europeu'}</span>
            </div>
          </DialogHeader>

          <div className="py-3 flex flex-col items-center gap-4">
            <div className="relative flex items-center justify-center">
              <div className="absolute -inset-6 rounded-full bg-amber-400/20 blur-2xl animate-pulse pointer-events-none" />
              <TrophyIllustration slug="ballon-dor" name="Bola de Ouro" className="w-24 h-24 relative z-10" />
            </div>

            <p className="text-xs italic text-amber-100/90 max-w-sm">
              &ldquo;O envelope se abriu e o teatro silenciou. O planeta aplaude o Melhor Jogador do Mundo da temporada {euroSeason}!&rdquo;
            </p>

            {otherAwards.length > 0 && (
              <div className="w-full grid grid-cols-2 gap-2 text-left">
                {otherAwards.map((aw) => (
                  <div
                    key={aw.award_type}
                    className="p-2.5 rounded-xl border border-white/10 bg-white/[0.03]"
                  >
                    <div className="text-[10px] font-bold text-amber-300">
                      {otherLabels[aw.award_type] || aw.award_type}
                    </div>
                    <div className="text-xs font-black text-white truncate">{aw.winner_name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{aw.club_name || '—'}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 w-full">
              <ShareCareerButton
                clubName={ballonWinner.club_name || 'Onze Manager'}
                managerName={managerName}
                seasonYear={latestYear}
                customHeadline={`🏆 NOITE DA BOLA DE OURO (${euroSeason}) no ONZE MANAGER: ${ballonWinner.winner_name} (${ballonWinner.club_name}) eleito o Melhor do Mundo!`}
                variant="outline"
                size="default"
              />
              <Button
                type="button"
                onClick={() => setOpen(false)}
                className="font-black bg-amber-400 hover:bg-amber-300 text-slate-950 px-6"
              >
                Aplaudir &amp; Continuar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
