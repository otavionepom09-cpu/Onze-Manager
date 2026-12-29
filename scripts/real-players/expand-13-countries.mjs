import fs from 'fs'
import path from 'path'
import crypto from 'crypto'

const env = fs.readFileSync('.env.local', 'utf8')
const url = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)[1].trim()
const key = env.match(/NEXT_PUBLIC_SUPABASE_ANON_KEY=(.*)/)[1].trim()
const headers = { apikey: key, Authorization: `Bearer ${key}` }

const tmDir = path.join('scripts', 'real-players', 'data', 'transfermarkt')

function parseCSVLine(line) {
  const out = []
  let cur = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      inQ = !inQ
      continue
    }
    if (ch === ',' && !inQ) {
      out.push(cur)
      cur = ''
      continue
    }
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

function calcOverall(mvEur, tier, countryCode) {
  const topLeagueBonus = ['ITA', 'GER', 'FRA'].includes(countryCode) ? 2 : ['POR', 'NED', 'ARG', 'MEX', 'USA'].includes(countryCode) ? 0 : -2
  const tierPenalty = tier === 1 ? 0 : tier === 2 ? -5 : -10
  let ovr = 65 + topLeagueBonus + tierPenalty
  if (mvEur > 0) {
    if (mvEur >= 80_000_000) ovr = 88
    else if (mvEur >= 50_000_000) ovr = 85
    else if (mvEur >= 30_000_000) ovr = 82
    else if (mvEur >= 18_000_000) ovr = 79
    else if (mvEur >= 10_000_000) ovr = 77
    else if (mvEur >= 5_000_000) ovr = 74
    else if (mvEur >= 2_500_000) ovr = 72
    else if (mvEur >= 1_000_000) ovr = 69
    else if (mvEur >= 500_000) ovr = 66
    else if (mvEur >= 200_000) ovr = 63
    else ovr = 60
  }
  return Math.max(52, Math.min(91, ovr))
}

function calcAge(dobStr) {
  if (!dobStr || dobStr.length < 4) return 24
  const yr = Number(dobStr.slice(0, 4))
  if (Number.isNaN(yr) || yr < 1978 || yr > 2010) return 24
  return Math.max(16, Math.min(44, 2026 - yr))
}

function cleanClubName(raw) {
  return (raw || '').replace(/\s*\(\d+\)\s*$/, '').trim()
}

// Mapa das divisões-alvo no Transfermarkt -> país + liga no Onze Manager
const COUNTRY_IDS = {
  ITA: '11111111-1111-1111-1111-111111111105',
  GER: '11111111-1111-1111-1111-111111111104',
  FRA: '11111111-1111-1111-1111-111111111106',
  POR: '11111111-1111-1111-1111-111111111107',
  NED: '11111111-1111-1111-1111-111111111108',
  ARG: '22222222-2222-2222-2222-222222222222',
  MEX: '11111111-1111-1111-1111-111111111114',
  USA: '11111111-1111-1111-1111-111111111113',
  JPN: '11111111-1111-1111-1111-111111111115',
  KSA: '11111111-1111-1111-1111-111111111116',
  COL: '11111111-1111-1111-1111-111111111110',
  URU: '11111111-1111-1111-1111-111111111109',
  CHI: '11111111-1111-1111-1111-111111111112',
}

const EXISTING_TIER1_IDS = {
  ITA: 'd0a5ad4f-4062-4bae-aee7-ecd5d54a34c5',
  GER: 'd7356c0e-8129-4e9a-a4b5-d05a548bebdb',
  FRA: '25a0ffb6-5966-44ec-a62d-22f5f2cba03f',
  POR: '028df84f-0024-4e8e-a718-208603fadaa8',
  NED: '78cb74db-8163-4101-af29-22242644f743',
  ARG: '73f28dde-28a8-4e3c-a776-f3b85eb24526',
  MEX: '0c37d0d8-b3d2-4c69-ad2d-e674c1c4087a',
  USA: '76d0fc05-35fd-4f98-ad7b-1c4bb85e60cb',
  JPN: '7cad0322-040f-406b-af02-e55dac10f865',
}

// Novas divisões (2ª e 3ª divisões reais)
const NEW_DIVISIONS = [
  { id: 'd2000000-0000-4000-a000-000000000001', countryCode: 'ITA', tmCountry: 'Italy', tmComp: 'Serie B', name: 'Serie B', slug: 'it-serie-b', tier: 2, rep: 76 },
  { id: 'd2000000-0000-4000-a000-000000000002', countryCode: 'GER', tmCountry: 'Germany', tmComp: '2. Bundesliga', name: '2. Bundesliga', slug: 'de-2-bundesliga', tier: 2, rep: 77 },
  { id: 'd2000000-0000-4000-a000-000000000003', countryCode: 'GER', tmCountry: 'Germany', tmComp: '3. Liga', name: '3. Liga', slug: 'de-3-liga', tier: 3, rep: 66 },
  { id: 'd2000000-0000-4000-a000-000000000004', countryCode: 'FRA', tmCountry: 'France', tmComp: 'Ligue 2', name: 'Ligue 2', slug: 'fr-ligue-2', tier: 2, rep: 74 },
  { id: 'd2000000-0000-4000-a000-000000000005', countryCode: 'FRA', tmCountry: 'France', tmComp: 'Championnat National', name: 'Championnat National', slug: 'fr-national', tier: 3, rep: 63 },
  { id: 'd2000000-0000-4000-a000-000000000006', countryCode: 'POR', tmCountry: 'Portugal', tmComp: 'Liga Portugal 2', name: 'Liga Portugal 2', slug: 'pt-liga-2', tier: 2, rep: 69 },
  { id: 'd2000000-0000-4000-a000-000000000007', countryCode: 'POR', tmCountry: 'Portugal', tmComp: 'Liga 3', name: 'Liga 3', slug: 'pt-liga-3', tier: 3, rep: 59 },
  { id: 'd2000000-0000-4000-a000-000000000008', countryCode: 'NED', tmCountry: 'Netherlands', tmComp: 'Keuken Kampioen Divisie', name: 'Eerste Divisie', slug: 'nl-eerste-divisie', tier: 2, rep: 68 },
  { id: 'd2000000-0000-4000-a000-000000000009', countryCode: 'ARG', tmCountry: 'Argentina', tmComp: 'Primera Nacional', name: 'Primera Nacional', slug: 'ar-primera-nacional', tier: 2, rep: 68 },
  { id: 'd2000000-0000-4000-a000-000000000010', countryCode: 'MEX', tmCountry: 'Mexico', tmComp: 'Liga de Expansión MX Clausura', name: 'Liga de Expansión MX', slug: 'mx-expansion', tier: 2, rep: 64 },
  { id: 'd2000000-0000-4000-a000-000000000011', countryCode: 'USA', tmCountry: 'United States', tmComp: 'USL Championship', name: 'USL Championship', slug: 'us-usl-championship', tier: 2, rep: 63 },
  { id: 'd2000000-0000-4000-a000-000000000012', countryCode: 'JPN', tmCountry: 'Japan', tmComp: 'J2 League', name: 'J2 League', slug: 'jp-j2-league', tier: 2, rep: 62 },
]

// Também completa clubes faltantes nas 1ªs divisões existentes!
const TIER1_TARGETS = [
  { id: EXISTING_TIER1_IDS.POR, countryCode: 'POR', tmCountry: 'Portugal', tmComp: 'Liga Portugal', tier: 1, rep: 78 },
  { id: EXISTING_TIER1_IDS.NED, countryCode: 'NED', tmCountry: 'Netherlands', tmComp: 'Eredivisie', tier: 1, rep: 77 },
  { id: EXISTING_TIER1_IDS.ARG, countryCode: 'ARG', tmCountry: 'Argentina', tmComp: 'Torneo Clausura', tier: 1, rep: 78 },
  { id: EXISTING_TIER1_IDS.MEX, countryCode: 'MEX', tmCountry: 'Mexico', tmComp: 'Liga MX Apertura', tier: 1, rep: 74 },
  { id: EXISTING_TIER1_IDS.USA, countryCode: 'USA', tmCountry: 'United States', tmComp: 'Major League Soccer', tier: 1, rep: 72 },
  { id: EXISTING_TIER1_IDS.JPN, countryCode: 'JPN', tmCountry: 'Japan', tmComp: 'J1 League', tier: 1, rep: 70 },
]

const ALL_TARGETS = [...NEW_DIVISIONS, ...TIER1_TARGETS]

async function main() {
  // 1. Carrega clubes já existentes no Supabase para evitar duplicação
  const existingClubs = await fetch(`${url}/rest/v1/clubs?select=id,name,country_id&limit=1000`, { headers }).then((r) => r.json())
  const existingClubNames = new Set(existingClubs.map((c) => c.name.toLowerCase().trim()))
  console.log('Existing DB clubs:', existingClubs.length)

  // 2. Carrega valores de mercado mais recentes do Transfermarkt
  const mvMap = new Map()
  const mvLines = fs.readFileSync(path.join(tmDir, 'player_latest_market_value.csv'), 'utf8').split('\n')
  const mvHdr = parseCSVLine(mvLines[0])
  const mviPid = mvHdr.indexOf('player_id')
  const mviVal = mvHdr.indexOf('value')
  for (let i = 1; i < mvLines.length; i++) {
    if (!mvLines[i]) continue
    const cols = parseCSVLine(mvLines[i])
    const pid = cols[mviPid]
    const val = Number(cols[mviVal] || 0)
    if (pid && val > 0) mvMap.set(pid, val)
  }

  // 3. Indexa jogadores ativos por current_club_id
  const playersByTmClub = new Map()
  const pLines = fs.readFileSync(path.join(tmDir, 'player_profiles.csv'), 'utf8').split('\n')
  const pHdr = parseCSVLine(pLines[0])
  const piId = pHdr.indexOf('player_id')
  const piName = pHdr.indexOf('player_name')
  const piDob = pHdr.indexOf('date_of_birth')
  const piHeight = pHdr.indexOf('height')
  const piFoot = pHdr.indexOf('foot')
  const piPos = pHdr.indexOf('main_position')
  const piClubId = pHdr.indexOf('current_club_id')
  const piContract = pHdr.indexOf('contract_expires')
  const piLoanFrom = pHdr.indexOf('on_loan_from_club_name')

  for (let i = 1; i < pLines.length; i++) {
    if (!pLines[i]) continue
    const cols = parseCSVLine(pLines[i])
    const cid = cols[piClubId]
    const rawName = (cols[piName] || '').replace(/\s*\(\d+\)\s*$/, '').trim()
    if (!cid || !rawName || rawName.length < 2) continue
    const list = playersByTmClub.get(cid) || []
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
    playersByTmClub.set(cid, list)
  }

  // 4. Mapeia clubes do team_details.csv para cada divisão alvo
  const tLines = fs.readFileSync(path.join(tmDir, 'team_details.csv'), 'utf8').split('\n')
  const tHdr = parseCSVLine(tLines[0])
  const tiId = tHdr.indexOf('club_id')
  const tiName = tHdr.indexOf('club_name')
  const tiCountry = tHdr.indexOf('country_name')
  const tiComp = tHdr.indexOf('competition_name')

  const clubsToInsert = []
  const playersToInsert = []
  const seenTmClubIds = new Set()

  for (const target of ALL_TARGETS) {
    let addedForTarget = 0
    for (let i = 1; i < tLines.length; i++) {
      if (!tLines[i]) continue
      const cols = parseCSVLine(tLines[i])
      if (cols[tiCountry] !== target.tmCountry || cols[tiComp] !== target.tmComp) continue
      const tmClubId = cols[tiId]
      if (seenTmClubIds.has(tmClubId)) continue
      const clubName = cleanClubName(cols[tiName])
      if (!clubName || existingClubNames.has(clubName.toLowerCase())) continue

      const roster = playersByTmClub.get(tmClubId) || []
      if (roster.length < 12) continue

      seenTmClubIds.add(tmClubId)
      existingClubNames.add(clubName.toLowerCase())
      addedForTarget++

      const clubUuid = deterministicUUID(`tm-club-${tmClubId}`)
      const shortName = clubName
        .replace(/[^A-Za-zÀ-ÿ0-9 ]/g, '')
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 3)
        .toUpperCase() || 'CLB'

      const avgMv = roster.reduce((s, p) => s + p.mv, 0) / Math.max(1, roster.length)
      const clubRep = Math.max(
        48,
        Math.min(82, Math.round(target.rep - 4 + Math.min(8, avgMv / 1_500_000)))
      )
      const finance = Math.max(2_500_000, Math.round(Math.pow(clubRep / 10, 2.2) * 180_000))

      clubsToInsert.push({
        id: clubUuid,
        countryId: COUNTRY_IDS[target.countryCode],
        compId: target.id,
        name: clubName,
        shortName,
        rep: clubRep,
        finance,
      })

      // Seleciona até 24 jogadores reais principais do elenco (ordenados por valor de mercado)
      const topRoster = [...roster].sort((a, b) => b.mv - a.mv).slice(0, 24)
      for (const p of topRoster) {
        const parts = p.fullName.split(/\s+/)
        const firstName = parts[0] || p.fullName
        const lastName = parts.slice(1).join(' ') || parts[0]
        const age = calcAge(p.dob)
        const ovr = calcOverall(p.mv, target.tier, target.countryCode)
        const pot = age <= 21 ? Math.min(92, ovr + 8) : age <= 24 ? Math.min(90, ovr + 4) : ovr
        const value = p.mv > 0 ? p.mv : Math.max(150_000, Math.round(Math.pow(ovr - 45, 2.4) * 350))
        const wage = Math.max(3_500, Math.round(value * 0.012))
        const foot = p.foot.includes('left') ? 'LEFT' : p.foot.includes('both') ? 'BOTH' : 'RIGHT'
        const contract = /^\d{4}-\d{2}-\d{2}$/.test(p.contract) ? p.contract : '2027-06-30'

        playersToInsert.push({
          id: deterministicUUID(`tm-player-${p.tmId}`),
          extId: `tm:${p.tmId}`,
          clubId: clubUuid,
          countryId: COUNTRY_IDS[target.countryCode],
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
    console.log(`  ${target.countryCode} | ${target.tmComp}: +${addedForTarget} new clubs`)
  }

  console.log(`\nTOTAL NEW CLUBS: ${clubsToInsert.length}`)
  console.log(`TOTAL NEW REAL PLAYERS: ${playersToInsert.length}`)

  // 5. Gera Migration 1: Novas 12 Divisões + Todos os novos Clubes Reais
  const schemaLines = [
    '-- ============================================================================',
    '-- ONZE MANAGER — EXPANSÃO GLOBAL: NOVAS DIVISÕES E CLUBES REAIS (13 PAÍSES)',
    `-- +${NEW_DIVISIONS.length} novas divisões reais + ${clubsToInsert.length} clubes reais do Transfermarkt`,
    '-- ============================================================================',
    'BEGIN;',
    '',
    '-- 1. Novas Divisões Oficiais',
    'INSERT INTO public.competitions (id, country_id, name, slug, type, scope, tier, reputation, is_playable) VALUES',
    NEW_DIVISIONS.map(
      (d) =>
        `  (${sqlStr(d.id)}, ${sqlStr(COUNTRY_IDS[d.countryCode])}, ${sqlStr(d.name)}, ${sqlStr(d.slug)}, 'LEAGUE', 'NATIONAL', ${d.tier}, ${d.rep}, true)`
    ).join(',\n') + '\nON CONFLICT (id) DO UPDATE SET is_playable = true;',
    '',
    '-- 2. Novos Clubes Reais',
    'INSERT INTO public.clubs (id, country_id, default_competition_id, name, short_name, stadium_name, stadium_capacity, reputation, finance_balance) VALUES',
    clubsToInsert
      .map(
        (c) =>
          `  (${sqlStr(c.id)}, ${sqlStr(c.countryId)}, ${sqlStr(c.compId)}, ${sqlStr(c.name)}, ${sqlStr(c.shortName)}, ${sqlStr('Estádio ' + c.name)}, ${12000 + (c.rep * 250)}, ${c.rep}, ${c.finance})`
      )
      .join(',\n') + '\nON CONFLICT (id) DO NOTHING;',
    '',
    'COMMIT;',
  ]

  const migDir = path.join('supabase', 'migrations')
  fs.writeFileSync(
    path.join(migDir, '20261229000036_expand_13_countries_divisions_clubs.sql'),
    schemaLines.join('\n'),
    'utf8'
  )

  // 6. Gera Migrations de Jogadores Reais em lotes <= 220 KB para rodar 1-clique no Supabase SQL Editor!
  const MAX_BYTES = 210_000
  let partNum = 1
  let currentRows = []
  let currentSize = 0

  function flushPart() {
    if (currentRows.length === 0) return
    const sql = [
      `-- ONZE MANAGER — EXPANSÃO 13 PAÍSES: JOGADORES REAIS (PARTE ${partNum} — ${currentRows.length} atletas)`,
      'BEGIN;',
      'INSERT INTO public.players (id, club_id, nationality_country_id, first_name, last_name, full_name, age, position, overall, potential, value, wage, contract_until, preferred_foot, height_cm, external_id, data_source, is_active, is_fictional, is_loan, loan_from_club_name) VALUES',
      currentRows.join(',\n'),
      'ON CONFLICT (id) DO NOTHING;',
      'COMMIT;',
    ].join('\n')

    const fileName = `202612290000${36 + partNum}_expand_13_countries_players_part_${partNum}.sql`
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
