import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Trophy, Calendar as CalendarIcon, Users, Euro, Shield, Activity } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default async function DashboardPage({ params }: { params: { saveId: string } }) {
  const supabase = await createClient()

  // Verify auth
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Load Save & Manager & Club data
  const { data: save } = await supabase
    .from('saves')
    .select(`
      *,
      managers!inner(
        *,
        clubs!inner(
          *,
          players(*)
        )
      )
    `)
    .eq('id', params.saveId)
    .single()

  if (!save) {
    redirect('/saves')
  }

  const manager = save.managers[0]
  const club = manager.clubs
  const players = club.players || []

  // Formatting currency
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'EUR' }).format(value)
  }

  // Calculate team average overall
  const squadOverall = players.length > 0 
    ? Math.round(players.reduce((acc: number, p: any) => acc + p.overall, 0) / players.length)
    : 0

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar - Quick placeholder */}
      <aside className="w-64 border-r bg-card/50 hidden md:flex flex-col">
        <div className="p-4 border-b flex items-center gap-2">
          <Trophy className="h-6 w-6 text-primary" />
          <span className="font-bold text-lg">Onze Manager</span>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <Button variant="secondary" className="w-full justify-start">
            <Activity className="mr-2 h-4 w-4" />
            Dashboard
          </Button>
          <Button variant="ghost" className="w-full justify-start">
            <Users className="mr-2 h-4 w-4" />
            Elenco
          </Button>
          <Button variant="ghost" className="w-full justify-start">
            <Shield className="mr-2 h-4 w-4" />
            Táticas
          </Button>
          <Button variant="ghost" className="w-full justify-start">
            <CalendarIcon className="mr-2 h-4 w-4" />
            Calendário
          </Button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto flex flex-col">
        {/* Topbar */}
        <header className="h-16 border-b flex items-center justify-between px-6 bg-card">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold">{club.name}</h1>
            <span className="text-sm text-muted-foreground hidden sm:inline-block">
              Treinador: {manager.name}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm flex items-center gap-2 bg-secondary/50 px-3 py-1.5 rounded-full">
              <CalendarIcon className="h-4 w-4 text-primary" />
              {new Date(save.current_date).toLocaleDateString('pt-BR')}
            </div>
            <Button>
              Avançar Jogo
            </Button>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="p-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
                <div className="text-2xl font-bold">{formatCurrency(club.finance_balance)}</div>
                <p className="text-xs text-muted-foreground">Orçamento disponível</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
            {/* Squad List */}
            <Card className="col-span-4">
              <CardHeader>
                <CardTitle>Visão Geral do Elenco</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {players.slice(0, 5).map((player: any) => (
                    <div key={player.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                      <div>
                        <p className="font-medium">{player.first_name} {player.last_name}</p>
                        <p className="text-xs text-muted-foreground">{player.position} • {player.age} anos</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-sm">
                          <span className="font-bold text-primary">{player.overall}</span>
                          <span className="text-muted-foreground"> / {player.potential}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {players.length > 5 && (
                    <Button variant="link" className="w-full text-sm">
                      Ver elenco completo
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Next Match */}
            <Card className="col-span-3">
              <CardHeader>
                <CardTitle>Próxima Partida</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center py-8 text-center border-2 border-dashed rounded-lg">
                <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-bold text-lg mb-1">Nenhum jogo agendado</h3>
                <p className="text-sm text-muted-foreground">
                  A temporada ainda não começou ou não há partidas geradas.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
