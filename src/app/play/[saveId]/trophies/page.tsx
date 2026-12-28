import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Award } from 'lucide-react'
import { TrophyIllustration } from '@/components/domain/TrophyIllustration'

export default async function TrophiesPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(club_id)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save) redirect('/saves')

  const [{ data: competitions }, { data: history }] = await Promise.all([
    supabase
      .from('competitions')
      .select('id, name, slug, scope, reputation, countries(name)')
      .in('scope', ['NATIONAL', 'CONTINENTAL', 'INTERNATIONAL'])
      .order('reputation', { ascending: false }),
    supabase
      .from('manager_career_history')
      .select('competition_name, season_year, club_name, final_position')
      .eq('save_id', saveId)
      .eq('final_position', 1),
  ])

  const wonSet = new Map<string, string[]>()
  for (const h of history || []) {
    const prev = wonSet.get(h.competition_name) || []
    prev.push(`${h.season_year} (${h.club_name})`)
    wonSet.set(h.competition_name, prev)
  }

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <Award className="h-7 w-7 text-primary" />
          Galeria de Troféus
        </h2>
        <p className="text-muted-foreground mt-1">
          Todas as taças nacionais, continentais e mundiais em disputa no universo do Onze Manager.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {(competitions || []).map((comp: any) => {
          const wins = wonSet.get(comp.name) || []
          const isWon = wins.length > 0
          return (
            <Card
              key={comp.id}
              className={`bg-card/40 border-border transition-all ${
                isWon ? 'border-amber-400/60 shadow-lg shadow-amber-500/10' : 'opacity-85'
              }`}
            >
              <CardHeader className="flex flex-row items-center gap-4 pb-2">
                <div className="p-2 rounded-xl bg-background/60 border border-border shrink-0">
                  <TrophyIllustration slug={comp.slug || comp.id} className="w-12 h-12" />
                </div>
                <div className="min-w-0">
                  <CardTitle className="text-base leading-tight truncate">{comp.name}</CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    {comp.countries?.name || comp.scope} • Rep. {comp.reputation}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="pt-2">
                {isWon ? (
                  <div className="space-y-1">
                    <Badge className="bg-amber-500/20 text-amber-300 border-amber-400/40">
                      Conquistado ({wins.length}x)
                    </Badge>
                    <p className="text-xs text-muted-foreground">{wins.join(', ')}</p>
                  </div>
                ) : (
                  <Badge variant="outline" className="text-xs text-muted-foreground">
                    Ainda não conquistado
                  </Badge>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </main>
  )
}
