import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { generateRealisticAttributes } from './lib/attributes.mjs'
import {
  REFERENCE_DATE,
  calculateAgeAtReference,
  fetchClubSquadFromWiki,
  fetchWikidataEntitiesBatch,
  resolvePlayerPositions,
  resolveWikidataIdsBatch,
  sleep,
  splitPlayerName,
} from './lib/wiki-etl.mjs'

function deterministicUuid(seed) {
  const hash = crypto.createHash('md5').update(`onze-manager:${seed}`).digest('hex')
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}

const INTL_COMPETITIONS = [
  { code: 'ITA', name: 'Serie A', tier: 1, reputation: 88 },
  { code: 'GER', name: 'Bundesliga', tier: 1, reputation: 87 },
  { code: 'FRA', name: 'Ligue 1', tier: 1, reputation: 83 },
  { code: 'POR', name: 'Primeira Liga', tier: 1, reputation: 78 },
  { code: 'ARG', name: 'Liga Profesional', tier: 1, reputation: 78 },
  { code: 'NED', name: 'Eredivisie', tier: 1, reputation: 77 },
  { code: 'KSA', name: 'Saudi Pro League', tier: 1, reputation: 76 },
  { code: 'USA', name: 'Major League Soccer', tier: 1, reputation: 72 },
  { code: 'MEX', name: 'Liga MX', tier: 1, reputation: 74 },
  { code: 'URU', name: 'Primera División (URU)', tier: 1, reputation: 68 },
  { code: 'COL', name: 'Categoría Primera A', tier: 1, reputation: 70 },
  { code: 'CHI', name: 'Primera División (CHI)', tier: 1, reputation: 68 },
  { code: 'JPN', name: 'J1 League', tier: 1, reputation: 70 },
]

const INTL_CLUBS = [
  // ITÁLIA — Serie A (20)
  { country: 'ITA', name: 'Inter Milan', short: 'INT', rep: 90, wiki: 'Inter Milan', balance: 75000000 },
  { country: 'ITA', name: 'AC Milan', short: 'ACM', rep: 87, wiki: 'AC Milan', balance: 65000000 },
  { country: 'ITA', name: 'Juventus', short: 'JUV', rep: 88, wiki: 'Juventus FC', balance: 70000000 },
  { country: 'ITA', name: 'Napoli', short: 'NAP', rep: 86, wiki: 'SSC Napoli', balance: 60000000 },
  { country: 'ITA', name: 'Atalanta', short: 'ATA', rep: 85, wiki: 'Atalanta BC', balance: 50000000 },
  { country: 'ITA', name: 'AS Roma', short: 'ROM', rep: 83, wiki: 'AS Roma', balance: 45000000 },
  { country: 'ITA', name: 'Lazio', short: 'LAZ', rep: 82, wiki: 'SS Lazio', balance: 40000000 },
  { country: 'ITA', name: 'Fiorentina', short: 'FIO', rep: 80, wiki: 'ACF Fiorentina', balance: 35000000 },
  { country: 'ITA', name: 'Bologna', short: 'BOL', rep: 79, wiki: 'Bologna FC 1909', balance: 30000000 },
  { country: 'ITA', name: 'Torino', short: 'TOR', rep: 76, wiki: 'Torino FC', balance: 25000000 },
  { country: 'ITA', name: 'Udinese', short: 'UDI', rep: 75, wiki: 'Udinese Calcio', balance: 22000000 },
  { country: 'ITA', name: 'Genoa', short: 'GEN', rep: 74, wiki: 'Genoa CFC', balance: 20000000 },
  { country: 'ITA', name: 'Cagliari', short: 'CAG', rep: 73, wiki: 'Cagliari Calcio', balance: 18000000 },
  { country: 'ITA', name: 'Lecce', short: 'LEC', rep: 72, wiki: 'US Lecce', balance: 16000000 },
  { country: 'ITA', name: 'Parma', short: 'PAR', rep: 73, wiki: 'Parma Calcio 1913', balance: 18000000 },
  { country: 'ITA', name: 'Hellas Verona', short: 'VER', rep: 73, wiki: 'Hellas Verona FC', balance: 16000000 },
  { country: 'ITA', name: 'Como', short: 'COM', rep: 75, wiki: 'Como 1907', balance: 30000000 },
  { country: 'ITA', name: 'Venezia', short: 'VEN', rep: 71, wiki: 'Venezia FC', balance: 14000000 },
  { country: 'ITA', name: 'Empoli', short: 'EMP', rep: 72, wiki: 'Empoli FC', balance: 15000000 },
  { country: 'ITA', name: 'Monza', short: 'MON', rep: 72, wiki: 'AC Monza', balance: 16000000 },

  // ALEMANHA — Bundesliga (18)
  { country: 'GER', name: 'Bayern Munich', short: 'BAY', rep: 93, wiki: 'FC Bayern Munich', balance: 110000000 },
  { country: 'GER', name: 'Bayer Leverkusen', short: 'LEV', rep: 88, wiki: 'Bayer 04 Leverkusen', balance: 65000000 },
  { country: 'GER', name: 'Borussia Dortmund', short: 'BVB', rep: 87, wiki: 'Borussia Dortmund', balance: 70000000 },
  { country: 'GER', name: 'RB Leipzig', short: 'RBL', rep: 85, wiki: 'RB Leipzig', balance: 65000000 },
  { country: 'GER', name: 'VfB Stuttgart', short: 'STU', rep: 81, wiki: 'VfB Stuttgart', balance: 38000000 },
  { country: 'GER', name: 'Eintracht Frankfurt', short: 'SGE', rep: 82, wiki: 'Eintracht Frankfurt', balance: 42000000 },
  { country: 'GER', name: 'SC Freiburg', short: 'SCF', rep: 78, wiki: 'SC Freiburg', balance: 28000000 },
  { country: 'GER', name: 'VfL Wolfsburg', short: 'WOB', rep: 78, wiki: 'VfL Wolfsburg', balance: 35000000 },
  { country: 'GER', name: 'Borussia Mönchengladbach', short: 'BMG', rep: 77, wiki: 'Borussia Mönchengladbach', balance: 26000000 },
  { country: 'GER', name: 'Werder Bremen', short: 'SVW', rep: 76, wiki: 'SV Werder Bremen', balance: 22000000 },
  { country: 'GER', name: 'TSG Hoffenheim', short: 'TSG', rep: 76, wiki: 'TSG 1899 Hoffenheim', balance: 26000000 },
  { country: 'GER', name: 'Mainz 05', short: 'M05', rep: 76, wiki: '1. FSV Mainz 05', balance: 20000000 },
  { country: 'GER', name: 'Union Berlin', short: 'FCU', rep: 75, wiki: '1. FC Union Berlin', balance: 22000000 },
  { country: 'GER', name: 'FC Augsburg', short: 'FCA', rep: 74, wiki: 'FC Augsburg', balance: 18000000 },
  { country: 'GER', name: 'FC St. Pauli', short: 'STP', rep: 72, wiki: 'FC St. Pauli', balance: 15000000 },
  { country: 'GER', name: '1. FC Heidenheim', short: 'HDH', rep: 72, wiki: '1. FC Heidenheim', balance: 14000000 },
  { country: 'GER', name: 'Holstein Kiel', short: 'KIE', rep: 71, wiki: 'Holstein Kiel', balance: 12000000 },
  { country: 'GER', name: 'VfL Bochum', short: 'BOC', rep: 72, wiki: 'VfL Bochum', balance: 14000000 },

  // FRANÇA — Ligue 1 (18)
  { country: 'FRA', name: 'Paris Saint-Germain', short: 'PSG', rep: 92, wiki: 'Paris Saint-Germain FC', balance: 140000000 },
  { country: 'FRA', name: 'Olympique de Marseille', short: 'OM', rep: 83, wiki: 'Olympique de Marseille', balance: 45000000 },
  { country: 'FRA', name: 'AS Monaco', short: 'ASM', rep: 83, wiki: 'AS Monaco FC', balance: 50000000 },
  { country: 'FRA', name: 'Lille OSC', short: 'LIL', rep: 82, wiki: 'Lille OSC', balance: 38000000 },
  { country: 'FRA', name: 'Olympique Lyonnais', short: 'OL', rep: 81, wiki: 'Olympique Lyonnais', balance: 38000000 },
  { country: 'FRA', name: 'OGC Nice', short: 'NIC', rep: 79, wiki: 'OGC Nice', balance: 32000000 },
  { country: 'FRA', name: 'RC Lens', short: 'LEN', rep: 78, wiki: 'RC Lens', balance: 28000000 },
  { country: 'FRA', name: 'Stade Rennais', short: 'REN', rep: 78, wiki: 'Stade Rennais FC', balance: 30000000 },
  { country: 'FRA', name: 'RC Strasbourg', short: 'STR', rep: 76, wiki: 'RC Strasbourg Alsace', balance: 25000000 },
  { country: 'FRA', name: 'Toulouse FC', short: 'TFC', rep: 74, wiki: 'Toulouse FC', balance: 18000000 },
  { country: 'FRA', name: 'Stade de Reims', short: 'REI', rep: 74, wiki: 'Stade de Reims', balance: 18000000 },
  { country: 'FRA', name: 'Stade Brestois 29', short: 'BRE', rep: 76, wiki: 'Stade Brestois 29', balance: 18000000 },
  { country: 'FRA', name: 'FC Nantes', short: 'NAN', rep: 73, wiki: 'FC Nantes', balance: 16000000 },
  { country: 'FRA', name: 'Montpellier HSC', short: 'MHS', rep: 72, wiki: 'Montpellier HSC', balance: 14000000 },
  { country: 'FRA', name: 'AJ Auxerre', short: 'AJA', rep: 72, wiki: 'AJ Auxerre', balance: 14000000 },
  { country: 'FRA', name: 'AS Saint-Étienne', short: 'ASS', rep: 72, wiki: 'AS Saint-Étienne', balance: 15000000 },
  { country: 'FRA', name: 'Angers SCO', short: 'ANG', rep: 70, wiki: 'Angers SCO', balance: 12000000 },
  { country: 'FRA', name: 'Le Havre AC', short: 'HAC', rep: 70, wiki: 'Le Havre AC', balance: 12000000 },

  // PORTUGAL — Primeira Liga (10)
  { country: 'POR', name: 'Benfica', short: 'SLB', rep: 85, wiki: 'S.L. Benfica', balance: 55000000 },
  { country: 'POR', name: 'FC Porto', short: 'FCP', rep: 84, wiki: 'FC Porto', balance: 50000000 },
  { country: 'POR', name: 'Sporting CP', short: 'SCP', rep: 85, wiki: 'Sporting CP', balance: 52000000 },
  { country: 'POR', name: 'SC Braga', short: 'SCB', rep: 78, wiki: 'S.C. Braga', balance: 25000000 },
  { country: 'POR', name: 'Vitória de Guimarães', short: 'VSC', rep: 74, wiki: 'Vitória S.C.', balance: 14000000 },
  { country: 'POR', name: 'Famalicão', short: 'FAM', rep: 71, wiki: 'F.C. Famalicão', balance: 10000000 },
  { country: 'POR', name: 'Rio Ave', short: 'RIO', rep: 70, wiki: 'Rio Ave F.C.', balance: 9000000 },
  { country: 'POR', name: 'Gil Vicente', short: 'GIL', rep: 70, wiki: 'Gil Vicente F.C.', balance: 9000000 },
  { country: 'POR', name: 'Santa Clara', short: 'STC', rep: 70, wiki: 'C.D. Santa Clara', balance: 9000000 },
  { country: 'POR', name: 'Casa Pia', short: 'CPA', rep: 69, wiki: 'Casa Pia A.C.', balance: 8000000 },

  // ARGENTINA — Liga Profesional (12)
  { country: 'ARG', name: 'River Plate', short: 'RIV', rep: 83, wiki: 'Club Atlético River Plate', balance: 35000000 },
  { country: 'ARG', name: 'Boca Juniors', short: 'BOC', rep: 82, wiki: 'Boca Juniors', balance: 32000000 },
  { country: 'ARG', name: 'Racing Club', short: 'RAC', rep: 79, wiki: 'Racing Club de Avellaneda', balance: 20000000 },
  { country: 'ARG', name: 'Independiente', short: 'IND', rep: 76, wiki: 'Club Atlético Independiente', balance: 15000000 },
  { country: 'ARG', name: 'San Lorenzo', short: 'SLO', rep: 75, wiki: 'San Lorenzo de Almagro', balance: 14000000 },
  { country: 'ARG', name: 'Vélez Sarsfield', short: 'VEL', rep: 77, wiki: 'Club Atlético Vélez Sarsfield', balance: 16000000 },
  { country: 'ARG', name: 'Estudiantes de La Plata', short: 'EST', rep: 77, wiki: 'Estudiantes de La Plata', balance: 16000000 },
  { country: 'ARG', name: 'Talleres de Córdoba', short: 'TAL', rep: 76, wiki: 'Talleres de Córdoba', balance: 15000000 },
  { country: 'ARG', name: 'Rosario Central', short: 'ROS', rep: 75, wiki: 'Rosario Central', balance: 13000000 },
  { country: 'ARG', name: "Newell's Old Boys", short: 'NOB', rep: 74, wiki: "Newell's Old Boys", balance: 12000000 },
  { country: 'ARG', name: 'Huracán', short: 'HUR', rep: 73, wiki: 'Club Atlético Huracán', balance: 11000000 },
  { country: 'ARG', name: 'Lanús', short: 'LAN', rep: 74, wiki: 'Club Atlético Lanús', balance: 12000000 },

  // PAÍSES BAIXOS — Eredivisie (6)
  { country: 'NED', name: 'Ajax', short: 'AJA', rep: 82, wiki: 'AFC Ajax', balance: 45000000 },
  { country: 'NED', name: 'PSV Eindhoven', short: 'PSV', rep: 83, wiki: 'PSV Eindhoven', balance: 45000000 },
  { country: 'NED', name: 'Feyenoord', short: 'FEY', rep: 81, wiki: 'Feyenoord', balance: 35000000 },
  { country: 'NED', name: 'AZ Alkmaar', short: 'AZA', rep: 77, wiki: 'AZ Alkmaar', balance: 22000000 },
  { country: 'NED', name: 'FC Twente', short: 'TWE', rep: 76, wiki: 'FC Twente', balance: 18000000 },
  { country: 'NED', name: 'FC Utrecht', short: 'UTR', rep: 74, wiki: 'FC Utrecht', balance: 15000000 },

  // RESTO DO MUNDO (12 gigantes globais)
  { country: 'KSA', name: 'Al-Hilal', short: 'HIL', rep: 83, wiki: 'Al Hilal SFC', balance: 120000000 },
  { country: 'KSA', name: 'Al-Nassr', short: 'NAS', rep: 81, wiki: 'Al-Nassr FC', balance: 110000000 },
  { country: 'KSA', name: 'Al-Ittihad', short: 'ITT', rep: 80, wiki: 'Al-Ittihad Club (Jeddah)', balance: 100000000 },
  { country: 'USA', name: 'Inter Miami', short: 'MIA', rep: 78, wiki: 'Inter Miami CF', balance: 45000000 },
  { country: 'USA', name: 'Los Angeles FC', short: 'LAF', rep: 76, wiki: 'Los Angeles FC', balance: 35000000 },
  { country: 'MEX', name: 'Club América', short: 'AME', rep: 78, wiki: 'Club América', balance: 35000000 },
  { country: 'MEX', name: 'CF Monterrey', short: 'MTY', rep: 77, wiki: 'C.F. Monterrey', balance: 35000000 },
  { country: 'URU', name: 'Nacional', short: 'NAC', rep: 75, wiki: 'Club Nacional de Football', balance: 12000000 },
  { country: 'URU', name: 'Peñarol', short: 'PEN', rep: 75, wiki: 'Peñarol', balance: 12000000 },
  { country: 'COL', name: 'Atlético Nacional', short: 'ATN', rep: 75, wiki: 'Atlético Nacional', balance: 14000000 },
  { country: 'CHI', name: 'Colo-Colo', short: 'COL', rep: 74, wiki: 'Colo-Colo', balance: 12000000 },
  { country: 'JPN', name: 'Vissel Kobe', short: 'VIS', rep: 74, wiki: 'Vissel Kobe', balance: 20000000 },
]

const sqlStr = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`)
const sqlArr = (arr) => (!arr || arr.length === 0 ? 'ARRAY[]::TEXT[]' : `ARRAY[${arr.map(sqlStr).join(',')}]::TEXT[]`)

async function main() {
  const dataDir = path.resolve('scripts/real-players/data')
  const outDir = path.resolve('scripts/real-players/output')
  fs.mkdirSync(outDir, { recursive: true })

  const countries = JSON.parse(fs.readFileSync(path.join(dataDir, 'countries.json'), 'utf8'))
  const countryByCode = new Map(countries.map((c) => [c.code, c.id]))

  const compIdByCode = new Map()
  for (const comp of INTL_COMPETITIONS) {
    compIdByCode.set(comp.code, deterministicUuid(`comp:${comp.code}:${comp.name}`))
  }

  const clubs = INTL_CLUBS.map((c) => ({
    id: deterministicUuid(`club:${c.country}:${c.name}`),
    name: c.name,
    short_name: c.short,
    country_code: c.country,
    country_id: countryByCode.get(c.country),
    default_competition_id: compIdByCode.get(c.country),
    reputation: c.rep,
    finance_balance: c.balance,
    wiki: c.wiki,
    competitions: { name: INTL_COMPETITIONS.find((x) => x.code === c.country)?.name || 'League', tier: 1 },
  }))

  const wikiMap = Object.fromEntries(clubs.map((c) => [c.name, c.wiki]))

  console.log(`=== FASE 8: Coleta Internacional (${clubs.length} clubes de 13 países) ===`)

  const clubResults = []
  const enTitlesToResolve = []

  for (let i = 0; i < clubs.length; i += 4) {
    const chunk = clubs.slice(i, i + 4)
    const settled = await Promise.all(
      chunk.map(async (club) => {
        const res = await fetchClubSquadFromWiki(club, wikiMap)
        return { club, res }
      })
    )
    for (const { club, res } of settled) {
      clubResults.push({ club, res })
      if (res?.players?.length) {
        for (const p of res.players) {
          if (p.wikiTitle) enTitlesToResolve.push(p.wikiTitle)
        }
      }
    }
    const done = Math.min(clubs.length, i + 4)
    const found = clubResults.filter((r) => r.res?.players?.length > 0).length
    console.log(`  [${done}/${clubs.length}] clubes internacionais consultados (${found} com elenco)...`)
    await sleep(180)
  }

  console.log(`Resolvendo QIDs do Wikidata (${enTitlesToResolve.length} EN)...`)
  const enQidMap = await resolveWikidataIdsBatch(enTitlesToResolve, 'en')
  const allQids = [...new Set([...enQidMap.values()])]
  console.log(`Buscando entidades no Wikidata (${allQids.length} QIDs únicos)...`)
  const wikidataMap = await fetchWikidataEntitiesBatch(allQids)

  const seenExternalIds = new Set()
  const finalPlayers = []
  const coverage = []

  for (const { club, res } of clubResults) {
    if (!res || !res.players || res.players.length === 0) {
      coverage.push({ clubName: club.name, country: club.country_code, status: 'PENDING', playerCount: 0, verifiedQids: 0 })
      continue
    }

    const slotCounters = {}
    const clubPlayers = []
    let verifiedQids = 0

    for (const raw of res.players) {
      const qid = raw.wikiTitle ? enQidMap.get(raw.wikiTitle) : null
      const wd = qid ? wikidataMap.get(qid) : null
      if (qid) verifiedQids++

      const externalId = qid
        ? `wikidata:${qid}`
        : `wiki:en:${club.id.slice(0, 8)}:${raw.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`

      if (seenExternalIds.has(externalId)) continue
      seenExternalIds.add(externalId)

      const { age, ageVerified } = calculateAgeAtReference(wd?.birthDate || null, raw.titleBirthYear)
      const { position, secondaryPositions } = resolvePlayerPositions(raw.rawPos, wd?.positions || [], slotCounters)
      const { firstName, lastName } = splitPlayerName(raw.displayName)
      const fullName = wd?.fullName || raw.displayName

      const generated = generateRealisticAttributes({
        externalId,
        position,
        clubReputation: club.reputation,
        divisionTier: 1,
        age,
        isCaptain: raw.isCaptain,
        hasWikidata: Boolean(qid),
      })

      const playerCountryId = countryByCode.get(raw.natCode) || club.country_id

      clubPlayers.push({
        club_id: club.id,
        club_name: club.name,
        country_id: playerCountryId,
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
        external_id: externalId,
        source_name: res.sourceName,
        source_url: res.sourceUrl,
        verified_at: REFERENCE_DATE,
        reference_date: REFERENCE_DATE,
        birth_date: wd?.birthDate || null,
        age,
        age_verified: ageVerified,
        position,
        secondary_positions: secondaryPositions,
        overall: generated.overall,
        potential: generated.potential,
        value: generated.value,
        wage: generated.wage,
        height_cm: wd?.heightCm || null,
        weight_kg: wd?.weightKg || null,
        preferred_foot: wd?.preferredFoot || null,
        attributes: generated.attributes,
      })
    }

    finalPlayers.push(...clubPlayers)
    coverage.push({
      clubName: club.name,
      country: club.country_code,
      status: clubPlayers.length >= 14 ? 'COMPLETE' : clubPlayers.length > 0 ? 'PARTIAL' : 'PENDING',
      playerCount: clubPlayers.length,
      verifiedQids,
    })
  }

  fs.writeFileSync(
    path.join(outDir, 'international_players.json'),
    JSON.stringify({ referenceDate: REFERENCE_DATE, totalClubs: clubs.length, totalPlayers: finalPlayers.length, coverage, players: finalPlayers }, null, 2)
  )

  // Gera SQL 0: Competições + 96 Clubes Internacionais
  const clubsSql = [
    `-- ONZE MANAGER — FASE 8: COMPETIÇÕES E 96 CLUBES INTERNACIONAIS (13 PAÍSES)`,
    `BEGIN;`,
    ``,
    `-- 1. Competições internacionais (mercado e simulações globais)`,
    `INSERT INTO public.competitions (id, country_id, name, type, scope, tier, reputation) VALUES`,
    INTL_COMPETITIONS.map(
      (c) => `(${sqlStr(compIdByCode.get(c.code))},${sqlStr(countryByCode.get(c.code))},${sqlStr(c.name)},'LEAGUE','NATIONAL',${c.tier},${c.reputation})`
    ).join(',\n'),
    `ON CONFLICT (id) DO NOTHING;`,
    ``,
    `-- 2. 96 Clubes internacionais (não jogáveis inicialmente, ativos no mercado e torneios)`,
    `INSERT INTO public.clubs (id, country_id, default_competition_id, name, short_name, reputation, finance_balance, stadium_capacity) VALUES`,
    clubs
      .map(
        (c) => `(${sqlStr(c.id)},${sqlStr(c.country_id)},${sqlStr(c.default_competition_id)},${sqlStr(c.name)},${sqlStr(c.short_name)},${c.reputation},${c.finance_balance},45000)`
      )
      .join(',\n'),
    `ON CONFLICT (id) DO NOTHING;`,
    ``,
    `COMMIT;`,
  ].join('\n')

  fs.writeFileSync(path.resolve('supabase/migrations/20261228000015_real_players_intl_clubs.sql'), clubsSql)

  // Divide jogadores internacionais em 3 partes (<550 KB cada)
  const parts = 3
  const chunkSize = Math.ceil(finalPlayers.length / parts)
  for (let p = 0; p < parts; p++) {
    const slice = finalPlayers.slice(p * chunkSize, (p + 1) * chunkSize)
    const lines = [
      `-- ONZE MANAGER — FASE 8: JOGADORES REAIS INTERNACIONAIS (PARTE ${p + 1}/${parts}, ${slice.length} atletas)`,
      `BEGIN;`,
    ]
    for (let i = 0; i < slice.length; i += 200) {
      const batch = slice.slice(i, i + 200)
      lines.push(
        `INSERT INTO public.players (club_id,country_id,first_name,last_name,full_name,external_id,source_name,source_url,verified_at,reference_date,birth_date,age,position,secondary_positions,overall,potential,value,wage,contract_until,height_cm,weight_kg,preferred_foot,is_fictional,is_active,is_youth_generated) VALUES`
      )
      lines.push(
        batch
          .map(
            (pl) =>
              `(${sqlStr(pl.club_id)},${sqlStr(pl.country_id)},${sqlStr(pl.first_name)},${sqlStr(pl.last_name)},${sqlStr(pl.full_name)},${sqlStr(pl.external_id)},${sqlStr(pl.source_name)},${sqlStr(pl.source_url)},${sqlStr(pl.verified_at)},${sqlStr(pl.reference_date)},${sqlStr(pl.birth_date)},${pl.age},${sqlStr(pl.position)},${sqlArr(pl.secondary_positions)},${pl.overall},${pl.potential},${pl.value},${pl.wage},'2028-12-31',${pl.height_cm ?? 'NULL'},${pl.weight_kg ?? 'NULL'},${sqlStr(pl.preferred_foot)},FALSE,TRUE,FALSE)`
          )
          .join(',\n')
      )
      lines.push(
        `ON CONFLICT (external_id) WHERE external_id IS NOT NULL DO UPDATE SET club_id=EXCLUDED.club_id,full_name=EXCLUDED.full_name,birth_date=EXCLUDED.birth_date,age=EXCLUDED.age,position=EXCLUDED.position,secondary_positions=EXCLUDED.secondary_positions,overall=EXCLUDED.overall,potential=EXCLUDED.potential,value=EXCLUDED.value,wage=EXCLUDED.wage,height_cm=EXCLUDED.height_cm,weight_kg=EXCLUDED.weight_kg,preferred_foot=EXCLUDED.preferred_foot,source_name=EXCLUDED.source_name,source_url=EXCLUDED.source_url,verified_at=EXCLUDED.verified_at,reference_date=EXCLUDED.reference_date,is_fictional=FALSE,is_active=TRUE;`
      )
    }
    for (let i = 0; i < slice.length; i += 200) {
      const batch = slice.slice(i, i + 200)
      lines.push(
        `INSERT INTO public.player_attributes (player_id,finishing,passing,short_passing,long_passing,crossing,dribbling,marking,tackling,heading,first_touch,ball_control,technique,free_kicks,penalties,corners,pace,acceleration,strength,stamina,agility,jumping,balance,natural_fitness,decisions,concentration,positioning,anticipation,teamwork,determination,leadership,composure,vision,creativity,aggression,consistency,goalkeeping,gk_reflexes,gk_positioning,gk_rushing_out,gk_one_on_ones,gk_penalties,gk_aerial_reach,gk_distribution,gk_handling)`
      )
      lines.push(
        `SELECT p.id,v.a1,v.a2,v.a3,v.a4,v.a5,v.a6,v.a7,v.a8,v.a9,v.a10,v.a11,v.a12,v.a13,v.a14,v.a15,v.a16,v.a17,v.a18,v.a19,v.a20,v.a21,v.a22,v.a23,v.a24,v.a25,v.a26,v.a27,v.a28,v.a29,v.a30,v.a31,v.a32,v.a33,v.a34,v.a35,v.a36,v.a37,v.a38,v.a39,v.a40,v.a41,v.a42,v.a43,v.a44 FROM (VALUES`
      )
      lines.push(
        batch
          .map((pl) => {
            const a = pl.attributes
            return `(${sqlStr(pl.external_id)},${a.finishing},${a.passing},${a.short_passing},${a.long_passing},${a.crossing},${a.dribbling},${a.marking},${a.tackling},${a.heading},${a.first_touch},${a.ball_control},${a.technique},${a.free_kicks},${a.penalties},${a.corners},${a.pace},${a.acceleration},${a.strength},${a.stamina},${a.agility},${a.jumping},${a.balance},${a.natural_fitness},${a.decisions},${a.concentration},${a.positioning},${a.anticipation},${a.teamwork},${a.determination},${a.leadership},${a.composure},${a.vision},${a.creativity},${a.aggression},${a.consistency},${a.goalkeeping},${a.gk_reflexes},${a.gk_positioning},${a.gk_rushing_out},${a.gk_one_on_ones},${a.gk_penalties},${a.gk_aerial_reach},${a.gk_distribution},${a.gk_handling})`
          })
          .join(',\n')
      )
      lines.push(
        `) AS v(ext,a1,a2,a3,a4,a5,a6,a7,a8,a9,a10,a11,a12,a13,a14,a15,a16,a17,a18,a19,a20,a21,a22,a23,a24,a25,a26,a27,a28,a29,a30,a31,a32,a33,a34,a35,a36,a37,a38,a39,a40,a41,a42,a43,a44) JOIN public.players p ON p.external_id = v.ext ON CONFLICT (player_id) DO UPDATE SET finishing=EXCLUDED.finishing,passing=EXCLUDED.passing,short_passing=EXCLUDED.short_passing,long_passing=EXCLUDED.long_passing,crossing=EXCLUDED.crossing,dribbling=EXCLUDED.dribbling,marking=EXCLUDED.marking,tackling=EXCLUDED.tackling,heading=EXCLUDED.heading,first_touch=EXCLUDED.first_touch,ball_control=EXCLUDED.ball_control,technique=EXCLUDED.technique,free_kicks=EXCLUDED.free_kicks,penalties=EXCLUDED.penalties,corners=EXCLUDED.corners,pace=EXCLUDED.pace,acceleration=EXCLUDED.acceleration,strength=EXCLUDED.strength,stamina=EXCLUDED.stamina,agility=EXCLUDED.agility,jumping=EXCLUDED.jumping,balance=EXCLUDED.balance,natural_fitness=EXCLUDED.natural_fitness,decisions=EXCLUDED.decisions,concentration=EXCLUDED.concentration,positioning=EXCLUDED.positioning,anticipation=EXCLUDED.anticipation,teamwork=EXCLUDED.teamwork,determination=EXCLUDED.determination,leadership=EXCLUDED.leadership,composure=EXCLUDED.composure,vision=EXCLUDED.vision,creativity=EXCLUDED.creativity,aggression=EXCLUDED.aggression,consistency=EXCLUDED.consistency,goalkeeping=EXCLUDED.goalkeeping,gk_reflexes=EXCLUDED.gk_reflexes,gk_positioning=EXCLUDED.gk_positioning,gk_rushing_out=EXCLUDED.gk_rushing_out,gk_one_on_ones=EXCLUDED.gk_one_on_ones,gk_penalties=EXCLUDED.gk_penalties,gk_aerial_reach=EXCLUDED.gk_aerial_reach,gk_distribution=EXCLUDED.gk_distribution,gk_handling=EXCLUDED.gk_handling;`
      )
    }
    lines.push(`COMMIT;`)
    const outPath = path.resolve(`supabase/migrations/20261228000016_real_players_intl_part${p + 1}.sql`)
    fs.writeFileSync(outPath, lines.join('\n'))
    console.log(path.basename(outPath), Math.round(fs.statSync(outPath).size / 1024) + ' KB', `(${slice.length} players)`)
  }

  // Relatório de Cobertura Internacional
  const completeCount = coverage.filter((c) => c.status === 'COMPLETE').length
  const totalQids = coverage.reduce((s, c) => s + c.verifiedQids, 0)
  const rep = [
    `# Relatório de Cobertura — Fase 8: Base Internacional`,
    ``,
    `- **Data de referência:** ${REFERENCE_DATE}`,
    `- **Clubes internacionais processados:** ${coverage.length} (13 países)`,
    `- **Clubes com elenco real completo (>=14):** ${completeCount}/${coverage.length}`,
    `- **Total de jogadores reais internacionais:** ${finalPlayers.length} (QIDs Wikidata: ${totalQids})`,
    ``,
    `| País | Clubes | Completos | Jogadores Reais |`,
    `|---|---:|---:|---:|`,
  ]
  for (const comp of INTL_COMPETITIONS) {
    const list = coverage.filter((c) => c.country === comp.code)
    rep.push(`| ${comp.code} (${comp.name}) | ${list.length} | ${list.filter((c) => c.status === 'COMPLETE').length} | ${list.reduce((s, c) => s + c.playerCount, 0)} |`)
  }
  fs.writeFileSync(path.join(outDir, 'international_coverage_report.md'), rep.join('\n'))

  console.log(`\n=== RESUMO FASE 8 INTERNACIONAL ===`)
  console.log(`Clubes completos: ${completeCount}/${coverage.length}`)
  console.log(`Total jogadores reais: ${finalPlayers.length} (QIDs: ${totalQids})`)
}

main().catch((err) => {
  console.error('Erro Fase 8:', err)
  process.exit(1)
})
