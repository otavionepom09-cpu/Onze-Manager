import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Trophy, Calendar as CalendarIcon, Users, Euro, Shield, Activity, Forward } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { advanceCalendar } from './actions'
import Link from 'next/link'

import { StadiumCard } from './StadiumCard'

export default async function DashboardPage({ params }: { params: { saveId: string } }) {
  const supabase = await createClient()

  // Verify auth
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Load Save & Manager
  const { data: save } = await supabase
    .from('saves')
    .select(`
      *,
      managers!inner(*)
    `)
    .eq('id', params.saveId)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager = save.managers[0]
  const userClubId = manager.club_id

  // Load Save Club Info (Joined with global club for name)
  const { data: clubData } = await supabase
    .from('save_clubs')
    .select(`
      *,
      clubs (name, stadium_name)
    `)
    .eq('save_id', params.saveId)
    .eq('club_id', userClubId)
    .single()

  // Load Save Players for this club (Joined with global player info)
  const { data: squad } = await supabase
    .from('save_players')
    .select(`
      *,
      players (first_name, last_name, position, age, overall, potential)
    `)
    .eq('save_id', params.saveId)
    .eq('club_id', userClubId)

  // Load Standings (For Campeonato Brasileiro MVP)
  const { data: standings } = await supabase
    .from('save_competition_teams')
    .select(`
      *,
      clubs(name)
    `)
    .eq('save_id', params.saveId)
    .eq('season_year', 2024)
    .order('points', { ascending: false })
    .order('won', { ascending: false })
    .order('goals_for', { ascending: false })

  // Load Next Match for this club
  const { data: nextMatch } = await supabase
    .from('save_matches')
    .select(`
      *,
      home_team:clubs!home_team_id(name),
      away_team:clubs!away_team_id(name)
    `)
    .eq('save_id', params.saveId)
    .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`)
    .eq('played', false)
    .order('match_date', { ascending: true })
    .limit(1)
    .single()

  // Load Last Match for this club
  const { data: lastMatch } = await supabase
    .from('save_matches')
    .select(`
      *,
      home_team:clubs!home_team_id(name),
      away_team:clubs!away_team_id(name)
    `)
    .eq('save_id', params.saveId)
    .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`)
    .eq('played', true)
    .order('match_date', { ascending: false })
    .limit(1)
    .single()

  const clubName = clubData?.clubs?.name || 'Clube Desconhecido'
  const financeBalance = clubData?.finance_balance || 0
  const stadiumCapacity = clubData?.stadium_capacity || 10000
  const stadiumName = clubData?.clubs?.stadium_name || 'Estádio'
  const players = squad || []

  // Formatting currency
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value)
  }

  // Calculate team average overall
  const squadOverall = players.length > 0 
    ? Math.round(players.reduce((acc: number, sp: any) => acc + (sp.current_overall || sp.players.overall), 0) / players.length)
    : 0

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-card/50 hidden md:flex flex-col">
        <div className="p-4 border-b flex items-center gap-2">
          <Trophy className="h-6 w-6 text-primary" />
          <span className="font-bold text-lg">Onze Manager</span>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <Link href={`/play/${params.saveId}`}>
            <Button variant="secondary" className="w-full justify-start">
              <Activity className="mr-2 h-4 w-4" />
              Dashboard
            </Button>
          </Link>
          <Link href={`/play/${params.saveId}/squad`}>
            <Button variant="ghost" className="w-full justify-start">
              <Users className="mr-2 h-4 w-4" />
              Táticas & Escalação
            </Button>
          </Link>
          <Link href={`/play/${params.saveId}/market`}>
            <Button variant="ghost" className="w-full justify-start">
              <Euro className="mr-2 h-4 w-4" />
              Mercado
            </Button>
          </Link>
          <Button variant="ghost" className="w-full justify-start">
            <CalendarIcon className="mr-2 h-4 w-4" />
            Calendário
          </Button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto flex flex-col">
        {/* Topbar */}
        <header className="h-16 border-b flex items-center justify-between px-6 bg-card sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold">{clubName}</h1>
            <span className="text-sm text-muted-foreground hidden sm:inline-block">
              Treinador: {manager.name}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm flex items-center gap-2 bg-secondary/50 px-3 py-1.5 rounded-full">
              <CalendarIcon className="h-4 w-4 text-primary" />
              {new Date(save.current_date).toLocaleDateString('pt-BR')}
            </div>
            <form action={advanceCalendar.bind(null, save.id)}>
              <Button type="submit" className="gap-2">
                Avançar Jogo
                <Forward className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="p-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Força do Elenco</CardTitle>
                <Shield className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{squadOverall}</div>
                <p className="text-xs text-muted-foreground">Média geral de {players.length} jogadores</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Finanças</CardTitle>
                <Euro className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(financeBalance)}</div>
                <p className="text-xs text-muted-foreground">Orçamento disponível</p>
              </CardContent>
            </Card>

            <StadiumCard 
              saveId={params.saveId} 
              capacity={stadiumCapacity} 
              stadiumName={stadiumName} 
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
            {/* Classification Table */}
            <Card className="col-span-4">
              <CardHeader>
                <CardTitle>Classificação - Campeonato Brasileiro</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative w-full overflow-auto">
                  <table className="w-full caption-bottom text-sm">
                    <thead className="[&_tr]:border-b">
                      <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Pos</th>
                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Clube</th>
                        <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">Pts</th>
                        <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">J</th>
                        <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">V</th>
                        <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">E</th>
                        <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">D</th>
                      </tr>
                    </thead>
                    <tbody className="[&_tr:last-child]:border-0">
                      {standings?.map((team, idx) => (
                        <tr key={team.club_id} className={`border-b transition-colors hover:bg-muted/50 ${team.club_id === userClubId ? 'bg-primary/5 font-semibold' : ''}`}>
                          <td className="p-4 align-middle">{idx + 1}</td>
                          <td className="p-4 align-middle">{team.clubs.name}</td>
                          <td className="p-4 align-middle text-center">{team.points}</td>
                          <td className="p-4 align-middle text-center">{team.played}</td>
                          <td className="p-4 align-middle text-center">{team.won}</td>
                          <td className="p-4 align-middle text-center">{team.drawn}</td>
                          <td className="p-4 align-middle text-center">{team.lost}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Matches Context */}
            <Card className="col-span-3">
              <CardHeader>
                <CardTitle>Agenda</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                
                {lastMatch && (
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground mb-3">Última Partida</h3>
                    <div className="flex flex-col items-center justify-center p-4 border rounded-lg bg-card/50">
                      <div className="text-xs mb-2">{new Date(lastMatch.match_date).toLocaleDateString('pt-BR')}</div>
                      <div className="flex items-center gap-4 w-full justify-center">
                        <span className={`font-medium ${lastMatch.home_team_id === userClubId ? 'text-primary' : ''}`}>{lastMatch.home_team.name}</span>
                        <span className="text-xl font-bold px-3 py-1 bg-secondary rounded">{lastMatch.home_score}</span>
                        <span className="text-xs text-muted-foreground">x</span>
                        <span className="text-xl font-bold px-3 py-1 bg-secondary rounded">{lastMatch.away_score}</span>
                        <span className={`font-medium ${lastMatch.away_team_id === userClubId ? 'text-primary' : ''}`}>{lastMatch.away_team.name}</span>
                      </div>
                      {lastMatch.events && lastMatch.events.length > 0 && (
                        <div className="mt-4 pt-4 border-t w-full text-xs text-muted-foreground space-y-1 text-center">
                          {lastMatch.events.filter((e: any) => e.type === 'GOAL').map((e: any, idx: number) => (
                            <div key={idx}>⚽ {e.player_name} ({e.minute}')</div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-3">Próxima Partida</h3>
                  {nextMatch ? (
                    <div className="flex flex-col items-center justify-center p-6 border-2 border-primary/20 rounded-lg bg-primary/5">
                      <CalendarIcon className="h-8 w-8 text-primary mb-2" />
                      <div className="text-sm font-medium mb-4">{new Date(nextMatch.match_date).toLocaleDateString('pt-BR')}</div>
                      <div className="flex items-center gap-4 w-full justify-center text-lg">
                        <span className={`font-bold ${nextMatch.home_team_id === userClubId ? 'text-primary' : ''}`}>{nextMatch.home_team.name}</span>
                        <span className="text-muted-foreground text-sm">vs</span>
                        <span className={`font-bold ${nextMatch.away_team_id === userClubId ? 'text-primary' : ''}`}>{nextMatch.away_team.name}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-8 text-center border-2 border-dashed rounded-lg">
                      <h3 className="font-bold text-lg mb-1">Nenhum jogo agendado</h3>
                      <p className="text-sm text-muted-foreground">
                        A temporada ainda não começou ou terminou.
                      </p>
                    </div>
                  )}
                </div>

              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
