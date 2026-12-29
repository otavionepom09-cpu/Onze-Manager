import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Crown, UserCheck } from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

const REAL_CLUB_MANAGERS: Record<string, { name: string; rep: number }> = {
  // Brasil Série A & B
  'Corinthians': { name: 'Dorival Júnior', rep: 82 },
  'Palmeiras': { name: 'Abel Ferreira', rep: 88 },
  'Flamengo': { name: 'Filipe Luís', rep: 84 },
  'São Paulo': { name: 'Luis Zubeldía', rep: 81 },
  'Botafogo': { name: 'Renato Paiva', rep: 80 },
  'Internacional': { name: 'Roger Machado', rep: 80 },
  'Atlético Mineiro': { name: 'Cuca', rep: 81 },
  'Atlético-MG': { name: 'Cuca', rep: 81 },
  'Cruzeiro': { name: 'Leonardo Jardim', rep: 82 },
  'Grêmio': { name: 'Gustavo Quinteros', rep: 79 },
  'Fluminense': { name: 'Renato Gaúcho', rep: 82 },
  'Santos': { name: 'Pedro Caixinha', rep: 78 },
  'Vasco da Gama': { name: 'Fábio Carille', rep: 76 },
  'Bahia': { name: 'Rogério Ceni', rep: 80 },
  'Fortaleza': { name: 'Juan Pablo Vojvoda', rep: 83 },
  'Red Bull Bragantino': { name: 'Fernando Seabra', rep: 75 },
  'Athletico Paranaense': { name: 'Maurício Barbieri', rep: 75 },
  'Vitória': { name: 'Thiago Carpini', rep: 75 },
  'Juventude': { name: 'Fábio Matias', rep: 73 },
  'Sport': { name: 'Pepa', rep: 74 },
  'Ceará': { name: 'Léo Condé', rep: 74 },
  'Mirassol': { name: 'Rafael Guanaes', rep: 72 },
  'Goiás': { name: 'Vagner Mancini', rep: 74 },
  'Coritiba': { name: 'Mozart', rep: 72 },
  // Espanha LaLiga
  'Real Madrid': { name: 'Carlo Ancelotti', rep: 96 },
  'Barcelona': { name: 'Hansi Flick', rep: 92 },
  'Atlético de Madrid': { name: 'Diego Simeone', rep: 91 },
  'Athletic Club': { name: 'Ernesto Valverde', rep: 84 },
  'Real Sociedad': { name: 'Imanol Alguacil', rep: 82 },
  'Real Betis': { name: 'Manuel Pellegrini', rep: 85 },
  'Villarreal': { name: 'Marcelino García', rep: 83 },
  'Sevilla': { name: 'García Pimienta', rep: 79 },
  'Girona': { name: 'Míchel Sánchez', rep: 82 },
  'Valencia': { name: 'Carlos Corberán', rep: 77 },
  'Celta de Vigo': { name: 'Claudio Giráldez', rep: 77 },
  'Osasuna': { name: 'Vicente Moreno', rep: 76 },
  'Mallorca': { name: 'Jagoba Arrasate', rep: 78 },
  'Getafe': { name: 'José Bordalás', rep: 78 },
  'Rayo Vallecano': { name: 'Iñigo Pérez', rep: 76 },
  // Inglaterra Premier League
  'Manchester City': { name: 'Pep Guardiola', rep: 97 },
  'Arsenal': { name: 'Mikel Arteta', rep: 90 },
  'Liverpool': { name: 'Arne Slot', rep: 91 },
  'Chelsea': { name: 'Enzo Maresca', rep: 84 },
  'Manchester United': { name: 'Ruben Amorim', rep: 86 },
  'Tottenham Hotspur': { name: 'Ange Postecoglou', rep: 83 },
  'Aston Villa': { name: 'Unai Emery', rep: 87 },
  'Newcastle United': { name: 'Eddie Howe', rep: 84 },
  'Brighton': { name: 'Fabian Hürzeler', rep: 80 },
  'West Ham United': { name: 'Graham Potter', rep: 80 },
  'Fulham': { name: 'Marco Silva', rep: 80 },
  'Crystal Palace': { name: 'Oliver Glasner', rep: 81 },
  'Brentford': { name: 'Thomas Frank', rep: 81 },
  'Nottingham Forest': { name: 'Nuno Espírito Santo', rep: 82 },
  'Everton': { name: 'David Moyes', rep: 81 },
  'Bournemouth': { name: 'Andoni Iraola', rep: 82 },
  'Wolverhampton': { name: 'Vítor Pereira', rep: 79 },
}

const FREE_AGENT_LEGENDS = [
  { name: 'Jürgen Klopp', country: 'Alemanha', rep: 94 },
  { name: 'Zinédine Zidane', country: 'França', rep: 93 },
  { name: 'Tite', country: 'Brasil', rep: 84 },
  { name: 'Fernando Diniz', country: 'Brasil', rep: 79 },
  { name: 'Xavi Hernández', country: 'Espanha', rep: 84 },
]

function findRealManagerForClub(clubName: string, clubRep: number, countryCode: string): { name: string; rep: number } {
  for (const [key, info] of Object.entries(REAL_CLUB_MANAGERS)) {
    if (clubName.toLowerCase().includes(key.toLowerCase())) {
      return info
    }
  }
  // Técnico coerente determinístico para clubes de divisões inferiores sem cadastro fixo
  const firstNames =
    countryCode === 'BRA'
      ? ['Eduardo', 'Marcelo', 'Ricardo', 'Paulo', 'Cláudio', 'Rodrigo', 'Gilson', 'Hélio', 'Sérgio', 'Márcio']
      : countryCode === 'ESP'
      ? ['Javier', 'Carlos', 'Rubén', 'Sergio', 'Luis', 'Paco', 'Miguel', 'Alberto', 'Raúl', 'David']
      : ['Mark', 'Steve', 'Paul', 'Gary', 'Michael', 'Chris', 'John', 'Liam', 'Matt', 'Rob']
  const lastNames =
    countryCode === 'BRA'
      ? ['Baptista', 'Chamusca', 'Catalá', 'Soares', 'Tencati', 'Júnior', 'Kleina', 'dos Anjos', 'Guedes', 'Fernandes']
      : countryCode === 'ESP'
      ? ['Calleja', 'Albés', 'Ramis', 'López', 'Escribá', 'García', 'Fernández', 'Martínez', 'Sanz', 'Vidal']
      : ['Robins', 'Cooper', 'Edwards', 'O\'Neil', 'Carrick', 'Cleverley', 'Wellens', 'Evatt', 'Challinor', 'Muslic']
  let hash = 0
  for (let i = 0; i < clubName.length; i++) hash = (hash * 31 + clubName.charCodeAt(i)) >>> 0
  const name = `${firstNames[hash % firstNames.length]} ${lastNames[(hash >> 4) % lastNames.length]}`
  return { name, rep: Math.max(40, Math.min(78, clubRep - 2)) }
}

export default async function RankingPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(name, reputation, club_id, clubs(name, countries(name, code)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userManager: any = save.managers[0]
  const userClubId = userManager.club_id
  const userClubObj = unwrap(userManager.clubs)
  const userClubName = userClubObj?.name || 'Seu Clube'
  const userCountryName = unwrap(userClubObj?.countries)?.name || '—'

  const { data: allClubs } = await supabase
    .from('clubs')
    .select('id, name, reputation, countries!inner(name, code, is_playable)')
    .eq('countries.is_playable', true)
    .order('reputation', { ascending: false })
    .limit(120)

  const aiEntries: { name: string; club: string; country: string; rep: number; isUser: boolean; isFreeAgent?: boolean }[] = []

  for (const c of (allClubs || []) as any[]) {
    const country = unwrap(c.countries)
    const mgr = findRealManagerForClub(c.name, Number(c.reputation || 60), country?.code || 'BRA')
    if (c.id === userClubId) {
      // Técnico anterior do clube escolhido pelo usuário vai automaticamente para Livre no Mercado!
      aiEntries.push({
        name: mgr.name,
        club: `Sem Clube (ex-${c.name})`,
        country: country?.name || '—',
        rep: mgr.rep,
        isUser: false,
        isFreeAgent: true,
      })
    } else {
      aiEntries.push({
        name: mgr.name,
        club: c.name,
        country: country?.name || '—',
        rep: mgr.rep,
        isUser: false,
      })
    }
  }

  for (const leg of FREE_AGENT_LEGENDS) {
    aiEntries.push({
      name: leg.name,
      club: 'Sem Clube (Livre no Mercado)',
      country: leg.country,
      rep: leg.rep,
      isUser: false,
      isFreeAgent: true,
    })
  }

  const ranking = [
    ...aiEntries,
    {
      name: userManager.name,
      club: userClubName,
      country: userCountryName,
      rep: userManager.reputation || 20,
      isUser: true,
      isFreeAgent: false,
    },
  ].sort((a, b) => b.rep - a.rep)

  const userPos = ranking.findIndex((r) => r.isUser) + 1
  const displacedManager = aiEntries.find((e) => e.isFreeAgent && e.club.includes(`ex-${userClubName}`))

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Crown className="h-7 w-7 text-primary" />
            Ranking Mundial de Técnicos ({ranking.length})
          </h2>
          <p className="text-muted-foreground mt-1">
            Sua posição atual no universo: <span className="text-primary font-bold">#{userPos}</span> de {ranking.length} treinadores ativos
          </p>
        </div>
      </div>

      {displacedManager && (
        <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/10 text-xs flex items-center gap-2.5">
          <UserCheck className="h-4 w-4 text-primary shrink-0" />
          <span>
            Ao assumir o <strong>{userClubName}</strong>, o técnico anterior <strong>{displacedManager.name}</strong> (Rep. {displacedManager.rep}) ficou <strong>Livre no Mercado</strong> e pode ser contratado por outros clubes!
          </span>
        </div>
      )}

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Classificação Global por Reputação</CardTitle>
          <CardDescription>Técnicos reais e ativos de Brasil, Espanha, Inglaterra + agentes livres</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative w-full overflow-auto max-h-[65vh]">
            <table className="w-full caption-bottom text-sm">
              <thead className="sticky top-0 bg-card z-10">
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
                    key={`${row.name}-${row.club}-${idx}`}
                    className={`border-b border-border/50 ${
                      row.isUser ? 'bg-primary/15 font-bold' : ''
                    }`}
                  >
                    <td className="p-3">{idx + 1}º</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span>{row.name}</span>
                        {row.isUser && <Badge>Você</Badge>}
                        {row.isFreeAgent && (
                          <Badge variant="outline" className="text-[10px] border-amber-400/50 text-amber-300">
                            Livre
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {!row.isFreeAgent && <ClubCrest name={row.club} size={20} />}
                        <span>{row.club}</span>
                      </div>
                    </td>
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
