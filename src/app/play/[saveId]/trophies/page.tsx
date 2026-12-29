import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Award, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TrophyIllustration } from '@/components/domain/TrophyIllustration'
import { generateSeasonAwardsAction } from '../actions'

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

  const [{ data: competitions }, { data: history }, { data: awards }] = await Promise.all([
    supabase
      .from('competitions')
      .select('id, name, slug, scope, reputation, countries(name)')
      .in('scope', ['NATIONAL', 'CONTINENTAL', 'INTERNATIONAL', 'STATE'])
      .order('reputation', { ascending: false }),
    supabase
      .from('manager_career_history')
      .select('competition_name, season_year, club_name, final_position')
      .eq('save_id', saveId)
      .eq('final_position', 1),
    supabase
      .from('save_season_awards')
      .select('*')
      .eq('save_id', saveId)
      .order('season_year', { ascending: false }),
  ])

  const AWARD_LABELS: Record<string, string> = {
    BALLON_DOR: '🏆 Bola de Ouro',
    TOP_SCORER: '⚽ Artilheiro do Ano',
    GOLDEN_GLOVE: '🧤 Luva de Ouro',
    YOUNG_PLAYER: '🌟 Revelação Sub-21',
    BEST_MANAGER: '👔 Técnico do Ano',
  }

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

      {/* Cerimônia de Prêmios da Temporada (Bola de Ouro) */}
      <Card className="bg-card/40 border-amber-500/25">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-400" />
              Prêmios Individuais da Temporada (Bola de Ouro)
            </CardTitle>
            <CardDescription>
              Melhores jogadores, goleiros, revelações Sub-21 e técnicos do seu universo
            </CardDescription>
          </div>
          <form action={generateSeasonAwardsAction.bind(null, saveId)}>
            <Button type="submit" size="sm" className="font-bold gap-1.5 bg-amber-500 hover:bg-amber-400 text-black">
              <Sparkles className="h-4 w-4" /> Realizar Cerimônia da Temporada
            </Button>
          </form>
        </CardHeader>
        <CardContent>
          {!awards || awards.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              Clique em &quot;Realizar Cerimônia da Temporada&quot; para premiar a Bola de Ouro, Luva de Ouro, Revelação Sub-21 e Técnico do Ano!
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {awards.map((aw: any) => (
                <div
                  key={aw.id}
                  className="p-3.5 rounded-xl border border-amber-500/25 bg-background/50 space-y-1"
                >
                  <div className="text-[11px] font-bold text-amber-400">
                    {AWARD_LABELS[aw.award_type] || aw.award_type} • {aw.season_year}
                  </div>
                  <div className="font-black text-base leading-tight">{aw.winner_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {aw.club_name} {aw.stat_label ? `• ${aw.stat_label}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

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
