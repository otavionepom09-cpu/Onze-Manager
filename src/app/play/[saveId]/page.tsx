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

  // Fetch save info & Manager
  const { data: save, error: saveError } = await supabase
    .from('saves')
    .select(`
      *,
      managers(*)
    `)
    .eq('id', params.saveId)
    .single()

  const { data: directManagers, error: managerError } = await supabase.from('managers').select('*').eq('save_id', params.saveId)

  if (!save || !save.managers || save.managers.length === 0) {
    return (
      <div className="p-8 text-white bg-red-900/20 h-screen flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold mb-4">Erro Crítico de Leitura</h1>
        <p>O jogo não conseguiu carregar os dados deste Save.</p>
        <p className="mt-4 text-sm text-red-300">Detalhes do objeto retornado pelo banco (LEFT JOIN):</p>
        <pre className="bg-black/50 p-4 rounded mt-2 max-w-2xl overflow-auto text-xs">
          {JSON.stringify({ saveId: params.saveId, save, saveError, directManagers, managerError }, null, 2)}
        </pre>
        <p className="mt-4 text-sm text-yellow-300">Você DEVE rodar o último script SQL que enviei no Supabase. Se 'managers' estiver vazio, o RLS ainda está ativo ou o treinador não foi salvo.</p>
        <Link href="/saves" className="mt-6 text-primary hover:underline">Voltar</Link>
      </div>
    )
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
      <main className="flex-1 overflow-auto flex flex-col bg-background/95">
        {/* Hero Header with Gradient */}
        <header className="relative w-full h-48 sm:h-56 overflow-hidden shrink-0">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/80 via-primary/40 to-background/90" />
          <div className="absolute inset-0 bg-[url('/noise.png')] opacity-20 mix-blend-overlay" />
          
          <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-8 z-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="animate-in fade-in slide-in-from-left-4 duration-700">
                <h1 className="text-3xl md:text-5xl font-extrabold text-white drop-shadow-md tracking-tight">
                  {clubName}
                </h1>
                <p className="text-primary-foreground/80 mt-1 flex items-center gap-2 font-medium">
                  <Users className="h-4 w-4" />
                  Treinador: {manager.name}
                </p>
              </div>
              
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex items-center gap-2 bg-black/30 backdrop-blur-md border border-white/10 text-white px-4 py-2 rounded-full font-medium shadow-xl">
                  <CalendarIcon className="h-4 w-4 text-primary" />
                  {new Date(save.current_date).toLocaleDateString('pt-BR')}
                </div>
                <form action={advanceCalendar.bind(null, save.id)}>
                  <Button type="submit" size="lg" className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold shadow-[0_0_15px_rgba(34,197,94,0.4)] transition-all hover:scale-105 active:scale-95">
                    Avançar Jogo
                    <Forward className="h-5 w-5" />
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="p-6 md:p-8 space-y-8 flex-1 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-150 fill-mode-both">
          
          {/* Main KPI Cards */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1 group">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-primary transition-colors">Força do Elenco</CardTitle>
                <div className="p-2 bg-primary/10 rounded-full group-hover:bg-primary/20 transition-colors">
                  <Shield className="h-4 w-4 text-primary" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black tracking-tight">{squadOverall}</div>
                <p className="text-xs text-muted-foreground mt-1">Média geral de {players.length} jogadores</p>
              </CardContent>
            </Card>
            
            <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1 group">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-primary transition-colors">Finanças</CardTitle>
                <div className="p-2 bg-primary/10 rounded-full group-hover:bg-primary/20 transition-colors">
                  <Euro className="h-4 w-4 text-primary" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black tracking-tight text-primary">{formatCurrency(financeBalance)}</div>
                <p className="text-xs text-muted-foreground mt-1">Orçamento disponível para mercado</p>
              </CardContent>
            </Card>

            <div className="hover:-translate-y-1 transition-all duration-300">
              <StadiumCard 
                saveId={params.saveId} 
                capacity={stadiumCapacity} 
                stadiumName={stadiumName} 
              />
            </div>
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
                  <div className="animate-in fade-in slide-in-from-right-8 duration-700 delay-500 fill-mode-both">
                    <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                      Última Partida
                    </h3>
                    <div className="flex flex-col items-center justify-center p-6 border border-white/5 rounded-xl bg-card/40 backdrop-blur-md shadow-xl hover:shadow-primary/5 transition-all">
                      <div className="text-xs font-medium text-muted-foreground mb-4 uppercase tracking-wider">{new Date(lastMatch.match_date).toLocaleDateString('pt-BR')}</div>
                      <div className="flex items-center gap-4 w-full justify-center">
                        <span className={`font-bold text-lg ${lastMatch.home_team_id === userClubId ? 'text-primary' : 'text-foreground/80'}`}>{lastMatch.home_team.name}</span>
                        <span className="text-2xl font-black px-4 py-2 bg-background/80 border border-white/10 rounded-lg shadow-inner">{lastMatch.home_score}</span>
                        <span className="text-xs text-muted-foreground font-bold">X</span>
                        <span className="text-2xl font-black px-4 py-2 bg-background/80 border border-white/10 rounded-lg shadow-inner">{lastMatch.away_score}</span>
                        <span className={`font-bold text-lg ${lastMatch.away_team_id === userClubId ? 'text-primary' : 'text-foreground/80'}`}>{lastMatch.away_team.name}</span>
                      </div>
                      {lastMatch.events && lastMatch.events.length > 0 && (
                        <div className="mt-6 pt-4 border-t border-white/5 w-full text-xs text-muted-foreground/80 space-y-1.5 text-center">
                          {lastMatch.events.filter((e: any) => e.type === 'GOAL').map((e: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-center gap-1.5">
                              <span className="text-primary text-[10px]">⚽</span> {e.player_name} <span className="opacity-50">({e.minute}')</span>
                            </div>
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
