import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Trophy, Calendar as CalendarIcon, Users, Euro, Shield, Activity, Forward, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { advanceCalendar, advanceToNextMatch } from './actions'
import { ActionSubmitButton } from '@/components/layout/ActionSubmitButton'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { ManagerAvatar } from '@/components/domain/ManagerAvatar'
import { getClubTheme } from '@/lib/constants/clubColors'
import Link from 'next/link'

import { formatDateBR, formatMoneyFromEUR, getClubCurrency } from '@/lib/formatters'
import { StadiumCard } from './StadiumCard'
import { PressConferenceCard } from './PressConferenceCard'
import { ManagerOnboardingGuide } from './ManagerOnboardingGuide'

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function DashboardPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  // Fetch save info & Manager (isolated to current user)
  const { data: save } = await supabase
    .from('saves')
    .select(`
      id,
      name,
      current_date,
      current_season,
      managers(id, name, avatar_key, club_id, clubs(default_competition_id, countries(code)))
    `)
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const userCompId = manager.clubs?.default_competition_id
  const userCountryCode = unwrap(unwrap(manager.clubs)?.countries)?.code
  const userCurrency = getClubCurrency(userCountryCode)
  const currentSeason = save.current_season || 2026

  // Executa todas as consultas do dashboard em PARALELO e filtra a tabela pela liga do clube!
  const standingsQuery = supabase
    .from('save_competition_teams')
    .select('club_id, points, played, won, drawn, lost, goals_for, goals_against, clubs(name)')
    .eq('save_id', saveId)
    .eq('season_year', currentSeason)
    .order('points', { ascending: false })
    .order('won', { ascending: false })
    .order('goals_for', { ascending: false })
    .limit(24)

  if (userCompId) {
    standingsQuery.eq('competition_id', userCompId)
  }

  const [
    { data: clubData },
    { data: squad },
    { data: standings },
    { data: nextMatch },
    { data: lastMatch },
  ] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('finance_balance, stadium_capacity, clubs(name, short_name, stadium_name)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .single(),
    supabase
      .from('save_players')
      .select('current_overall, players(overall)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
    standingsQuery,
    supabase
      .from('save_matches')
      .select('id, match_date, home_team_id, away_team_id, home_team:clubs!home_team_id(name), away_team:clubs!away_team_id(name)')
      .eq('save_id', saveId)
      .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`)
      .eq('played', false)
      .order('match_date', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('save_matches')
      .select('id, match_date, home_team_id, away_team_id, home_score, away_score, events, match_report, home_team:clubs!home_team_id(name), away_team:clubs!away_team_id(name)')
      .eq('save_id', saveId)
      .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`)
      .eq('played', true)
      .order('match_date', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const clubMeta = unwrap(clubData?.clubs)
  const clubName = clubMeta?.name || 'Clube Desconhecido'
  const clubTheme = getClubTheme(clubName)
  const financeBalance = clubData?.finance_balance || 0
  const stadiumCapacity = clubData?.stadium_capacity || 10000
  const stadiumName = clubMeta?.stadium_name || 'Estádio'
  const lastHome = unwrap(lastMatch?.home_team)
  const lastAway = unwrap(lastMatch?.away_team)
  const nextHome = unwrap(nextMatch?.home_team)
  const nextAway = unwrap(nextMatch?.away_team)
  const players = squad || []

  // Calculate team average overall
  const squadOverall = players.length > 0 
    ? Math.round(players.reduce((acc: number, sp: any) => acc + (sp.current_overall ?? sp.players.overall), 0) / players.length)
    : 0

  return (
    <main className="flex-1 overflow-auto flex flex-col bg-background/95">
        {/* Hero Header com as Cores Oficiais do Clube */}
        <header className="relative w-full min-h-[12rem] sm:min-h-[14rem] overflow-hidden shrink-0 border-b border-white/10 flex flex-col justify-end">
          <div className="absolute inset-0" style={{ background: clubTheme.bannerGradient }} />
          <div className="absolute bottom-0 inset-x-0 h-1 z-20" style={{ background: clubTheme.stripeCss }} />
          <div className="absolute inset-0 bg-[url('/noise.png')] opacity-20 mix-blend-overlay" />
          
          <div className="relative flex flex-col justify-end p-4 sm:p-6 md:p-8 z-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="animate-in fade-in slide-in-from-left-4 duration-700 flex items-center gap-4">
                <ClubCrest name={clubName} shortName={clubMeta?.short_name} size={64} />
                <ManagerAvatar
                  avatarKey={manager.avatar_key}
                  size={56}
                  className="ring-2 ring-white/40 shadow-xl hidden sm:block"
                />
                <div>
                  <h1 className="text-3xl md:text-5xl font-extrabold text-white drop-shadow-md tracking-tight">
                    {clubName}
                  </h1>
                  <p className="text-primary-foreground/80 mt-1 flex items-center gap-2 font-medium">
                    <Users className="h-4 w-4" />
                    Treinador: {manager.name}
                  </p>
                </div>
              </div>
              
              <div className="flex flex-wrap items-center gap-2.5 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex items-center gap-2 bg-black/30 backdrop-blur-md border border-white/10 text-white px-4 py-2 rounded-full font-medium shadow-xl">
                  <CalendarIcon className="h-4 w-4 text-primary" />
                  {formatDateBR(save.current_date)}
                </div>
                <form action={advanceCalendar.bind(null, save.id)}>
                  <ActionSubmitButton loadingText="Avançando..." variant="secondary" size="lg" className="gap-2 font-bold">
                    +1 Dia
                  </ActionSubmitButton>
                </form>
                {nextMatch ? (
                  <Link href={`/play/${save.id}/match/${nextMatch.id}`}>
                    <Button size="lg" className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold shadow-[0_0_15px_rgba(34,197,94,0.4)] transition-all hover:scale-105 active:scale-95">
                      <Play className="h-4 w-4" />
                      Jogar Partida
                    </Button>
                  </Link>
                ) : null}
                <form action={advanceToNextMatch.bind(null, save.id)}>
                  <ActionSubmitButton loadingText="Simulando..." variant="outline" size="lg" className="gap-2 font-bold bg-black/25 border-white/15 text-white hover:bg-white/10">
                    Simular Rápido
                    <Forward className="h-4 w-4" />
                  </ActionSubmitButton>
                </form>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="p-6 md:p-8 space-y-8 flex-1 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-150 fill-mode-both">
          <ManagerOnboardingGuide saveId={saveId} />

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
                <div className="text-3xl font-black tracking-tight text-primary">{formatMoneyFromEUR(financeBalance, userCurrency)}</div>
                <p className="text-xs text-muted-foreground mt-1">Orçamento disponível para mercado</p>
              </CardContent>
            </Card>

            <div className="hover:-translate-y-1 transition-all duration-300">
              <StadiumCard 
                saveId={saveId} 
                capacity={stadiumCapacity} 
                stadiumName={stadiumName}
                currency={userCurrency}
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
                          <td className="p-4 align-middle">
                            <div className="flex items-center gap-2.5">
                              <ClubCrest name={unwrap(team.clubs)?.name || 'Clube'} size={24} />
                              <span>{unwrap(team.clubs)?.name}</span>
                            </div>
                          </td>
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
                      <div className="text-xs font-medium text-muted-foreground mb-4 uppercase tracking-wider">{formatDateBR(lastMatch.match_date)}</div>
                      <div className="flex items-center gap-4 w-full justify-center">
                        <span className={`font-bold text-lg ${lastMatch.home_team_id === userClubId ? 'text-primary' : 'text-foreground/80'}`}>{lastHome?.name}</span>
                        <span className="text-2xl font-black px-4 py-2 bg-background/80 border border-white/10 rounded-lg shadow-inner">{lastMatch.home_score}</span>
                        <span className="text-xs text-muted-foreground font-bold">X</span>
                        <span className="text-2xl font-black px-4 py-2 bg-background/80 border border-white/10 rounded-lg shadow-inner">{lastMatch.away_score}</span>
                        <span className={`font-bold text-lg ${lastMatch.away_team_id === userClubId ? 'text-primary' : 'text-foreground/80'}`}>{lastAway?.name}</span>
                      </div>
                      {lastMatch.events && lastMatch.events.length > 0 && (
                        <div className="mt-6 pt-4 border-t border-white/5 w-full text-xs text-muted-foreground/80 space-y-1.5 text-center">
                          {lastMatch.events.filter((e: any) => e.type === 'GOAL').map((e: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-center gap-1.5">
                              <span className="text-primary text-[10px]">⚽</span> {e.player_name} <span className="opacity-50">({e.minute}&apos;)</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {lastMatch.match_report?.homeStats && (
                        <div className="mt-4 pt-3 border-t border-white/5 w-full text-[11px] text-muted-foreground space-y-1">
                          <div className="flex justify-between">
                            <span>{lastMatch.match_report.homeStats.possession}%</span>
                            <span>Posse de bola</span>
                            <span>{lastMatch.match_report.awayStats.possession}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{lastMatch.match_report.homeStats.shots} ({lastMatch.match_report.homeStats.shotsOnTarget})</span>
                            <span>Finalizações (Alvo)</span>
                            <span>{lastMatch.match_report.awayStats.shots} ({lastMatch.match_report.awayStats.shotsOnTarget})</span>
                          </div>
                          {lastMatch.match_report.mvp && (
                            <div className="pt-2 text-center text-primary font-semibold">
                              MVP: {lastMatch.match_report.mvp.name} ({lastMatch.match_report.mvp.rating})
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-3">Próxima Partida</h3>
                  {nextMatch ? (
                    <div className="flex flex-col items-center justify-center p-6 border-2 border-primary/20 rounded-lg bg-primary/5 space-y-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                        {formatDateBR(nextMatch.match_date)}
                      </div>
                      <div className="flex items-center gap-3 w-full justify-center text-base">
                        <div className="flex items-center gap-2">
                          <ClubCrest name={nextHome?.name || 'Casa'} size={32} />
                          <span className={`font-bold ${nextMatch.home_team_id === userClubId ? 'text-primary' : ''}`}>{nextHome?.name}</span>
                        </div>
                        <span className="text-muted-foreground text-xs font-bold">VS</span>
                        <div className="flex items-center gap-2">
                          <span className={`font-bold ${nextMatch.away_team_id === userClubId ? 'text-primary' : ''}`}>{nextAway?.name}</span>
                          <ClubCrest name={nextAway?.name || 'Fora'} size={32} />
                        </div>
                      </div>
                      <Link href={`/play/${save.id}/match/${nextMatch.id}`} className="w-full">
                        <Button className="w-full gap-2 font-bold">
                          <Play className="h-4 w-4" />
                          Ir para Dia de Jogo (Ao Vivo)
                        </Button>
                      </Link>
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

                <PressConferenceCard saveId={save.id} />

              </CardContent>
            </Card>
          </div>
        </div>
      </main>
  )
}
