import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calendar as CalendarIcon, Forward, Play } from 'lucide-react'
import { formatDateBR } from '@/lib/formatters'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { advanceCalendar, startNextSeason } from '../actions'
import { MonthlyCalendarGrid } from './MonthlyCalendarGrid'

export default async function CalendarPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, current_season, managers!inner(club_id)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userClubId = save.managers[0].club_id
  const currentSeason = save.current_season || 2026

  const { data: matches } = await supabase
    .from('save_matches')
    .select(`
      id,
      match_date,
      played,
      home_team_id,
      away_team_id,
      home_score,
      away_score,
      competitions(name),
      home_team:clubs!home_team_id(name),
      away_team:clubs!away_team_id(name)
    `)
    .eq('save_id', saveId)
    .eq('season_year', currentSeason)
    .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`)
    .order('match_date', { ascending: true })

  const list = matches || []
  const upcoming = list.filter((m: any) => !m.played)
  const completed = list.filter((m: any) => m.played).reverse()
  const seasonFinished = list.length > 0 && upcoming.length === 0

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <CalendarIcon className="h-7 w-7 text-primary" />
            Calendário — Temporada {currentSeason}
          </h2>
          <p className="text-muted-foreground mt-1">
            Data atual: <span className="text-foreground font-semibold">{formatDateBR(save.current_date)}</span> •{' '}
            {upcoming.length} jogo(s) restante(s)
          </p>
        </div>

        {seasonFinished ? (
          <form action={startNextSeason.bind(null, saveId)}>
            <Button type="submit" size="lg" className="gap-2 font-bold">
              Iniciar Temporada {currentSeason + 1}
              <Forward className="h-4 w-4" />
            </Button>
          </form>
        ) : (
          <form action={advanceCalendar.bind(null, saveId)}>
            <Button type="submit" size="lg" className="gap-2 font-bold">
              Avançar Dia
              <Forward className="h-4 w-4" />
            </Button>
          </form>
        )}
      </div>

      <MonthlyCalendarGrid
        saveId={saveId}
        currentDate={save.current_date}
        userClubId={userClubId}
        nextMatchId={upcoming[0]?.id || null}
        matches={list.map((m: any) => ({
          id: m.id,
          match_date: m.match_date,
          played: Boolean(m.played),
          home_team_id: m.home_team_id,
          away_team_id: m.away_team_id,
          home_score: m.home_score,
          away_score: m.away_score,
          competitionName: m.competitions?.name || 'Liga',
          homeName: m.home_team?.name || 'Casa',
          awayName: m.away_team?.name || 'Fora',
        }))}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="bg-card/40 border-border">
          <CardHeader>
            <CardTitle>Próximos Jogos ({upcoming.length})</CardTitle>
            <CardDescription>Agenda oficial da temporada {currentSeason}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[60vh] overflow-y-auto">
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                Todos os jogos da temporada foram concluídos. Você já pode iniciar a próxima temporada!
              </p>
            ) : (
              upcoming.map((m: any, idx: number) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg border border-border bg-background/40 text-sm"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold flex items-center gap-1.5 flex-wrap">
                      <ClubCrest name={m.home_team?.name || 'Casa'} size={20} />
                      <span className={m.home_team_id === userClubId ? 'text-primary' : ''}>
                        {m.home_team?.name}
                      </span>
                      <span className="text-muted-foreground text-xs">vs</span>
                      <ClubCrest name={m.away_team?.name || 'Fora'} size={20} />
                      <span className={m.away_team_id === userClubId ? 'text-primary' : ''}>
                        {m.away_team?.name}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {m.competitions?.name || 'Liga'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {idx === 0 && (
                      <Link href={`/play/${saveId}/match/${m.id}`}>
                        <Button size="sm" className="h-7 gap-1 text-xs font-bold">
                          <Play className="h-3 w-3" /> Jogar
                        </Button>
                      </Link>
                    )}
                    <Badge variant="outline">{formatDateBR(m.match_date)}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/40 border-border">
          <CardHeader>
            <CardTitle>Resultados ({completed.length})</CardTitle>
            <CardDescription>Partidas já disputadas</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[60vh] overflow-y-auto">
            {completed.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                Nenhuma partida disputada ainda nesta temporada.
              </p>
            ) : (
              completed.map((m: any) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border bg-background/40 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold">
                      <span className={m.home_team_id === userClubId ? 'text-primary' : ''}>
                        {m.home_team?.name}
                      </span>{' '}
                      <span className="px-2 py-0.5 rounded bg-muted font-black mx-1">
                        {m.home_score} - {m.away_score}
                      </span>{' '}
                      <span className={m.away_team_id === userClubId ? 'text-primary' : ''}>
                        {m.away_team?.name}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">{formatDateBR(m.match_date)}</div>
                  </div>
                  <Badge variant="secondary">Final</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
