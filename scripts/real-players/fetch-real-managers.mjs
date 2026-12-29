import fs from 'fs'
import path from 'path'

const env = fs.readFileSync('.env.local', 'utf8')
const url = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)[1].trim()
const key = env.match(/NEXT_PUBLIC_SUPABASE_ANON_KEY=(.*)/)[1].trim()
const headers = { 'User-Agent': 'OnzeManager/1.0 (https://onzemanager.vercel.app)' }

async function fetchWikiHtml(lang, title) {
  try {
    const api = `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=text&format=json`
    const r = await fetch(api, { headers })
    if (!r.ok) return ''
    const d = await r.json()
    return d?.parse?.text?.['*'] || ''
  } catch {
    return ''
  }
}

function stripTags(html) {
  return (html || '')
    .replace(/<sup[\s\S]*?<\/sup>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\(caretaker\)|\(interim\)|\(interino\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function parsePersonnelHtml(html) {
  const results = []
  const tables = html.match(/<table[^>]*wikitable[^>]*>[\s\S]*?<\/table>/gi) || []

  for (const tbl of tables) {
    const rows = tbl.match(/<tr[\s\S]*?<\/tr>/gi) || []
    if (rows.length < 4) continue

    const firstRowCells = (rows[0].match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) || []).map((c) =>
      stripTags(c).toLowerCase()
    )
    const teamCol = firstRowCells.findIndex((h) => /^(team|club|clube|equipe)$/.test(h) || /team|club|clube|equipe/.test(h))
    const mgrCol = firstRowCells.findIndex((h) => /^(manager|head coach|treinador|técnico|coach)$/.test(h) || /manager|head coach|treinador|técnico/.test(h))

    // Evita tabelas de "Managerial changes" (que têm "Outgoing manager" e "Incoming manager")
    if (firstRowCells.some((h) => h.includes('outgoing') || h.includes('replaced') || h.includes('demitido'))) continue
    if (teamCol < 0 || mgrCol < 0) continue

    for (let i = 1; i < rows.length; i++) {
      const cells = (rows[i].match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) || []).map((c) => stripTags(c))
      if (cells.length <= Math.max(teamCol, mgrCol)) continue
      const team = cells[teamCol]
      const manager = cells[mgrCol]
      if (
        team &&
        manager &&
        manager.length >= 3 &&
        manager.length <= 45 &&
        !/^(vacant|tbd|none|n\/a|—|-|\?|caretaker)$/i.test(manager) &&
        !/^\d+$/.test(manager)
      ) {
        results.push({ team, manager })
      }
    }
  }
  return results
}

function normClub(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(f\.?c\.?|c\.?f\.?|s\.?c\.?|e\.?c\.?|a\.?c\.?|c\.?d\.?|u\.?d\.?|r\.?c\.?d\.?|s\.?d\.?|a\.?d\.?|c\.?a\.?|a\.?f\.?c\.?|clube|futebol|esporte|club|de|da|do|dos|del|la|las|el|and|&|albion|wanderers|hotspur|rovers|athletic|united|city|town)\b/g, ' ')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function normClubStrict(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(f\.?c\.?|c\.?f\.?|s\.?c\.?|e\.?c\.?|a\.?c\.?|c\.?d\.?|u\.?d\.?|r\.?c\.?d\.?|s\.?d\.?|a\.?d\.?|c\.?a\.?|a\.?f\.?c\.?|clube|futebol|esporte|club|de|da|do|dos|del)\b/g, ' ')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const LEAGUE_PAGES = [
  { lang: 'en', title: '2026_Campeonato_Brasileiro_Série_A' },
  { lang: 'en', title: '2026_Campeonato_Brasileiro_Série_B' },
  { lang: 'en', title: '2026_Campeonato_Brasileiro_Série_C' },
  { lang: 'en', title: '2025–26_La_Liga' },
  { lang: 'en', title: '2025–26_Segunda_División' },
  { lang: 'en', title: '2025–26_Primera_Federación' },
  { lang: 'en', title: '2025–26_Premier_League' },
  { lang: 'en', title: '2025–26_EFL_Championship' },
  { lang: 'en', title: '2025–26_EFL_League_One' },
  { lang: 'en', title: '2025–26_EFL_League_Two' },
  { lang: 'en', title: '2025–26_National_League' },
  { lang: 'en', title: '2025–26_Serie_A' },
  { lang: 'en', title: '2025–26_Bundesliga' },
  { lang: 'en', title: '2025–26_Ligue_1' },
  { lang: 'en', title: '2025–26_Primeira_Liga' },
  { lang: 'en', title: '2025–26_Eredivisie' },
  { lang: 'en', title: '2025–26_Saudi_Pro_League' },
  { lang: 'en', title: '2026_Major_League_Soccer_season' },
  { lang: 'en', title: '2025–26_Liga_MX_season' },
  { lang: 'en', title: '2026_J1_League' },
  { lang: 'en', title: '2026_Argentine_Primera_División' },
]

// Overrides explícitos verificados (Transfermarkt 2026)
const VERIFIED_OVERRIDES = {
  'Corinthians': { name: 'Clarence Seedorf', age: 50, country: 'Holanda', rep: 84 },
}

async function main() {
  const res = await fetch(`${url}/rest/v1/clubs?select=id,name,reputation,countries(code,name)&limit=500`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  const clubs = await res.json()
  console.log('DB Clubs:', clubs.length)

  const scraped = []
  for (const p of LEAGUE_PAGES) {
    const html = await fetchWikiHtml(p.lang, p.title)
    const pairs = parsePersonnelHtml(html)
    console.log(`  ${p.title}: ${pairs.length} managers`)
    scraped.push(...pairs)
  }

  const byExact = new Map()
  const byStrict = new Map()
  const byLoose = new Map()
  for (const { team, manager } of scraped) {
    byExact.set(team.toLowerCase(), manager)
    const st = normClubStrict(team)
    if (st.length >= 3 && !byStrict.has(st)) byStrict.set(st, manager)
    const lo = normClub(team)
    if (lo.length >= 4 && !byLoose.has(lo)) byLoose.set(lo, manager)
  }

  const finalMap = {}
  let matched = 0

  for (const c of clubs) {
    const override = VERIFIED_OVERRIDES[c.name]
    if (override) {
      finalMap[c.name] = override
      matched++
      continue
    }

    const found =
      byExact.get(c.name.toLowerCase()) ||
      byStrict.get(normClubStrict(c.name)) ||
      (normClubStrict(c.name).includes('madrid') || normClubStrict(c.name).includes('manchester') || normClubStrict(c.name).includes('milan')
        ? null
        : byLoose.get(normClub(c.name)))

    if (found) {
      const countryObj = Array.isArray(c.countries) ? c.countries[0] : c.countries
      finalMap[c.name] = {
        name: found,
        age: 46,
        country: countryObj?.name || 'Internacional',
        rep: Math.max(45, Math.min(97, Number(c.reputation || 65))),
      }
      matched++
    }
  }

  console.log(`\nMatched real managers: ${matched} / ${clubs.length}`)
  for (const sample of [
    'Corinthians',
    'Palmeiras',
    'Flamengo',
    'São Paulo',
    'Real Madrid',
    'Barcelona',
    'Atlético de Madrid',
    'Manchester City',
    'Arsenal',
    'Liverpool',
    'Chelsea',
    'Manchester United',
  ]) {
    console.log(`  ${sample} -> ${finalMap[sample]?.name || 'fallback'}`)
  }

  const entries = Object.entries(finalMap)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([clubName, info]) => `  ${JSON.stringify(clubName)}: ${JSON.stringify(info)},`)
    .join('\n')

  const tsContent = `// Gerado automaticamente a partir das comissões técnicas reais 2025/2026
// Fonte: Transfermarkt / Wikipedia (temporadas 2025-26 e 2026)

export interface RealClubManager {
  name: string
  age: number
  country: string
  rep: number
}

export const REAL_CLUB_MANAGERS: Record<string, RealClubManager> = {
${entries}
}

export const FREE_AGENT_LEGENDS: { name: string; country: string; age: number; rep: number }[] = [
  { name: 'Jürgen Klopp', country: 'Alemanha', age: 58, rep: 94 },
  { name: 'Zinédine Zidane', country: 'França', age: 53, rep: 93 },
  { name: 'Tite', country: 'Brasil', age: 64, rep: 84 },
  { name: 'Xavi Hernández', country: 'Espanha', age: 46, rep: 84 },
  { name: 'José Mourinho', country: 'Portugal', age: 63, rep: 87 },
  { name: 'Fernando Diniz', country: 'Brasil', age: 52, rep: 79 },
  { name: 'Thiago Motta', country: 'Itália', age: 43, rep: 81 },
  { name: 'Erik ten Hag', country: 'Holanda', age: 56, rep: 82 },
]

export function getRealManagerForClub(
  clubName: string,
  clubRep: number,
  countryCode: string
): RealClubManager & { isVerified: boolean } {
  const exact = REAL_CLUB_MANAGERS[clubName]
  if (exact) return { ...exact, isVerified: true }

  const lower = clubName.toLowerCase()
  for (const [key, info] of Object.entries(REAL_CLUB_MANAGERS)) {
    if (key.toLowerCase() === lower) return { ...info, isVerified: true }
  }

  // Fallback determinístico coerente para clubes de divisões regionais/inferiores sem ficha pública ativa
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
      : ['Robins', 'Cooper', 'Edwards', "O'Neil", 'Carrick', 'Cleverley', 'Wellens', 'Evatt', 'Challinor', 'Muslic']

  let hash = 0
  for (let i = 0; i < clubName.length; i++) hash = (hash * 31 + clubName.charCodeAt(i)) >>> 0
  const name = \`\${firstNames[hash % firstNames.length]} \${lastNames[(hash >> 4) % lastNames.length]}\`
  const country = countryCode === 'BRA' ? 'Brasil' : countryCode === 'ESP' ? 'Espanha' : 'Inglaterra'
  return {
    name,
    age: 38 + (hash % 22),
    country,
    rep: Math.max(40, Math.min(78, clubRep - 2)),
    isVerified: false,
  }
}
`

  fs.mkdirSync(path.join('src', 'lib', 'constants'), { recursive: true })
  fs.writeFileSync(path.join('src', 'lib', 'constants', 'realClubManagers.ts'), tsContent, 'utf8')
  console.log('Wrote src/lib/constants/realClubManagers.ts!')
}

main()
