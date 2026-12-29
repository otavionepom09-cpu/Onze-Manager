/**
 * Mapa de Clássicos e Rivalidades Históricas (Derby Day)
 * Reconhece automaticamente grandes clássicos no Brasil, Espanha, Inglaterra e mundo.
 */

interface DerbyInfo {
  teams: [string, string]
  name: string
}

const DERBIES: DerbyInfo[] = [
  // Brasil
  { teams: ['Corinthians', 'Palmeiras'], name: 'Derby Paulista' },
  { teams: ['Corinthians', 'São Paulo'], name: 'Majestoso' },
  { teams: ['Corinthians', 'Santos'], name: 'Clássico Alvinegro' },
  { teams: ['Palmeiras', 'São Paulo'], name: 'Choque-Rei' },
  { teams: ['Palmeiras', 'Santos'], name: 'Clássico da Saudade' },
  { teams: ['São Paulo', 'Santos'], name: 'San-São' },
  { teams: ['Flamengo', 'Fluminense'], name: 'Fla-Flu' },
  { teams: ['Flamengo', 'Vasco'], name: 'Clássico dos Milhões' },
  { teams: ['Flamengo', 'Botafogo'], name: 'Clássico da Rivalidade' },
  { teams: ['Fluminense', 'Vasco'], name: 'Clássico dos Gigantes' },
  { teams: ['Grêmio', 'Internacional'], name: 'Gre-Nal' },
  { teams: ['Atlético Mineiro', 'Cruzeiro'], name: 'Clássico Mineiro' },
  { teams: ['Bahia', 'Vitória'], name: 'Ba-Vi' },
  { teams: ['Fortaleza', 'Ceará'], name: 'Clássico-Rei' },
  { teams: ['Athletico Paranaense', 'Coritiba'], name: 'Atletiba' },
  { teams: ['Sport Recife', 'Náutico'], name: 'Clássico dos Clássicos' },
  { teams: ['Sport Recife', 'Santa Cruz'], name: 'Clássico das Multidões' },
  { teams: ['Remo', 'Paysandu'], name: 'Re-Pa' },
  { teams: ['Guarani', 'Ponte Preta'], name: 'Derby Campineiro' },
  // Espanha
  { teams: ['Real Madrid', 'Barcelona'], name: 'El Clásico' },
  { teams: ['Real Madrid', 'Atlético de Madrid'], name: 'Derbi Madrileño' },
  { teams: ['Sevilla', 'Real Betis'], name: 'El Gran Derbi' },
  { teams: ['Athletic Club', 'Real Sociedad'], name: 'Derbi Vasco' },
  { teams: ['Barcelona', 'Espanyol'], name: 'Derbi Barceloní' },
  // Inglaterra
  { teams: ['Arsenal', 'Tottenham Hotspur'], name: 'North London Derby' },
  { teams: ['Liverpool', 'Everton'], name: 'Merseyside Derby' },
  { teams: ['Liverpool', 'Manchester United'], name: 'North-West Derby' },
  { teams: ['Manchester City', 'Manchester United'], name: 'Manchester Derby' },
  { teams: ['Chelsea', 'Arsenal'], name: 'London Derby' },
  // Mundo
  { teams: ['River Plate', 'Boca Juniors'], name: 'Superclásico' },
  { teams: ['Inter Milan', 'AC Milan'], name: 'Derby della Madonnina' },
  { teams: ['Bayern Munich', 'Borussia Dortmund'], name: 'Der Klassiker' },
  { teams: ['Benfica', 'Sporting CP'], name: 'Derby de Lisboa' },
  { teams: ['Benfica', 'FC Porto'], name: 'O Clássico' },
  { teams: ['Nacional', 'Peñarol'], name: 'Clásico del Fútbol Uruguayo' },
]

export function getDerbyName(homeName?: string | null, awayName?: string | null): string | null {
  if (!homeName || !awayName) return null
  const h = homeName.trim().toLowerCase()
  const a = awayName.trim().toLowerCase()
  for (const d of DERBIES) {
    const t1 = d.teams[0].toLowerCase()
    const t2 = d.teams[1].toLowerCase()
    if ((h === t1 && a === t2) || (h === t2 && a === t1)) {
      return d.name
    }
  }
  return null
}
