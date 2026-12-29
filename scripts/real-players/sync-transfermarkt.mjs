import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const TM_DIR = path.join(ROOT, 'scripts', 'real-players', 'data', 'transfermarkt')
const MIG_DIR = path.join(ROOT, 'supabase', 'migrations')

function loadEnv() {
  const raw = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8')
  const env = {}
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf('=')
    if (idx > 0) {
      env[line.slice(0, idx).trim()] = line
        .slice(idx + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '')
    }
  }
  return env
}

function norm(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(\d+\)/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseCsvLine(line) {
  const out = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out
}

function mapTmPosition(tmPos) {
  const p = (tmPos || '').toLowerCase()
  if (p.includes('goalkeeper')) return 'GK'
  if (p.includes('centre-back') || p.includes('center-back')) return 'CB'
  if (p.includes('right-back')) return 'RB'
  if (p.includes('left-back')) return 'LB'
  if (p.includes('defensive midfield')) return 'DM'
  if (p.includes('central midfield')) return 'CM'
  if (p.includes('attacking midfield')) return 'AM'
  if (p.includes('right winger') || p.includes('right midfield')) return 'RW'
  if (p.includes('left winger') || p.includes('left midfield')) return 'LW'
  if (p.includes('second striker')) return 'CF'
  if (p.includes('centre-forward') || p.includes('center-forward') || p.includes('striker')) return 'ST'
  if (p.includes('defender')) return 'CB'
  if (p.includes('midfield')) return 'CM'
  if (p.includes('attack')) return 'ST'
  return null
}

function mapFoot(f) {
  const s = (f || '').toLowerCase()
  if (s === 'left') return 'LEFT'
  if (s === 'right') return 'RIGHT'
  if (s === 'both') return 'BOTH'
  return null
}

function calcRealisticOvrAndPot(mvEur, age, clubRep) {
  const mv = Number(mvEur) || 0
  let ovr
  if (mv >= 150_000_000) ovr = 92
  else if (mv >= 110_000_000) ovr = 90
  else if (mv >= 80_000_000) ovr = 88
  else if (mv >= 60_000_000) ovr = 86
  else if (mv >= 45_000_000) ovr = 84
  else if (mv >= 30_000_000) ovr = 82
  else if (mv >= 20_000_000) ovr = 80
  else if (mv >= 12_000_000) ovr = 78
  else if (mv >= 7_000_000) ovr = 76
  else if (mv >= 4_000_000) ovr = 74
  else if (mv >= 2_000_000) ovr = 72
  else if (mv >= 1_000_000) ovr = 70
  else if (mv >= 500_000) ovr = 68
  else if (mv >= 250_000) ovr = 65
  else if (mv >= 100_000) ovr = 62
  else ovr = Math.max(54, Math.min(68, Math.round(clubRep * 0.78)))

  // Bônus justo de experiência para veteranos (30-37 anos) cujo valor de mercado cai só pela idade
  if (age >= 30 && age <= 38 && mv >= 1_000_000) {
    const vetBonus = age >= 34 ? 5 : age >= 32 ? 4 : 2
    ovr = Math.min(89, ovr + vetBonus)
  } else if (age >= 30 && clubRep >= 78 && mv >= 300_000) {
    ovr = Math.min(80, ovr + 3)
  }

  // Teto coerente para jovens <= 20 anos (exceto fenômenos de >= €15M)
  if (age <= 20 && mv < 15_000_000) {
    ovr = Math.min(ovr, 74)
  }

  ovr = Math.max(50, Math.min(93, Math.round(ovr)))

  // Potencial realista baseado na idade + valor
  let pot = ovr
  if (age <= 19) pot = Math.min(94, ovr + (mv >= 10_000_000 ? 11 : mv >= 2_000_000 ? 10 : 8))
  else if (age <= 22) pot = Math.min(93, ovr + (mv >= 15_000_000 ? 7 : 6))
  else if (age <= 25) pot = Math.min(92, ovr + 3)
  else if (age <= 28) pot = Math.min(91, ovr + 1)

  const value = mv >= 50_000 ? Math.round(mv) : Math.max(50_000, Math.round(Math.pow(Math.max(1, ovr - 48), 2.5) * 450))
  const wage = Math.max(2500, Math.round(value * 0.0045))

  return { ovr, pot, value, wage }
}

function normalizeContractDate(rawDate) {
  if (!rawDate || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return null
  const year = Number(rawDate.slice(0, 4))
  if (year < 2026) return '2026-06-30' // em fim de contrato na temporada 2026
  if (year > 2033) return '2031-06-30'
  return rawDate
}

function sqlStr(val) {
  if (val === null || val === undefined || val === '') return 'NULL'
  return `'${String(val).replace(/'/g, "''")}'`
}

async function fetchAllRest(url, key, endpoint) {
  const rows = []
  let offset = 0
  const pageSize = 1000
  while (true) {
    const res = await fetch(`${url}/rest/v1/${endpoint}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Range: `${offset}-${offset + pageSize - 1}`,
      },
    })
    if (!res.ok) throw new Error(`REST ${endpoint} failed: ${res.status}`)
    const batch = await res.json()
    rows.push(...batch)
    if (batch.length < pageSize) break
    offset += pageSize
  }
  return rows
}

async function main() {
  console.log('1. Carregando valores de mercado do Transfermarkt...')
  const mvMap = new Map()
  const mvLines = fs.readFileSync(path.join(TM_DIR, 'player_latest_market_value.csv'), 'utf8').split(/\r?\n/)
  for (let i = 1; i < mvLines.length; i++) {
    const l = mvLines[i]
    if (!l) continue
    const [pid, , val] = l.split(',')
    const num = Number(val)
    if (pid && num > 0) mvMap.set(pid, num)
  }
  console.log(`   ${mvMap.size} valores de mercado carregados.`)

  console.log('2. Indexando 94.000+ perfis do Transfermarkt...')
  const byName = new Map()
  const profLines = fs.readFileSync(path.join(TM_DIR, 'player_profiles.csv'), 'utf8').split(/\r?\n/)
  const headers = parseCsvLine(profLines[0])
  const idx = Object.fromEntries(headers.map((h, i) => [h, i]))

  let parsedCount = 0
  for (let i = 1; i < profLines.length; i++) {
    const l = profLines[i]
    if (!l) continue
    const cols = parseCsvLine(l)
    const clubName = cols[idx.current_club_name] || ''
    if (clubName === 'Retired' || clubName === 'Career break') continue

    const pid = cols[idx.player_id]
    const rawName = (cols[idx.player_name] || '').replace(/\s*\(\d+\)\s*$/, '').trim()
    const key = norm(rawName)
    if (!key) continue

    const rec = {
      tmId: pid,
      name: rawName,
      dob: cols[idx.date_of_birth] || '',
      height: Math.round(Number(cols[idx.height]) || 0),
      pos: mapTmPosition(cols[idx.position]),
      foot: mapFoot(cols[idx.foot]),
      clubNorm: norm(clubName),
      clubName: clubName.replace(/\s*\(\d+\)\s*$/, '').trim(),
      contractExpires: normalizeContractDate(cols[idx.contract_expires]),
      loanFrom: (cols[idx.on_loan_from_club_name] || '').replace(/\s*\(\d+\)\s*$/, '').trim(),
      mv: mvMap.get(pid) || 0,
    }
    const arr = byName.get(key)
    if (arr) arr.push(rec)
    else byName.set(key, [rec])
    parsedCount++
  }
  console.log(`   ${parsedCount} perfis ativos indexados (${byName.size} nomes únicos).`)

  const env = loadEnv()
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  console.log('3. Buscando clubes e jogadores reais do Supabase...')
  const clubs = await fetchAllRest(url, key, 'clubs?select=id,name,reputation')
  const clubMap = new Map(clubs.map((c) => [c.id, { name: c.name, norm: norm(c.name), rep: Number(c.reputation) || 65 }]))
  const dbPlayers = await fetchAllRest(
    url,
    key,
    'players?is_fictional=eq.false&select=id,club_id,first_name,last_name,full_name,position,age,birth_date,overall,potential'
  )
  console.log(`   ${clubs.length} clubes e ${dbPlayers.length} jogadores reais carregados do banco.`)

  let matched = 0
  let posFixed = 0
  let loansFound = 0
  let expiringFound = 0
  const updates = []
  const corinthiansSample = []

  for (const p of dbPlayers) {
    const club = clubMap.get(p.club_id) || { name: '', norm: '', rep: 65 }
    const candidates = new Set([
      norm(`${p.first_name || ''} ${p.last_name || ''}`),
      norm(p.full_name || ''),
    ])

    let hit = null
    for (const cand of candidates) {
      if (!cand) continue
      const list = byName.get(cand)
      if (!list || list.length === 0) continue

      // 1) Melhor match: mesma data de nascimento (0% homônimos!)
      // 2) Mesmo clube (ou emprestado pelo mesmo clube) + idade próxima
      // 3) Nome único no Transfermarkt com idade compatível (±2 anos)
      const ageMatches = (r) => {
        if (!r.dob || !p.age) return true
        const tmAge = 2026 - Number(r.dob.slice(0, 4))
        return Math.abs(tmAge - p.age) <= 2
      }
      const clubMatches = (r) =>
        Boolean(club.norm) &&
        (r.clubNorm.includes(club.norm) ||
          club.norm.includes(r.clubNorm) ||
          (r.loanFrom && (norm(r.loanFrom).includes(club.norm) || club.norm.includes(norm(r.loanFrom)))))

      hit =
        list.find((r) => p.birth_date && r.dob === p.birth_date) ||
        list.find((r) => clubMatches(r) && ageMatches(r)) ||
        (list.length === 1 && ageMatches(list[0]) ? list[0] : null)
      if (hit) break
    }

    if (!hit) continue
    matched++

    const newPos = hit.pos || p.position
    if (newPos !== p.position) posFixed++

    const { ovr, pot, value, wage } = calcRealisticOvrAndPot(hit.mv, p.age || 25, club.rep)
    const isLoan = Boolean(hit.loanFrom)
    if (isLoan) loansFound++
    if (hit.contractExpires && hit.contractExpires <= '2026-12-31') expiringFound++

    const heightVal = hit.height >= 155 && hit.height <= 215 ? hit.height : null

    updates.push({
      id: p.id,
      pos: newPos,
      ovr,
      pot,
      value,
      wage,
      contract: hit.contractExpires,
      foot: hit.foot,
      height: heightVal,
      isLoan,
      loanFrom: isLoan ? hit.loanFrom : null,
    })

    if (club.norm.includes('corinthians')) {
      corinthiansSample.push({
        name: `${p.first_name} ${p.last_name}`.trim(),
        oldPos: p.position,
        newPos,
        oldOvr: p.overall,
        newOvr: ovr,
        mv: hit.mv,
        contract: hit.contractExpires || '-',
        loanFrom: hit.loanFrom || '-',
      })
    }
  }

  console.log(`\n=== RESUMO DO CRUZAMENTO TRANSFERMARKT ===`)
  console.log(`Jogadores reais cruzados com sucesso: ${matched} / ${dbPlayers.length} (${Math.round((matched / dbPlayers.length) * 100)}%)`)
  console.log(`Posições corrigidas: ${posFixed}`)
  console.log(`Jogadores emprestados identificados: ${loansFound}`)
  console.log(`Jogadores em fim de contrato (2026): ${expiringFound}`)
  console.log(`\nAmostra Corinthians (top 15 por OVR):`)
  for (const s of corinthiansSample.sort((a, b) => b.newOvr - a.newOvr).slice(0, 15)) {
    console.log(
      `  ${s.name.padEnd(22)} | ${s.oldPos}->${s.newPos.padEnd(2)} | OVR ${s.oldOvr}->${s.newOvr} | MV €${(s.mv / 1e6).toFixed(1)}M | Fim: ${s.contract} | Emp: ${s.loanFrom}`
    )
  }

  // 4. Gera Migração de Schema + Limpeza dos 5.852 fictícios antigos
  const schemaSql = `-- ============================================================================
-- ONZE MANAGER — SCHEMA DE EMPRÉSTIMO REAL + LIMPEZA DE FICTÍCIOS ANTIGOS
-- Execute ESTE arquivo primeiro no Supabase SQL Editor.
-- ============================================================================

BEGIN;

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS is_loan BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS loan_from_club_name TEXT;

-- Remove jogadores fictícios antigos (is_fictional = true) de clubes que já têm >= 15 jogadores reais
DELETE FROM public.players p
WHERE p.is_fictional = true
  AND EXISTS (
    SELECT 1
    FROM public.players r
    WHERE r.club_id = p.club_id
      AND r.is_fictional = false
    GROUP BY r.club_id
    HAVING count(*) >= 15
  );

COMMIT;
`
  fs.writeFileSync(path.join(MIG_DIR, '20261229000029_transfermarkt_schema_and_cleanup.sql'), schemaSql, 'utf8')

  // 5. Gera arquivos SQL de atualização divididos em lotes seguros (~1500 linhas / ~280 KB cada)
  const CHUNK_SIZE = 1500
  const totalParts = Math.ceil(updates.length / CHUNK_SIZE)
  for (let part = 0; part < totalParts; part++) {
    const slice = updates.slice(part * CHUNK_SIZE, (part + 1) * CHUNK_SIZE)
    const valuesSql = slice
      .map(
        (u) =>
          `(${sqlStr(u.id)}::uuid, ${sqlStr(u.pos)}, ${u.ovr}, ${u.pot}, ${u.value}, ${u.wage}, ${
            u.contract ? `${sqlStr(u.contract)}::date` : 'NULL::date'
          }, ${sqlStr(u.foot)}, ${u.height ?? 'NULL::int'}, ${u.isLoan ? 'true' : 'false'}, ${sqlStr(u.loanFrom)})`
      )
      .join(',\n')

    const sql = `-- ============================================================================
-- ONZE MANAGER — ATUALIZAÇÃO TRANSFERMARKT (PARTE ${part + 1} DE ${totalParts})
-- ${slice.length} jogadores reais (posição exata, overall, valor, contrato e empréstimo)
-- ============================================================================

BEGIN;

WITH tm(id, pos, ovr, pot, val, wg, contract_dt, foot, h_cm, is_ln, ln_from) AS (
VALUES
${valuesSql}
)
UPDATE public.players p
SET
  position = tm.pos,
  overall = tm.ovr,
  potential = tm.pot,
  value = tm.val,
  wage = tm.wg,
  contract_until = COALESCE(tm.contract_dt, p.contract_until),
  preferred_foot = COALESCE(tm.foot, p.preferred_foot),
  height_cm = COALESCE(tm.h_cm, p.height_cm),
  is_loan = tm.is_ln,
  loan_from_club_name = tm.ln_from
FROM tm
WHERE p.id = tm.id;

-- Sincroniza carreiras já ativas
UPDATE public.save_players sp
SET current_overall = p.overall
FROM public.players p
WHERE sp.player_id = p.id
  AND p.id IN (${slice.map((u) => `${sqlStr(u.id)}::uuid`).join(',')});

COMMIT;
`
    const fileName = `2026122900003${part}_transfermarkt_sync_part_${part + 1}.sql`
    fs.writeFileSync(path.join(MIG_DIR, fileName), sql, 'utf8')
    console.log(`   Gerado: supabase/migrations/${fileName} (${Math.round(Buffer.byteLength(sql) / 1024)} KB)`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
