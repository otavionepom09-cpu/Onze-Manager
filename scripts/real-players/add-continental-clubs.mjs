import fs from 'fs'
import path from 'path'
import crypto from 'crypto'

const tmDir = path.join('scripts', 'real-players', 'data', 'transfermarkt')

function parseCSVLine(line) {
  const out = []
  let cur = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') { inQ = !inQ; continue }
    if (ch === ',' && !inQ) { out.push(cur); cur = ''; continue }
    cur += ch
  }
  out.push(cur)
  return out
}

function deterministicUUID(seed) {
  const h = crypto.createHash('md5').update(seed).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

function sqlStr(v) {
  if (v === null || v === undefined || v === '') return 'NULL'
  return `'${String(v).replace(/'/g, "''")}'`
}

function mapPosition(rawPos) {
  const p = (rawPos || '').toLowerCase()
  if (p.includes('goalkeeper')) return 'GK'
  if (p.includes('centre-back')) return 'CB'
  if (p.includes('left-back')) return 'LB'
  if (p.includes('right-back')) return 'RB'
  if (p.includes('defensive midfield')) return 'DM'
  if (p.includes('attacking midfield')) return 'AM'
  if (p.includes('central midfield') || p.includes('left midfield') || p.includes('right midfield')) return 'CM'
  if (p.includes('left winger')) return 'LW'
  if (p.includes('right winger')) return 'RW'
  if (p.includes('second striker')) return 'CF'
  if (p.includes('centre-forward') || p.includes('striker')) return 'ST'
  return 'CM'
}

function calcOverall(mvEur, clubRep) {
  if (mvEur > 0) {
    if (mvEur >= 40_000_000) return 84
    if (mvEur >= 20_000_000) return 80
    if (mvEur >= 10_000_000) return 77
    if (mvEur >= 5_000_000) return 74
    if (mvEur >= 2_500_000) return 72
    if (mvEur >= 1_000_000) return 69
    if (mvEur >= 400_000) return 66
    return 63
  }
  return Math.max(58, Math.min(76, clubRep - 4))
}

function calcAge(dobStr) {
  if (!dobStr || dobStr.length < 4) return 24
  const yr = Number(dobStr.slice(0, 4))
  if (Number.isNaN(yr) || yr < 1978 || yr > 2010) return 24
  return Math.max(16, Math.min(44, 2026 - yr))
}

// Países NÃO jogáveis (is_playable = false) apenas para Libertadores, Sul-Americana, Champions, Europa League e Mundial
const EXTRA_COUNTRIES = [
  // CONMEBOL
  { code: 'ECU', name: 'Equador', continent: 'South America', rep: 72, cal: 'CALENDAR_YEAR' },
  { code: 'PAR', name: 'Paraguai', continent: 'South America', rep: 71, cal: 'CALENDAR_YEAR' },
  { code: 'PER', name: 'Peru', continent: 'South America', rep: 68, cal: 'CALENDAR_YEAR' },
  { code: 'BOL', name: 'Bolívia', continent: 'South America', rep: 64, cal: 'CALENDAR_YEAR' },
  { code: 'VEN', name: 'Venezuela', continent: 'South America', rep: 64, cal: 'CALENDAR_YEAR' },
  // UEFA
  { code: 'BEL', name: 'Bélgica', continent: 'Europe', rep: 78, cal: 'EUROPEAN_SPLIT' },
  { code: 'SCO', name: 'Escócia', continent: 'Europe', rep: 75, cal: 'EUROPEAN_SPLIT' },
  { code: 'TUR', name: 'Turquia', continent: 'Europe', rep: 77, cal: 'EUROPEAN_SPLIT' },
  { code: 'AUT', name: 'Áustria', continent: 'Europe', rep: 74, cal: 'EUROPEAN_SPLIT' },
  { code: 'SUI', name: 'Suíça', continent: 'Europe', rep: 73, cal: 'EUROPEAN_SPLIT' },
  { code: 'GRE', name: 'Grécia', continent: 'Europe', rep: 74, cal: 'EUROPEAN_SPLIT' },
  { code: 'CZE', name: 'República Tcheca', continent: 'Europe', rep: 73, cal: 'EUROPEAN_SPLIT' },
  { code: 'UKR', name: 'Ucrânia', continent: 'Europe', rep: 74, cal: 'EUROPEAN_SPLIT' },
  { code: 'CRO', name: 'Croácia', continent: 'Europe', rep: 74, cal: 'EUROPEAN_SPLIT' },
  { code: 'SRB', name: 'Sérvia', continent: 'Europe', rep: 72, cal: 'EUROPEAN_SPLIT' },
  { code: 'DEN', name: 'Dinamarca', continent: 'Europe', rep: 73, cal: 'EUROPEAN_SPLIT' },
  { code: 'NOR', name: 'Noruega', continent: 'Europe', rep: 72, cal: 'EUROPEAN_SPLIT' },
  { code: 'SWE', name: 'Suécia', continent: 'Europe', rep: 70, cal: 'EUROPEAN_SPLIT' },
  { code: 'POL', name: 'Polônia', continent: 'Europe', rep: 71, cal: 'EUROPEAN_SPLIT' },
  { code: 'ROU', name: 'Romênia', continent: 'Europe', rep: 69, cal: 'EUROPEAN_SPLIT' },
  { code: 'HUN', name: 'Hungria', continent: 'Europe', rep: 69, cal: 'EUROPEAN_SPLIT' },
  // FIFA / Mundial
  { code: 'EGY', name: 'Egito', continent: 'Africa', rep: 72, cal: 'EUROPEAN_SPLIT' },
  { code: 'MAR', name: 'Marrocos', continent: 'Africa', rep: 71, cal: 'EUROPEAN_SPLIT' },
  { code: 'RSA', name: 'África do Sul', continent: 'Africa', rep: 69, cal: 'EUROPEAN_SPLIT' },
]

// Clubes reais das competições continentais (com termos de busca no Transfermarkt player_profiles.csv)
const CONTINENTAL_CLUBS = [
  // CONMEBOL — Equador, Paraguai, Peru, Bolívia, Venezuela
  { code: 'ECU', name: 'LDU Quito', short: 'LDU', rep: 76, tmMatch: ['ldu quito'] },
  { code: 'ECU', name: 'Independiente del Valle', short: 'IDV', rep: 77, tmMatch: ['independiente del valle'] },
  { code: 'ECU', name: 'Barcelona SC', short: 'BSC', rep: 74, tmMatch: ['barcelona sc guayaquil', 'barcelona sc'] },
  { code: 'ECU', name: 'CS Emelec', short: 'EME', rep: 70, tmMatch: ['cs emelec', 'emelec'] },
  { code: 'PAR', name: 'Club Olimpia', short: 'OLI', rep: 76, tmMatch: ['club olimpia asuncion', 'olimpia asuncion'] },
  { code: 'PAR', name: 'Cerro Porteño', short: 'CCP', rep: 75, tmMatch: ['cerro porteno', 'cerro porteño'] },
  { code: 'PAR', name: 'Club Libertad', short: 'LIB', rep: 75, tmMatch: ['club libertad asuncion', 'libertad asuncion'] },
  { code: 'PAR', name: 'Club Guaraní', short: 'GUA', rep: 70, tmMatch: ['club guarani', 'guarani asuncion'] },
  { code: 'PER', name: 'Universitario', short: 'UNI', rep: 72, tmMatch: ['universitario de deportes'] },
  { code: 'PER', name: 'Alianza Lima', short: 'ALI', rep: 72, tmMatch: ['club alianza lima', 'alianza lima'] },
  { code: 'PER', name: 'Sporting Cristal', short: 'SCR', rep: 71, tmMatch: ['club sporting cristal', 'sporting cristal'] },
  { code: 'PER', name: 'FBC Melgar', short: 'MEL', rep: 69, tmMatch: ['fbc melgar'] },
  { code: 'BOL', name: 'Club Bolívar', short: 'BOL', rep: 73, tmMatch: ['bolivar la paz', 'bolívar la paz'] },
  { code: 'BOL', name: 'The Strongest', short: 'STR', rep: 71, tmMatch: ['the strongest la paz', 'the strongest'] },
  { code: 'BOL', name: 'Always Ready', short: 'ALW', rep: 68, tmMatch: ['club always ready', 'always ready'] },
  { code: 'VEN', name: 'Deportivo Táchira', short: 'TAC', rep: 69, tmMatch: ['deportivo tachira', 'deportivo táchira'] },
  { code: 'VEN', name: 'Caracas FC', short: 'CAR', rep: 68, tmMatch: ['caracas fc'] },

  // UEFA — Bélgica, Escócia, Turquia, Áustria, Suíça, Grécia, Tchéquia, Ucrânia, Croácia, Sérvia, Escandinávia, Leste Europeu
  { code: 'BEL', name: 'Club Brugge', short: 'CLB', rep: 80, tmMatch: ['club brugge kv'] },
  { code: 'BEL', name: 'RSC Anderlecht', short: 'AND', rep: 78, tmMatch: ['rsc anderlecht'] },
  { code: 'BEL', name: 'Union Saint-Gilloise', short: 'USG', rep: 78, tmMatch: ['union saint-gilloise', 'royale union saint-gilloise'] },
  { code: 'BEL', name: 'KRC Genk', short: 'GNK', rep: 77, tmMatch: ['krc genk'] },
  { code: 'SCO', name: 'Celtic FC', short: 'CEL', rep: 79, tmMatch: ['celtic fc'] },
  { code: 'SCO', name: 'Rangers FC', short: 'RAN', rep: 78, tmMatch: ['rangers fc'] },
  { code: 'TUR', name: 'Galatasaray', short: 'GAL', rep: 82, tmMatch: ['galatasaray'] },
  { code: 'TUR', name: 'Fenerbahçe', short: 'FEN', rep: 81, tmMatch: ['fenerbahce', 'fenerbahçe'] },
  { code: 'TUR', name: 'Beşiktaş', short: 'BJK', rep: 78, tmMatch: ['besiktas jk', 'beşiktaş'] },
  { code: 'TUR', name: 'Trabzonspor', short: 'TRA', rep: 75, tmMatch: ['trabzonspor'] },
  { code: 'AUT', name: 'Red Bull Salzburg', short: 'RBS', rep: 79, tmMatch: ['red bull salzburg'] },
  { code: 'AUT', name: 'SK Sturm Graz', short: 'STU', rep: 76, tmMatch: ['sk sturm graz'] },
  { code: 'SUI', name: 'BSC Young Boys', short: 'YBO', rep: 76, tmMatch: ['bsc young boys'] },
  { code: 'SUI', name: 'FC Basel', short: 'BAS', rep: 75, tmMatch: ['fc basel 1893'] },
  { code: 'GRE', name: 'Olympiacos', short: 'OLY', rep: 79, tmMatch: ['olympiacos piraeus'] },
  { code: 'GRE', name: 'PAOK Thessaloniki', short: 'PAO', rep: 77, tmMatch: ['paok thessaloniki'] },
  { code: 'GRE', name: 'Panathinaikos', short: 'PAN', rep: 76, tmMatch: ['panathinaikos athens', 'panathinaikos fc'] },
  { code: 'GRE', name: 'AEK Atenas', short: 'AEK', rep: 76, tmMatch: ['aek athens'] },
  { code: 'CZE', name: 'Slavia Praga', short: 'SLA', rep: 77, tmMatch: ['sk slavia prague'] },
  { code: 'CZE', name: 'Sparta Praga', short: 'SPA', rep: 77, tmMatch: ['ac sparta prague'] },
  { code: 'CZE', name: 'Viktoria Plzeň', short: 'PLZ', rep: 75, tmMatch: ['fc viktoria plzen'] },
  { code: 'UKR', name: 'Shakhtar Donetsk', short: 'SHA', rep: 78, tmMatch: ['shakhtar donetsk'] },
  { code: 'UKR', name: 'Dínamo de Kiev', short: 'DKY', rep: 76, tmMatch: ['dynamo kyiv'] },
  { code: 'CRO', name: 'Dinamo Zagreb', short: 'DZG', rep: 77, tmMatch: ['gnk dinamo zagreb'] },
  { code: 'SRB', name: 'Estrela Vermelha', short: 'CRV', rep: 76, tmMatch: ['red star belgrade'] },
  { code: 'DEN', name: 'FC Copenhagen', short: 'FCK', rep: 77, tmMatch: ['fc copenhagen'] },
  { code: 'DEN', name: 'FC Midtjylland', short: 'FCM', rep: 75, tmMatch: ['fc midtjylland'] },
  { code: 'NOR', name: 'Bodø/Glimt', short: 'BOD', rep: 76, tmMatch: ['fk bodo/glimt', 'fk bodø/glimt'] },
  { code: 'SWE', name: 'Malmö FF', short: 'MFF', rep: 74, tmMatch: ['malmö ff', 'malmo ff'] },
  { code: 'POL', name: 'Legia Varsóvia', short: 'LEG', rep: 74, tmMatch: ['legia warszawa'] },
  { code: 'ROU', name: 'FCSB', short: 'FCS', rep: 73, tmMatch: ['fcsb'] },
  { code: 'HUN', name: 'Ferencváros', short: 'FTC', rep: 74, tmMatch: ['ferencvarosi tc', 'ferencvárosi tc'] },

  // FIFA / Mundial
  { code: 'EGY', name: 'Al Ahly SC', short: 'AHL', rep: 77, tmMatch: ['al ahly fc'] },
  { code: 'MAR', name: 'Wydad Casablanca', short: 'WAC', rep: 73, tmMatch: ['wydad casablanca', 'wydad ac'] },
  { code: 'RSA', name: 'Mamelodi Sundowns', short: 'SUN', rep: 74, tmMatch: ['mamelodi sundowns fc'] },
]

function main() {
  // 1. Carrega valores de mercado
  const mvMap = new Map()
  const mvLines = fs.readFileSync(path.join(tmDir, 'player_latest_market_value.csv'), 'utf8').split('\n')
  const mvHdr = parseCSVLine(mvLines[0])
  const mviPid = mvHdr.indexOf('player_id')
  const mviVal = mvHdr.indexOf('value')
  for (let i = 1; i < mvLines.length; i++) {
    if (!mvLines[i]) continue
    const cols = parseCSVLine(mvLines[i])
    const val = Number(cols[mviVal] || 0)
    if (cols[mviPid] && val > 0) mvMap.set(cols[mviPid], val)
  }

  // 2. Agrupa jogadores do Transfermarkt por nome normalizado do clube
  const byClubName = new Map()
  const pLines = fs.readFileSync(path.join(tmDir, 'player_profiles.csv'), 'utf8').split('\n')
  const pHdr = parseCSVLine(pLines[0])
  const piId = pHdr.indexOf('player_id')
  const piName = pHdr.indexOf('player_name')
  const piDob = pHdr.indexOf('date_of_birth')
  const piHeight = pHdr.indexOf('height')
  const piFoot = pHdr.indexOf('foot')
  const piPos = pHdr.indexOf('main_position')
  const piClubName = pHdr.indexOf('current_club_name')
  const piContract = pHdr.indexOf('contract_expires')
  const piLoanFrom = pHdr.indexOf('on_loan_from_club_name')

  for (let i = 1; i < pLines.length; i++) {
    if (!pLines[i]) continue
    const cols = parseCSVLine(pLines[i])
    const cname = (cols[piClubName] || '').trim().toLowerCase()
    const rawName = (cols[piName] || '').replace(/\s*\(\d+\)\s*$/, '').trim()
    if (!cname || !rawName) continue
    const list = byClubName.get(cname) || []
    list.push({
      tmId: cols[piId],
      fullName: rawName,
      dob: cols[piDob] || '',
      height: Number(cols[piHeight]) || 179,
      foot: (cols[piFoot] || '').toLowerCase(),
      pos: mapPosition(cols[piPos]),
      mv: mvMap.get(cols[piId]) || 0,
      contract: (cols[piContract] || '').slice(0, 10),
      loanFrom: (cols[piLoanFrom] || '').trim() || null,
    })
    byClubName.set(cname, list)
  }

  const countryUuidMap = new Map()
  for (const c of EXTRA_COUNTRIES) {
    countryUuidMap.set(c.code, deterministicUUID(`country-${c.code}`))
  }

  const clubRowsSql = []
  const playersToInsert = []
  let clubsWithPlayers = 0

  for (const cl of CONTINENTAL_CLUBS) {
    const clubUuid = deterministicUUID(`continental-club-${cl.code}-${cl.name}`)
    const countryId = countryUuidMap.get(cl.code)
    const finance = Math.max(4_000_000, Math.round(Math.pow(cl.rep / 10, 2.2) * 200_000))
    clubRowsSql.push(
      `  (${sqlStr(clubUuid)}, ${sqlStr(countryId)}, NULL, ${sqlStr(cl.name)}, ${sqlStr(cl.short)}, ${sqlStr('Estádio ' + cl.name)}, ${22000 + cl.rep * 300}, ${cl.rep}, ${finance})`
    )

    // Procura elenco real no Transfermarkt
    let roster = []
    for (const term of cl.tmMatch) {
      if (byClubName.has(term)) {
        roster = byClubName.get(term)
        break
      }
      for (const [k, v] of byClubName.entries()) {
        if (k.includes(term) && !k.includes('u19') && !k.includes('u21') && !k.includes(' ii') && !k.includes(' b')) {
          if (v.length > roster.length) roster = v
        }
      }
      if (roster.length >= 10) break
    }

    if (roster.length > 0) clubsWithPlayers++
    const topRoster = [...roster].sort((a, b) => b.mv - a.mv).slice(0, 22)
    for (const p of topRoster) {
      const parts = p.fullName.split(/\s+/)
      const firstName = parts[0] || p.fullName
      const lastName = parts.slice(1).join(' ') || parts[0]
      const age = calcAge(p.dob)
      const ovr = calcOverall(p.mv, cl.rep)
      const pot = age <= 21 ? Math.min(90, ovr + 7) : age <= 24 ? Math.min(88, ovr + 4) : ovr
      const value = p.mv > 0 ? p.mv : Math.max(250_000, Math.round(Math.pow(ovr - 45, 2.3) * 320))
      const wage = Math.max(4_000, Math.round(value * 0.012))
      const foot = p.foot.includes('left') ? 'LEFT' : p.foot.includes('both') ? 'BOTH' : 'RIGHT'
      const contract = /^\d{4}-\d{2}-\d{2}$/.test(p.contract) ? p.contract : '2027-06-30'

      playersToInsert.push({
        id: deterministicUUID(`tm-cont-player-${p.tmId}`),
        extId: `tm:${p.tmId}`,
        clubId: clubUuid,
        countryId,
        firstName,
        lastName,
        fullName: p.fullName,
        age,
        pos: p.pos,
        ovr,
        pot,
        value,
        wage,
        contract,
        foot,
        height: Math.max(160, Math.min(206, p.height)),
        isLoan: Boolean(p.loanFrom),
        loanFrom: p.loanFrom,
      })
    }
  }

  console.log(`Continental countries: ${EXTRA_COUNTRIES.length}`)
  console.log(`Continental clubs: ${CONTINENTAL_CLUBS.length} (${clubsWithPlayers} matched real rosters in Transfermarkt)`)
  console.log(`Continental real players: ${playersToInsert.length}`)

  const migDir = path.join('supabase', 'migrations')

  // SQL 1: Países (is_playable = false) + Clubes Continentais
  const countryRowsSql = EXTRA_COUNTRIES.map(
    (c) =>
      `  (${sqlStr(countryUuidMap.get(c.code))}, ${sqlStr(c.name)}, ${sqlStr(c.code)}, ${sqlStr(c.continent)}, ${c.rep}, false, ${sqlStr(c.code)}, ${sqlStr(c.cal)})`
  )

  const sqlClubs = [
    '-- ============================================================================',
    '-- ONZE MANAGER — CLUBES CONTINENTAIS REAIS (CONMEBOL, UEFA, FIFA)',
    `-- +${EXTRA_COUNTRIES.length} países (is_playable = false) + ${CONTINENTAL_CLUBS.length} clubes reais para Libertadores, Sul-Americana, Champions e Europa League`,
    '-- ============================================================================',
    'BEGIN;',
    '',
    'INSERT INTO public.countries (id, name, code, continent, reputation, is_playable, flag_code, calendar_type) VALUES',
    countryRowsSql.join(',\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    'INSERT INTO public.clubs (id, country_id, default_competition_id, name, short_name, stadium_name, stadium_capacity, reputation, finance_balance) VALUES',
    clubRowsSql.join(',\n'),
    'ON CONFLICT (id) DO NOTHING;',
    '',
    'COMMIT;',
  ].join('\n')

  fs.writeFileSync(
    path.join(migDir, '20261229000046_continental_clubs_conmebol_uefa_fifa.sql'),
    sqlClubs,
    'utf8'
  )

  // SQL 2+: Jogadores reais em lotes <= 210 KB
  const MAX_BYTES = 210_000
  let partNum = 1
  let currentRows = []
  let currentSize = 0

  function flushPart() {
    if (currentRows.length === 0) return
    const sql = [
      `-- ONZE MANAGER — JOGADORES REAIS DOS CLUBES CONTINENTAIS (PARTE ${partNum} — ${currentRows.length} atletas)`,
      'BEGIN;',
      'INSERT INTO public.players (id, club_id, country_id, first_name, last_name, full_name, age, position, overall, potential, value, wage, contract_until, preferred_foot, height_cm, external_id, source_name, is_active, is_fictional, is_loan, loan_from_club_name) VALUES',
      currentRows.join(',\n'),
      'ON CONFLICT (id) DO NOTHING;',
      'COMMIT;',
    ].join('\n')
    const fileName = `202612290000${46 + partNum}_continental_players_part_${partNum}.sql`
    fs.writeFileSync(path.join(migDir, fileName), sql, 'utf8')
    console.log(`  Wrote ${fileName} (${Math.round(sql.length / 1024)} KB, ${currentRows.length} players)`)
    partNum++
    currentRows = []
    currentSize = 0
  }

  for (const p of playersToInsert) {
    const row = `  (${sqlStr(p.id)}, ${sqlStr(p.clubId)}, ${sqlStr(p.countryId)}, ${sqlStr(p.firstName)}, ${sqlStr(p.lastName)}, ${sqlStr(p.fullName)}, ${p.age}, ${sqlStr(p.pos)}, ${p.ovr}, ${p.pot}, ${p.value}, ${p.wage}, ${sqlStr(p.contract)}, ${sqlStr(p.foot)}, ${p.height}, ${sqlStr(p.extId)}, 'Transfermarkt', true, false, ${p.isLoan ? 'true' : 'false'}, ${sqlStr(p.loanFrom)})`
    if (currentSize + row.length > MAX_BYTES) flushPart()
    currentRows.push(row)
    currentSize += row.length + 2
  }
  flushPart()
}

main()
