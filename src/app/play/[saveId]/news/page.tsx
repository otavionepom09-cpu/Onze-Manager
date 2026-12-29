import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Flame, Newspaper, Radio, Sparkles, Target, TrendingUp } from 'lucide-react'
import { formatDateBR } from '@/lib/formatters'

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function NewsPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, current_season, managers!inner(name, reputation, club_id, clubs(name, default_competition_id))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const userClubName = unwrap(manager.clubs)?.name || 'Seu Clube'
  const userCompId = unwrap(manager.clubs)?.default_competition_id
  const currentSeason = save.current_season || 2026

  const [{ data: news }, { data: objectives }, { data: topSquad }, { data: standings }] = await Promise.all([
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
      .eq('season_year', currentSeason),
    supabase
      .from('save_players')
      .select('current_overall, players(first_name, last_name, position, age, overall)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .order('current_overall', { ascending: false })
      .limit(5),
    userCompId
      ? supabase
          .from('save_competition_teams')
          .select('club_id, points, played, won, clubs(name)')
          .eq('save_id', saveId)
          .eq('competition_id', userCompId)
          .eq('season_year', currentSeason)
          .order('points', { ascending: false })
          .limit(6)
      : Promise.resolve({ data: [] as any[] }),
  ])

  const star = (topSquad || [])[0] as any
  const starName = star?.players
    ? `${star.players.first_name} ${star.players.last_name}`.trim()
    : 'o destaque do elenco'
  const starOvr = star?.current_overall ?? star?.players?.overall ?? 78
  const youngster = ((topSquad || []) as any[]).find((p) => (p.players?.age || 30) <= 22)
  const youngsterName = youngster?.players
    ? `${youngster.players.first_name} ${youngster.players.last_name}`.trim()
    : null

  const table = (standings || []) as any[]
  const leaderName = unwrap(table[0]?.clubs)?.name || userClubName
  const myRankIdx = table.findIndex((r) => r.club_id === userClubId)
  const myRank = myRankIdx >= 0 ? myRankIdx + 1 : null

  // Redação Esportiva Dinâmica baseada nos dados reais do universo da carreira
  const editorialStories = [
    {
      tag: 'MERCADO & RUMORES',
      icon: Flame,
      color: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
      author: 'Fabrício Romano • Especialista em Transferências',
      title: `Clubes europeus monitoram ${starName} (${starOvr} OVR) do ${userClubName}`,
      body: `Olheiros de clubes da Espanha e Inglaterra estiveram presentes nos últimos compromissos acompanhando ${starName}. A diretoria do ${userClubName} sinaliza que só abre conversa por valores acima do mercado, mas propostas oficiais podem chegar a qualquer rodada.`,
    },
    {
      tag: 'OPINIÃO DO COMENTARISTA',
      icon: Radio,
      color: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
      author: 'Paulo Vinícius • Coluna Tática',
      title: myRank && myRank <= 4
        ? `${userClubName} de ${manager.name} encanta e entra na briga direta pelo topo`
        : `O desafio tático de ${manager.name} para fazer o ${userClubName} embalar em ${currentSeason}`,
      body: myRank && myRank <= 4
        ? `Ocupando o ${myRank}º lugar na tabela, o trabalho de ${manager.name} chama atenção pela intensidade e organização. Se mantiver a regularidade física do elenco, o ${userClubName} tem tudo para levantar taças nesta temporada.`
        : `A imprensa esportiva aponta que a temporada ${currentSeason} será uma das mais equilibradas dos últimos anos, com ${leaderName} despontando entre os favoritos. Ajustar a linha defensiva e explorar o mercado será decisivo para o ${userClubName}.`,
    },
    {
      tag: 'PANORAMA DO CAMPEONATO',
      icon: TrendingUp,
      color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
      author: 'Redação Onze Esportes',
      title: youngsterName
        ? `Joia em ascensão: ${youngsterName} ganha holofotes no ${userClubName}`
        : `Guia da Temporada ${currentSeason}: quem briga por título e vagas continentais`,
      body: youngsterName
        ? `Com pouca idade e personalidade em campo, ${youngsterName} virou assunto nas mesas-redondas. Especialistas recomendam dar minutos constantes e investir na comissão técnica para extrair todo o potencial do atleta.`
        : `Com calendário cheio envolvendo Estadual, Liga Nacional, Copa e torneios internacionais, a rotação do elenco e a saúde financeira serão os grandes diferenciais para clubes que miram o título em ${currentSeason}.`,
    },
  ]

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <Newspaper className="h-7 w-7 text-primary" />
          Notícias, Imprensa &amp; Diretoria
        </h2>
        <p className="text-muted-foreground mt-1">
          Cobertura jornalística em tempo real do seu universo, rumores de mercado e metas da diretoria.
        </p>
      </div>

      {/* Redação Esportiva Dinâmica */}
      <Card className="bg-card/45 border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Onze Esportes — Redação &amp; Análises ({formatDateBR(save.current_date)})
          </CardTitle>
          <CardDescription>
            Bastidores do mercado, opinião dos comentaristas e panorama atualizado da temporada {currentSeason}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {editorialStories.map((story) => {
            const Icon = story.icon
            return (
              <div
                key={story.title}
                className="p-4 rounded-xl border border-border bg-background/50 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <Badge variant="outline" className={`gap-1 text-[10px] font-black ${story.color}`}>
                    <Icon className="h-3 w-3" />
                    {story.tag}
                  </Badge>
                  <h3 className="font-extrabold text-sm leading-snug">{story.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{story.body}</p>
                </div>
                <div className="text-[10px] font-semibold text-muted-foreground pt-2 border-t border-border/50">
                  {story.author}
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Objetivos da Diretoria ({currentSeason})
          </CardTitle>
          <CardDescription>Metas definidas para a temporada atual</CardDescription>
        </CardHeader>
        <CardContent>
          {!objectives || objectives.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Manter estabilidade esportiva e financeira ao longo da temporada {currentSeason}.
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
          <CardTitle>Caixa de Entrada &amp; Comunicados</CardTitle>
          <CardDescription>Últimos acontecimentos oficiais da sua carreira</CardDescription>
        </CardHeader>
        <CardContent>
          {!news || news.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Nenhum comunicado oficial registrado ainda. Avance o calendário ou negocie no mercado para gerar novos eventos.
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
