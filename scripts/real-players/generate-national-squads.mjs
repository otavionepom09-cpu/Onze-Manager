import fs from 'fs'
import path from 'path'

const dir = path.join('scripts', 'real-players', 'data', 'transfermarkt')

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

function calcOvr(mv, baseRep) {
  if (mv >= 120_000_000) return 92
  if (mv >= 90_000_000) return 90
  if (mv >= 70_000_000) return 88
  if (mv >= 50_000_000) return 86
  if (mv >= 35_000_000) return 84
  if (mv >= 25_000_000) return 82
  if (mv >= 16_000_000) return 80
  if (mv >= 10_000_000) return 78
  if (mv >= 6_000_000) return 76
  if (mv >= 3_500_000) return 74
  if (mv >= 1_800_000) return 72
  if (mv >= 800_000) return 70
  if (mv >= 350_000) return 68
  if (mv >= 120_000) return 65
  return Math.max(60, Math.min(72, baseRep - 8))
}

function calcAge(dob) {
  if (!dob || dob.length < 4) return 25
  const y = Number(dob.slice(0, 4))
  if (Number.isNaN(y) || y < 1982 || y > 2009) return -1
  return 2026 - y
}

// 96 Seleções FIFA (todas as 6 confederações) -> citizenship exato no Transfermarkt
const TARGET_NATIONS = [
  // CONMEBOL (10)
  { code: 'BRA', tm: ['Brazil'], rep: 93 },
  { code: 'ARG', tm: ['Argentina'], rep: 95 },
  { code: 'URU', tm: ['Uruguay'], rep: 86 },
  { code: 'COL', tm: ['Colombia'], rep: 85 },
  { code: 'ECU', tm: ['Ecuador'], rep: 82 },
  { code: 'PAR', tm: ['Paraguay'], rep: 78 },
  { code: 'CHI', tm: ['Chile'], rep: 78 },
  { code: 'PER', tm: ['Peru'], rep: 76 },
  { code: 'VEN', tm: ['Venezuela'], rep: 76 },
  { code: 'BOL', tm: ['Bolivia'], rep: 71 },

  // UEFA (36)
  { code: 'ESP', tm: ['Spain'], rep: 94 },
  { code: 'FRA', tm: ['France'], rep: 94 },
  { code: 'ENG', tm: ['England'], rep: 92 },
  { code: 'GER', tm: ['Germany'], rep: 90 },
  { code: 'POR', tm: ['Portugal'], rep: 90 },
  { code: 'NED', tm: ['Netherlands'], rep: 88 },
  { code: 'ITA', tm: ['Italy'], rep: 87 },
  { code: 'BEL', tm: ['Belgium'], rep: 86 },
  { code: 'CRO', tm: ['Croatia'], rep: 85 },
  { code: 'SUI', tm: ['Switzerland'], rep: 83 },
  { code: 'AUT', tm: ['Austria'], rep: 82 },
  { code: 'DEN', tm: ['Denmark'], rep: 82 },
  { code: 'SWE', tm: ['Sweden'], rep: 81 },
  { code: 'NOR', tm: ['Norway'], rep: 82 },
  { code: 'POL', tm: ['Poland'], rep: 80 },
  { code: 'UKR', tm: ['Ukraine'], rep: 81 },
  { code: 'TUR', tm: ['Turkey', 'Türkiye'], rep: 82 },
  { code: 'SRB', tm: ['Serbia'], rep: 81 },
  { code: 'CZE', tm: ['Czech Republic', 'Czechia'], rep: 79 },
  { code: 'HUN', tm: ['Hungary'], rep: 79 },
  { code: 'ROU', tm: ['Romania'], rep: 77 },
  { code: 'GRE', tm: ['Greece'], rep: 79 },
  { code: 'SCO', tm: ['Scotland'], rep: 79 },
  { code: 'WAL', tm: ['Wales'], rep: 77 },
  { code: 'IRL', tm: ['Ireland'], rep: 76 },
  { code: 'NIR', tm: ['Northern Ireland'], rep: 73 },
  { code: 'SVK', tm: ['Slovakia'], rep: 78 },
  { code: 'SVN', tm: ['Slovenia'], rep: 78 },
  { code: 'FIN', tm: ['Finland'], rep: 74 },
  { code: 'ISL', tm: ['Iceland'], rep: 74 },
  { code: 'BIH', tm: ['Bosnia-Herzegovina', 'Bosnia and Herzegovina'], rep: 75 },
  { code: 'GEO', tm: ['Georgia'], rep: 77 },
  { code: 'ALB', tm: ['Albania'], rep: 76 },
  { code: 'MKD', tm: ['North Macedonia'], rep: 74 },
  { code: 'MNE', tm: ['Montenegro'], rep: 73 },
  { code: 'KOS', tm: ['Kosovo'], rep: 74 },

  // CAF — África (20)
  { code: 'MAR', tm: ['Morocco'], rep: 85 },
  { code: 'SEN', tm: ['Senegal'], rep: 84 },
  { code: 'NGA', tm: ['Nigeria'], rep: 84 },
  { code: 'CIV', tm: ["Cote d'Ivoire", "Côte d'Ivoire", 'Ivory Coast'], rep: 83 },
  { code: 'EGY', tm: ['Egypt'], rep: 82 },
  { code: 'ALG', tm: ['Algeria'], rep: 81 },
  { code: 'CMR', tm: ['Cameroon'], rep: 80 },
  { code: 'GHA', tm: ['Ghana'], rep: 79 },
  { code: 'TUN', tm: ['Tunisia'], rep: 78 },
  { code: 'MLI', tm: ['Mali'], rep: 79 },
  { code: 'COD', tm: ['DR Congo', 'Congo DR', 'Democratic Republic of the Congo'], rep: 78 },
  { code: 'RSA', tm: ['South Africa'], rep: 76 },
  { code: 'BFA', tm: ['Burkina Faso'], rep: 76 },
  { code: 'GUI', tm: ['Guinea'], rep: 76 },
  { code: 'CPV', tm: ['Cape Verde'], rep: 74 },
  { code: 'ANG', tm: ['Angola'], rep: 74 },
  { code: 'GAB', tm: ['Gabon'], rep: 74 },
  { code: 'ZAM', tm: ['Zambia'], rep: 73 },
  { code: 'UGA', tm: ['Uganda'], rep: 71 },
  { code: 'MOZ', tm: ['Mozambique'], rep: 70 },

  // CONCACAF (12)
  { code: 'USA', tm: ['United States'], rep: 82 },
  { code: 'MEX', tm: ['Mexico'], rep: 81 },
  { code: 'CAN', tm: ['Canada'], rep: 81 },
  { code: 'JAM', tm: ['Jamaica'], rep: 76 },
  { code: 'PAN', tm: ['Panama'], rep: 75 },
  { code: 'CRC', tm: ['Costa Rica'], rep: 75 },
  { code: 'HON', tm: ['Honduras'], rep: 72 },
  { code: 'SLV', tm: ['El Salvador'], rep: 69 },
  { code: 'GUA', tm: ['Guatemala'], rep: 70 },
  { code: 'TRI', tm: ['Trinidad and Tobago'], rep: 69 },
  { code: 'HAI', tm: ['Haiti'], rep: 71 },
  { code: 'CUW', tm: ['Curacao', 'Curaçao'], rep: 71 },

  // AFC — Ásia (14)
  { code: 'JPN', tm: ['Japan'], rep: 84 },
  { code: 'KOR', tm: ['Korea, South', 'South Korea'], rep: 83 },
  { code: 'IRN', tm: ['Iran'], rep: 80 },
  { code: 'AUS', tm: ['Australia'], rep: 80 },
  { code: 'KSA', tm: ['Saudi Arabia'], rep: 76 },
  { code: 'QAT', tm: ['Qatar'], rep: 75 },
  { code: 'UZB', tm: ['Uzbekistan'], rep: 76 },
  { code: 'IRQ', tm: ['Iraq'], rep: 74 },
  { code: 'UAE', tm: ['United Arab Emirates'], rep: 73 },
  { code: 'JOR', tm: ['Jordan'], rep: 74 },
  { code: 'OMA', tm: ['Oman'], rep: 71 },
  { code: 'CHN', tm: ['China'], rep: 72 },
  { code: 'IDN', tm: ['Indonesia'], rep: 73 },
  { code: 'THA', tm: ['Thailand'], rep: 70 },

  // OFC — Oceania (4)
  { code: 'NZL', tm: ['New Zealand'], rep: 74 },
  { code: 'FIJ', tm: ['Fiji'], rep: 64 },
  { code: 'NCL', tm: ['New Caledonia'], rep: 65 },
  { code: 'TAH', tm: ['Tahiti', 'French Polynesia'], rep: 64 },
]

// 1. Load latest market values
const mvMap = new Map()
const mvLines = fs.readFileSync(path.join(dir, 'player_latest_market_value.csv'), 'utf8').split(/\r?\n/)
for (let i = 1; i < mvLines.length; i++) {
  if (!mvLines[i]) continue
  const [pid, , val] = mvLines[i].split(',')
  const num = Number(val)
  if (pid && num > 0) mvMap.set(pid, num)
}

// Lookup map citizenship -> nation entry
const citToNation = new Map()
for (const n of TARGET_NATIONS) {
  for (const alias of n.tm) {
    citToNation.set(alias.toLowerCase(), n)
  }
}

// 2. Stream player_profiles.csv
const poolByCode = new Map()
const profLines = fs.readFileSync(path.join(dir, 'player_profiles.csv'), 'utf8').split(/\r?\n/)
const header = parseCSVLine(profLines[0])
const idxId = header.indexOf('player_id')
const idxName = header.indexOf('player_name')
const idxDob = header.indexOf('date_of_birth')
const idxCit = header.indexOf('citizenship')
const idxPos = header.indexOf('position')
const idxClub = header.indexOf('current_club_name')
const idxDeath = header.indexOf('date_of_death')

for (let i = 1; i < profLines.length; i++) {
  const line = profLines[i]
  if (!line) continue
  const cols = parseCSVLine(line)
  if (cols[idxDeath]) continue
  const club = (cols[idxClub] || '').trim()
  if (!club || club === 'Retired' || club === 'Career break') continue

  const citRaw = (cols[idxCit] || '').trim().toLowerCase()
  // Transfermarkt às vezes tem "DR Congo  France" ou apenas o país principal
  let nation = citToNation.get(citRaw)
  if (!nation && citRaw) {
    for (const [k, v] of citToNation.entries()) {
      if (citRaw === k || citRaw.startsWith(k + ' ')) {
        nation = v
        break
      }
    }
  }
  if (!nation) continue

  const age = calcAge(cols[idxDob])
  if (age < 17 || age > 40) continue

  const pid = cols[idxId]
  const mv = mvMap.get(pid) || 0
  const rawName = (cols[idxName] || '').replace(/\s*\(\d+\)\s*$/, '').trim()
  if (!rawName) continue

  const pos = mapPosition(cols[idxPos])
  const ovr = calcOvr(mv, nation.rep)

  if (!poolByCode.has(nation.code)) poolByCode.set(nation.code, [])
  poolByCode.get(nation.code).push({
    id: `nt-${nation.code}-${pid}`,
    name: rawName,
    pos,
    age,
    ovr,
    mv,
  })
}

// 3. Pick balanced top 26 real players per nation (at least 2 GK, 7 DEF, 7 MID, 5 FWD)
const DEF_POS = new Set(['CB', 'LB', 'RB'])
const MID_POS = new Set(['DM', 'CM', 'AM'])
const FWD_POS = new Set(['LW', 'RW', 'CF', 'ST'])

const finalSquads = {}
let totalPlayers = 0
let coveredNations = 0

for (const n of TARGET_NATIONS) {
  const raw = (poolByCode.get(n.code) || []).sort((a, b) => b.mv - a.mv || b.ovr - a.ovr)
  const picked = []
  const used = new Set()

  const take = (pred, limit) => {
    let count = 0
    for (const p of raw) {
      if (count >= limit) break
      if (used.has(p.id)) continue
      if (pred(p)) {
        used.add(p.id)
        picked.push(p)
        count++
      }
    }
  }

  take((p) => p.pos === 'GK', 3)
  take((p) => DEF_POS.has(p.pos), 8)
  take((p) => MID_POS.has(p.pos), 8)
  take((p) => FWD_POS.has(p.pos), 6)
  take(() => true, 26 - picked.length)

  picked.sort((a, b) => b.ovr - a.ovr || b.mv - a.mv)

  if (picked.length >= 11) coveredNations++
  totalPlayers += picked.length
  finalSquads[n.code] = picked.map((p) => [p.name, p.pos, p.age, p.ovr])
}

console.log(`Covered nations (>=11 real players): ${coveredNations}/${TARGET_NATIONS.length}, total real players: ${totalPlayers}`)
const low = TARGET_NATIONS.filter((n) => (finalSquads[n.code]?.length || 0) < 16)
if (low.length > 0) {
  console.log('Low coverage:', low.map((n) => `${n.code}:${finalSquads[n.code]?.length || 0}`).join(', '))
}

const tsOut = `// Gerado automaticamente a partir do dataset oficial Transfermarkt (${coveredNations} seleções, ${totalPlayers} jogadores reais)
// Formato compacto: [nome, posicao, idade, overall]
export type CompactNatPlayer = [string, string, number, number]

export const REAL_MEN_NATIONAL_SQUADS: Record<string, CompactNatPlayer[]> = ${JSON.stringify(finalSquads)}
`

fs.writeFileSync(path.join('src', 'lib', 'constants', 'nationalSquadsData.ts'), tsOut, 'utf8')
console.log('Saved src/lib/constants/nationalSquadsData.ts')
