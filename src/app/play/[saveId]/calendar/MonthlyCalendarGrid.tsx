'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ClubCrest } from '@/components/domain/ClubCrest'

export interface CalendarMatchItem {
  id: string
  match_date: string
  played: boolean
  home_team_id: string
  away_team_id: string
  home_score: number | null
  away_score: number | null
  competitionName: string
  homeName: string
  awayName: string
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function getCompBadgeStyle(compName: string): { label: string; bg: string; border: string; dot: string } {
  const n = (compName || '').toLowerCase()
  if (n.includes('mundial') || n.includes('intercontinental')) {
    return { label: 'Mundial', bg: 'bg-amber-500/15', border: 'border-amber-400/50', dot: 'bg-amber-400' }
  }
  if (n.includes('libertadores') || n.includes('champions') || n.includes('sul-americana') || n.includes('europa')) {
    return { label: 'Continental', bg: 'bg-purple-500/15', border: 'border-purple-400/50', dot: 'bg-purple-400' }
  }
  if (n.includes('estadual') || n.includes('paulista') || n.includes('carioca') || n.includes('mineiro') || n.includes('gaúcho')) {
    return { label: 'Estadual', bg: 'bg-orange-500/15', border: 'border-orange-400/50', dot: 'bg-orange-400' }
  }
  if (n.includes('copa') || n.includes('cup') || n.includes('supercopa') || n.includes('shield')) {
    return { label: 'Copa', bg: 'bg-sky-500/15', border: 'border-sky-400/50', dot: 'bg-sky-400' }
  }
  return { label: 'Liga', bg: 'bg-emerald-500/15', border: 'border-emerald-400/50', dot: 'bg-emerald-400' }
}

export function MonthlyCalendarGrid({
  saveId,
  currentDate,
  userClubId,
  matches,
  nextMatchId,
}: {
  saveId: string
  currentDate: string
  userClubId: string
  matches: CalendarMatchItem[]
  nextMatchId?: string | null
}) {
  const initialDate = currentDate ? new Date(`${currentDate}T12:00:00`) : new Date()
  const [year, setYear] = useState(initialDate.getFullYear())
  const [month, setMonth] = useState(initialDate.getMonth())

  const matchByDate = useMemo(() => {
    const map = new Map<string, CalendarMatchItem>()
    for (const m of matches) {
      map.set(m.match_date.slice(0, 10), m)
    }
    return map
  }, [matches])

  const firstDayOfMonth = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDayOfMonth }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11)
      setYear((y) => y - 1)
    } else {
      setMonth((m) => m - 1)
    }
  }

  const nextMonth = () => {
    if (month === 11) {
      setMonth(0)
      setYear((y) => y + 1)
    } else {
      setMonth((m) => m + 1)
    }
  }

  return (
    <Card className="bg-card/50 border-border">
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={prevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <CardTitle className="text-lg font-black min-w-[175px] text-center">
            {MONTH_NAMES[month]} {year}
          </CardTitle>
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={nextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Legenda de Cores por Campeonato */}
        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-400" />Estadual</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />Liga</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-400" />Copa</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-400" />Continental</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" />Mundial</span>
        </div>
      </CardHeader>

      <CardContent className="overflow-x-auto">
        <div className="min-w-[540px]">
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((day, i) => {
            if (day === null) {
              return <div key={`empty-${i}`} className="min-h-[78px] rounded-lg bg-background/15" />
            }
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
            const isToday = iso === currentDate?.slice(0, 10)
            const match = matchByDate.get(iso)
            const compStyle = match ? getCompBadgeStyle(match.competitionName) : null
            const isNext = match && match.id === nextMatchId

            return (
              <div
                key={iso}
                className={`min-h-[82px] p-1.5 rounded-lg border flex flex-col justify-between transition-all ${
                  match && compStyle
                    ? `${compStyle.bg} ${compStyle.border}`
                    : 'bg-background/35 border-border/50'
                } ${isToday ? 'ring-2 ring-primary shadow-md' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] font-bold ${
                      isToday ? 'text-primary font-black' : 'text-muted-foreground'
                    }`}
                  >
                    {day}
                  </span>
                  {match && compStyle && (
                    <span className={`w-2 h-2 rounded-full ${compStyle.dot}`} title={match.competitionName} />
                  )}
                </div>

                {match ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-center gap-1">
                      <ClubCrest name={match.homeName} size={20} />
                      <span className="text-[9px] font-black text-muted-foreground">
                        {match.played ? `${match.home_score}-${match.away_score}` : 'x'}
                      </span>
                      <ClubCrest name={match.awayName} size={20} />
                    </div>
                    <div className="text-[9px] text-center truncate text-foreground/90 font-semibold leading-tight">
                      {match.home_team_id === userClubId ? `vs ${match.awayName}` : `@ ${match.homeName}`}
                    </div>
                    {isNext && (
                      <Link href={`/play/${saveId}/match/${match.id}`} className="block">
                        <span className="flex items-center justify-center gap-0.5 text-[9px] font-black bg-primary text-primary-foreground rounded py-0.5">
                          <Play className="h-2.5 w-2.5" /> Jogar
                        </span>
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="text-[9px] text-muted-foreground/40 text-center">
                    {isToday ? 'Hoje' : ''}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        </div>
      </CardContent>
    </Card>
  )
}
