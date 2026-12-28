import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Trophy } from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'

export default async function CompetitionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ saveId: string }>
  searchParams: Promise<{ comp?: string }>
}) {
  const { saveId } = await params
  const { comp } = await searchParams
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_season, managers!inner(club_id, clubs(country_id, default_competition_id))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const userCountryId = manager.clubs?.country_id
  const currentSeason = save.current_season || 2026

  const { data: leagues } = await supabase
    .from('competitions')
    .select('id, name, tier, country_id')
    .eq('country_id', userCountryId)
    .eq('type', 'LEAGUE')
    .eq('scope', 'NATIONAL')
    .order('tier', { ascending: true })

  const activeCompId =
    comp || manager.clubs?.default_competition_id || leagues?.[0]?.id || ''

  const { data: standings } = activeCompId
    ? await supabase
        .from('save_competition_teams')
        .select('*, clubs(name)')
        .eq('save_id', saveId)
        .eq('competition_id', activeCompId)
        .eq('season_year', currentSeason)
        .order('points', { ascending: false })
        .order('won', { ascending: false })
        .order('goals_for', { ascending: false })
    : { data: [] }

  const activeLeague = leagues?.find((l) => l.id === activeCompId)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <Trophy className="h-7 w-7 text-primary" />
          Competições — Temporada {currentSeason}
        </h2>
        <p className="text-muted-foreground mt-1">
          Acompanhe todas as divisões do país na temporada atual.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(leagues || []).map((l) => (
          <a key={l.id} href={`/play/${saveId}/competitions?comp=${l.id}`}>
            <Badge
              variant={l.id === activeCompId ? 'default' : 'outline'}
              className="px-3 py-1.5 text-xs cursor-pointer"
            >
              {l.name}
            </Badge>
          </a>
        ))}
      </div>

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>{activeLeague?.name || 'Classificação'}</CardTitle>
          <CardDescription>Temporada {currentSeason}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative w-full overflow-auto">
            <table className="w-full caption-bottom text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="h-10 px-3 text-left">#</th>
                  <th className="h-10 px-3 text-left">Clube</th>
                  <th className="h-10 px-3 text-center">Pts</th>
                  <th className="h-10 px-3 text-center">J</th>
                  <th className="h-10 px-3 text-center">V</th>
                  <th className="h-10 px-3 text-center">E</th>
                  <th className="h-10 px-3 text-center">D</th>
                  <th className="h-10 px-3 text-center">SG</th>
                </tr>
              </thead>
              <tbody>
                {(standings || []).map((team: any, idx: number) => (
                  <tr
                    key={team.club_id}
                    className={`border-b border-border/50 ${
                      team.club_id === userClubId ? 'bg-primary/10 font-bold' : ''
                    }`}
                  >
                    <td className="p-3">{idx + 1}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest name={team.clubs?.name || 'Clube'} size={22} />
                        <span>{team.clubs?.name}</span>
                      </div>
                    </td>
                    <td className="p-3 text-center font-bold text-primary">{team.points}</td>
                    <td className="p-3 text-center">{team.played}</td>
                    <td className="p-3 text-center">{team.won}</td>
                    <td className="p-3 text-center">{team.drawn}</td>
                    <td className="p-3 text-center">{team.lost}</td>
                    <td className="p-3 text-center">{team.goals_for - team.goals_against}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
