'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Crown } from 'lucide-react'
import { ChampionCelebrationModal } from '@/components/domain/ChampionCelebrationModal'

export interface ClinchedTitleInfo {
  key: string
  competitionName: string
  competitionSlug: string
  isEarlyTitle: boolean
  roundsLeft: number
  summaryLine: string
}

export function EarlyChampionBanner({
  saveId,
  clubName,
  managerName,
  seasonYear,
  clinched,
}: {
  saveId: string
  clubName: string
  managerName: string
  seasonYear: number
  clinched: ClinchedTitleInfo | null
}) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!clinched) return
    const storageKey = `onze_celebrated_${saveId}_${clinched.key}`
    try {
      if (!localStorage.getItem(storageKey)) {
        setOpen(true)
        localStorage.setItem(storageKey, '1')
      }
    } catch {
      setOpen(true)
    }
  }, [saveId, clinched])

  if (!clinched) return null

  return (
    <>
      <div className="mx-4 sm:mx-6 mt-4 p-4 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-emerald-500/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <div className="font-black text-sm text-amber-300 uppercase tracking-wider">
              {clinched.isEarlyTitle
                ? `🏆 ${clubName} CAMPEÃO ANTECIPADO (${clinched.roundsLeft} rodadas de antecedência)!`
                : `🏆 ${clubName} CAMPEÃO — ${clinched.competitionName} (${seasonYear})!`}
            </div>
            <p className="text-xs text-slate-200 mt-0.5">{clinched.summaryLine}</p>
          </div>
        </div>
        <Button
          size="sm"
          onClick={() => setOpen(true)}
          className="font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shrink-0"
        >
          Ver Taça &amp; Comemorar
        </Button>
      </div>

      <ChampionCelebrationModal
        open={open}
        onClose={() => setOpen(false)}
        teamName={clubName}
        managerName={managerName}
        competitionName={clinched.competitionName}
        competitionSlug={clinched.competitionSlug}
        seasonYear={seasonYear}
        isEarlyTitle={clinched.isEarlyTitle}
        roundsLeft={clinched.roundsLeft}
        summaryLine={clinched.summaryLine}
      />
    </>
  )
}
