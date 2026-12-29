import fs from 'node:fs'
import path from 'node:path'

function normalizeName(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(fc|sc|ec|ac|cf|cd|ud|sd|rcd|rc|ca|ad|afc|cfc|sfc|se|cr|aa|ae|ce|ue|clube|club|esporte|futebol|sport|de|do|da|dos|das|la|el|del|los|las|real|atletico|athletic|united|city|town|rovers|wanderers|albion|hotspur|county|argyle|orient|stanley|moors|forest|palace|villa|wednesday|end|rangers|athletic)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function strictNormalize(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
}

const MANUAL_ALIASES = {
  'athletico paranaense': 'athletico-pr',
  'atletico mineiro': 'atletico-mg',
  'atletico goianiense': 'atletico-go',
  'vasco': 'vasco da gama',
  'sport recife': 'sport',
  'america mineiro': 'america-mg',
  'america de natal': 'america-rn',
  'botafogo-sp': 'botafogo-sp',
  'botafogo-pb': 'botafogo-pb',
  'operario-pr': 'operario-pr',
  'ypiranga-rs': 'ypiranga-rs',
  'sao jose-rs': 'sao jose-rs',
  'athletic club-mg': 'athletic club',
  'portuguesa-rj': 'portuguesa-rj',
  'brasil de pelotas': 'brasil de pelotas',
  'inter de limeira': 'inter de limeira',
  'wolverhampton': 'wolverhampton wanderers',
  'brighton': 'brighton & hove albion',
  'mk dons': 'milton keynes dons',
  'halifax town': 'fc halifax town',
  'fylde': 'afc fylde',
  'inter milan': 'internazionale',
  'atletico de madrid': 'atletico madrid',
  'deportivo la coruna': 'deportivo la coruna',
  'nastic de tarragona': 'gimnastic de tarragona',
  'celta de vigo': 'celta vigo',
  'alaves': 'deportivo alaves',
  'club america': 'america',
  'cf monterrey': 'monterrey',
  'nacional': 'nacional',
  'penarol': 'penarol',
  'al-hilal': 'al hilal',
  'al-nassr': 'al nassr',
  'al-ittihad': 'al ittihad',
  'vitoria de guimaraes': 'vitoria guimaraes',
  'bayer leverkusen': 'bayer leverkusen',
  'borussia monchengladbach': 'borussia monchengladbach',
  'mainz 05': 'mainz',
  '1. fc heidenheim': '1. fc heidenheim 1846',
  'olympique de marseille': 'marseille',
  'olympique lyonnais': 'lyon',
  'stade rennais': 'rennes',
  'stade de reims': 'reims',
  'stade brestois 29': 'brest',
  'as saint-etienne': 'st etienne',
  'estudiantes de la plata': 'estudiantes',
  'talleres de cordoba': 'talleres',
  'velez sarsfield': 'velez sarsfield',
}

const ESPN_LEAGUES = [
  'bra.1', 'bra.2', 'bra.3', 'bra.copa_do_brasil', 'bra.camp.paulista', 'bra.camp.carioca',
  'bra.camp.mineiro', 'bra.camp.gaucho', 'bra.camp.baiano', 'bra.camp.pernambucano', 'bra.camp.cearense',
  'esp.1', 'esp.2', 'esp.copa_del_rey',
  'eng.1', 'eng.2', 'eng.3', 'eng.4', 'eng.5', 'eng.fa',
  'ita.1', 'ita.2', 'ger.1', 'ger.2', 'fra.1', 'fra.2',
  'por.1', 'arg.1', 'ned.1', 'mex.1', 'ksa.1', 'usa.1',
  'uru.1', 'col.1', 'chi.1', 'jpn.1',
  'conmebol.libertadores', 'conmebol.sudamericana', 'uefa.champions', 'uefa.europa', 'fifa.cwc',
]

async function main() {
  const env = fs.readFileSync('.env.local', 'utf8')
  const url = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)[1].trim()
  const key = env.match(/NEXT_PUBLIC_SUPABASE_ANON_KEY=(.*)/)[1].trim()
  const clubs = await fetch(`${url}/rest/v1/clubs?select=id,name,short_name,countries(code)&limit=1000`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  }).then((r) => r.json())

  console.log(`Carregados ${clubs.length} clubes do banco. Buscando escudos em ${ESPN_LEAGUES.length} ligas...`)

  const espnTeams = []
  const seenEspnId = new Set()

  for (let i = 0; i < ESPN_LEAGUES.length; i += 6) {
    const batch = ESPN_LEAGUES.slice(i, i + 6)
    const results = await Promise.all(
      batch.map(async (slug) => {
        try {
          const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/teams?limit=200`)
          if (!r.ok) return []
          const j = await r.json()
          return j?.sports?.[0]?.leagues?.[0]?.teams || []
        } catch {
          return []
        }
      })
    )
    for (const list of results) {
      for (const item of list) {
        const t = item?.team
        const logo = t?.logos?.[0]?.href
        if (t?.id && logo && !seenEspnId.has(t.id)) {
          seenEspnId.add(t.id)
          espnTeams.push({
            id: t.id,
            displayName: t.displayName || '',
            shortDisplayName: t.shortDisplayName || '',
            name: t.name || '',
            logo,
            strict: [
              strictNormalize(t.displayName),
              strictNormalize(t.shortDisplayName),
              strictNormalize(t.name),
            ].filter(Boolean),
            loose: [
              normalizeName(t.displayName),
              normalizeName(t.shortDisplayName),
              normalizeName(t.name),
            ].filter((x) => x.length >= 3),
          })
        }
      }
    }
  }

  console.log(`Pool ESPN coletado: ${espnTeams.length} clubes únicos com escudo PNG.`)

  const crestMap = {}
  const missing = []

  for (const club of clubs) {
    const lower = club.name.trim().toLowerCase()
    const plain = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const alias = MANUAL_ALIASES[plain] || plain
    const sTarget = strictNormalize(alias)
    const sOrig = strictNormalize(club.name)
    const lTarget = normalizeName(alias)

    // 1. Match exato normalizado
    let match = espnTeams.find((e) => e.strict.includes(sTarget) || e.strict.includes(sOrig))

    // 2. Match por substring segura (evita conflitos como "botafogo" vs "botafogo-sp")
    if (!match && sTarget.length >= 5) {
      match = espnTeams.find((e) =>
        e.strict.some((st) => st === sTarget || (st.includes(sTarget) && Math.abs(st.length - sTarget.length) <= 5))
      )
    }

    // 3. Match sem stopwords
    if (!match && lTarget.length >= 4) {
      match = espnTeams.find((e) => e.loose.includes(lTarget))
    }

    if (match) {
      crestMap[lower] = match.logo
    } else {
      missing.push(club)
    }
  }

  console.log(`Match via ESPN: ${Object.keys(crestMap).length}/${clubs.length} clubes. Buscando ${missing.length} restantes via TheSportsDB...`)

  // Fallback TheSportsDB (key 123) para os clubes restantes (Série D / Tercera Federación)
  for (let i = 0; i < missing.length; i += 4) {
    const chunk = missing.slice(i, i + 4)
    await Promise.all(
      chunk.map(async (club) => {
        try {
          const r = await fetch(
            `https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(club.name)}`
          )
          if (!r.ok) return
          const j = await r.json()
          const teams = j?.teams || []
          const soccer = teams.find((t) => t.strSport === 'Soccer' && (t.strBadge || t.strTeamBadge))
          if (soccer) {
            crestMap[club.name.trim().toLowerCase()] = soccer.strBadge || soccer.strTeamBadge
          }
        } catch {
          // ignore
        }
      })
    )
    await new Promise((r) => setTimeout(r, 120))
  }

  const totalFound = Object.keys(crestMap).length
  const stillMissing = clubs.filter((c) => !crestMap[c.name.trim().toLowerCase()]).map((c) => c.name)

  console.log(`\n=== RESULTADO FINAL ESCUDOS REAIS ===`)
  console.log(`Encontrados: ${totalFound}/${clubs.length} (${Math.round((totalFound / clubs.length) * 100)}%)`)
  console.log(`Sem escudo externo (usam fallback SVG heráldico): ${stillMissing.length}`)
  if (stillMissing.length > 0) console.log('Restantes:', stillMissing.slice(0, 30).join(', '))

  // Ordena chaves para arquivo limpo
  const sortedEntries = Object.entries(crestMap).sort(([a], [b]) => a.localeCompare(b))
  const tsContent = [
    `// Gerado automaticamente via scripts/real-players/fetch-club-crests.mjs`,
    `// Cobertura: ${totalFound}/${clubs.length} clubes com escudo real em PNG`,
    `export const CLUB_CREST_URLS: Record<string, string> = {`,
    ...sortedEntries.map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`),
    `}`,
    ``,
  ].join('\n')

  fs.writeFileSync(path.resolve('src/lib/constants/clubCrestUrls.ts'), tsContent)
  console.log('Salvo em src/lib/constants/clubCrestUrls.ts')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
