import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Crown } from 'lucide-react'

const WORLD_AI_MANAGERS = [
  { name: 'Pep Guardiola', club: 'Manchester City', country: 'Inglaterra', rep: 96 },
  { name: 'Carlo Ancelotti', club: 'Real Madrid', country: 'Espanha', rep: 95 },
  { name: 'Jürgen Klopp', club: 'Livre / Lenda', country: 'Alemanha', rep: 93 },
  { name: 'Mikel Arteta', club: 'Arsenal', country: 'Inglaterra', rep: 89 },
  { name: 'Diego Simeone', club: 'Atlético de Madrid', country: 'Espanha', rep: 89 },
  { name: 'Abel Ferreira', club: 'Palmeiras', country: 'Brasil', rep: 86 },
  { name: 'Filipe Luís', club: 'Flamengo', country: 'Brasil', rep: 82 },
  { name: 'Artur Jorge', club: 'Botafogo', country: 'Brasil', rep: 81 },
  { name: 'Unai Emery', club: 'Aston Villa', country: 'Inglaterra', rep: 83 },
  { name: 'Ernesto Valverde', club: 'Athletic Club', country: 'Espanha', rep: 81 },
]

export default async function RankingPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(name, reputation, clubs(name, countries(name)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userManager: any = save.managers[0]

  const ranking = [
    ...WORLD_AI_MANAGERS.map((m) => ({ ...m, isUser: false })),
    {
      name: userManager.name,
      club: userManager.clubs?.name || 'Seu Clube',
      country: userManager.clubs?.countries?.name || '—',
      rep: userManager.reputation || 20,
      isUser: true,
    },
  ].sort((a, b) => b.rep - a.rep)

  const userPos = ranking.findIndex((r) => r.isUser) + 1

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Crown className="h-7 w-7 text-primary" />
            Ranking Mundial de Técnicos
          </h2>
          <p className="text-muted-foreground mt-1">
            Sua posição atual no universo: <span className="text-primary font-bold">#{userPos}</span>
          </p>
        </div>
      </div>

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Classificação Global por Reputação</CardTitle>
          <CardDescription>Conquiste títulos e acessos para subir no ranking mundial</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative w-full overflow-auto">
            <table className="w-full caption-bottom text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="h-10 px-3 text-left">#</th>
                  <th className="h-10 px-3 text-left">Treinador</th>
                  <th className="h-10 px-3 text-left">Clube</th>
                  <th className="h-10 px-3 text-left">País</th>
                  <th className="h-10 px-3 text-right">Reputação</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((row, idx) => (
                  <tr
                    key={`${row.name}-${idx}`}
                    className={`border-b border-border/50 ${
                      row.isUser ? 'bg-primary/15 font-bold' : ''
                    }`}
                  >
                    <td className="p-3">{idx + 1}º</td>
                    <td className="p-3 flex items-center gap-2">
                      <span>{row.name}</span>
                      {row.isUser && <Badge>Você</Badge>}
                    </td>
                    <td className="p-3">{row.club}</td>
                    <td className="p-3 text-muted-foreground">{row.country}</td>
                    <td className="p-3 text-right font-black text-primary">{row.rep}</td>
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
