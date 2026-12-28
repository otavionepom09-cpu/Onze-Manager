import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Newspaper, Target } from 'lucide-react'
import { formatDateBR } from '@/lib/formatters'

export default async function NewsPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_season, managers!inner(club_id)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const [{ data: news }, { data: objectives }] = await Promise.all([
    supabase
      .from('save_news_events')
      .select('*')
      .eq('save_id', saveId)
      .order('event_date', { ascending: false })
      .limit(30),
    supabase
      .from('save_board_objectives')
      .select('*')
      .eq('save_id', saveId)
      .eq('season_year', save.current_season || 2026),
  ])

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <Newspaper className="h-7 w-7 text-primary" />
          Notícias & Diretoria
        </h2>
        <p className="text-muted-foreground mt-1">
          Acompanhe comunicados do clube, objetivos da diretoria e eventos do universo.
        </p>
      </div>

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Objetivos da Diretoria ({save.current_season || 2026})
          </CardTitle>
          <CardDescription>Metas definidas para a temporada atual</CardDescription>
        </CardHeader>
        <CardContent>
          {!objectives || objectives.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Manter estabilidade esportiva e financeira ao longo da temporada {save.current_season || 2026}.
            </p>
          ) : (
            <div className="space-y-2">
              {objectives.map((obj: any) => (
                <div key={obj.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-background/40 text-sm">
                  <span>{obj.description}</span>
                  <Badge variant="outline">{obj.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Caixa de Entrada</CardTitle>
          <CardDescription>Últimas notícias da carreira</CardDescription>
        </CardHeader>
        <CardContent>
          {!news || news.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Nenhuma notícia registrada ainda. Avance o calendário para receber atualizações.
            </p>
          ) : (
            <div className="space-y-3">
              {news.map((item: any) => (
                <div key={item.id} className="p-4 rounded-lg border border-border bg-background/40 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{item.title}</span>
                    <Badge variant="secondary">{formatDateBR(item.event_date)}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
