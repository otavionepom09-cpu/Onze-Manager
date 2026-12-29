'use client'

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Crown, Sparkles } from 'lucide-react'
import { TrophyIllustration } from './TrophyIllustration'
import { ClubCrest } from './ClubCrest'
import { CountryFlag } from './CountryFlag'
import { ShareCareerButton } from './ShareCareerButton'

export interface ChampionCelebrationProps {
  open: boolean
  onClose: () => void
  teamName: string
  managerName: string
  competitionName: string
  competitionSlug?: string
  seasonYear: number
  isEarlyTitle?: boolean
  roundsLeft?: number
  countryCode?: string | null // se for Seleção, exibe bandeira; se clube, escudo
  summaryLine?: string
}

export function ChampionCelebrationModal({
  open,
  onClose,
  teamName,
  managerName,
  competitionName,
  competitionSlug = '',
  seasonYear,
  isEarlyTitle = false,
  roundsLeft = 0,
  countryCode,
  summaryLine,
}: ChampionCelebrationProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg border-amber-400/50 bg-gradient-to-b from-[#131109] via-[#0B111E] to-[#070B14] text-center overflow-hidden">
        <DialogHeader className="items-center space-y-2">
          <Badge className="bg-amber-400 text-slate-950 font-black uppercase tracking-[0.22em] px-4 py-1 text-[11px] shadow-lg shadow-amber-500/30">
            <Crown className="h-3.5 w-3.5 mr-1.5 inline" />
            {isEarlyTitle
              ? `CAMPEÃO ANTECIPADO (${roundsLeft} RODADAS DE ANTECEDÊNCIA)`
              : `CAMPEÃO OFICIAL • ${seasonYear}`}
          </Badge>
          <DialogTitle className="text-3xl sm:text-4xl font-black tracking-tight bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-300 bg-clip-text text-transparent pt-1">
            {teamName.toUpperCase()} CAMPEÃO!
          </DialogTitle>
        </DialogHeader>

        <div className="py-4 flex flex-col items-center gap-4">
          {/* Troféu Oficial + Escudo/Bandeira */}
          <div className="relative flex items-center justify-center">
            <div className="absolute -inset-6 rounded-full bg-amber-400/15 blur-2xl animate-pulse pointer-events-none" />
            <TrophyIllustration
              slug={competitionSlug}
              name={competitionName}
              className="w-28 h-28 relative z-10"
            />
            <div className="absolute -bottom-2 -right-3 z-20 p-1.5 rounded-full bg-[#070B14] border-2 border-amber-400/70 shadow-xl">
              {countryCode ? (
                <CountryFlag code={countryCode} className="w-8 h-6" />
              ) : (
                <ClubCrest name={teamName} size={32} />
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-lg font-extrabold text-white flex items-center justify-center gap-1.5">
              <Sparkles className="h-4 w-4 text-amber-400" />
              {competitionName} ({seasonYear})
            </div>
            <p className="text-xs text-slate-300 max-w-sm mx-auto">
              {summaryLine ||
                `Sob o comando de ${managerName}, o ${teamName} ergue a taça diante da torcida e eterniza o título na Galeria de Troféus!`}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 w-full">
            <ShareCareerButton
              clubName={teamName}
              managerName={managerName}
              seasonYear={seasonYear}
              titlesCount={1}
              customHeadline={`🏆 ${teamName.toUpperCase()} CAMPEÃO DA ${competitionName.toUpperCase()} (${seasonYear}) no ONZE MANAGER!`}
              variant="outline"
              size="default"
            />
            <Button
              type="button"
              onClick={onClose}
              className="font-black bg-amber-400 hover:bg-amber-300 text-slate-950 px-6"
            >
              Erguer a Taça!
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
