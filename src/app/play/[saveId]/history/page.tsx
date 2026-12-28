import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { History, Trophy } from 'lucide-react'

export default async function HistoryPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_season, managers!inner(name, reputation, age, experience_level, clubs(name))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]

  const { data: history } = await supabase
    .from('manager_career_history')
    .select('*')
    .eq('save_id', saveId)
    .order('season_year', { ascending: false })

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <History className="h-7 w-7 text-primary" />
          Histórico da Carreira
        </h2>
        <p className="text-muted-foreground mt-1">
          Trajetória profissional, reputação e conquistas de {manager.name}.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/40 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Clube Atual</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black">{manager.clubs?.name || '—'}</div>
            <p className="text-xs text-muted-foreground mt-1">Temporada {save.current_season || 2026}</p>
          </CardContent>
        </Card>
        <Card className="bg-card/40 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Reputação</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-primary">{manager.reputation}</div>
            <p className="text-xs text-muted-foreground mt-1">Nível: {manager.experience_level}</p>
          </CardContent>
        </Card>
        <Card className="bg-card/40 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Temporadas Registradas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black">{(history || []).length}</div>
            <p className="text-xs text-muted-foreground mt-1">Histórico acumulado</p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            Registro por Temporada
          </CardTitle>
          <CardDescription>Desempenho em cada época concluída</CardDescription>
        </CardHeader>
        <CardContent>
          {!history || history.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhuma temporada concluída ainda. Ao finalizar a temporada {save.current_season || 2026}, seu histórico aparecerá aqui.
            </p>
          ) : (
            <div className="space-y-3">
              {history.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between p-4 rounded-lg border border-border bg-background/40">
                  <div>
                    <div className="font-bold">
                      {item.season_year} — {item.club_name}
                    </div>
                    <div className="text-xs text-muted-foreground">{item.competition_name}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.final_position && <Badge variant="outline">{item.final_position}º lugar</Badge>}
                    <Badge>{item.points} pts</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
