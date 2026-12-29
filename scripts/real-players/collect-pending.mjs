import fs from 'node:fs'
import path from 'node:path'
import { generateRealisticAttributes } from './lib/attributes.mjs'
import {
  REFERENCE_DATE,
  calculateAgeAtReference,
  fetchWikidataEntitiesBatch,
  resolvePlayerPositions,
  resolveWikidataIdsBatch,
  sleep,
  splitPlayerName,
} from './lib/wiki-etl.mjs'

const USER_AGENT = 'OnzeManagerETL/1.0 (https://github.com/otavionepom09-cpu/Onze-Manager)'

async function fetchJson(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

/**
 * Busca elenco expandido (incluindo predefinições transcluídas como {{Elenco atual do ...}})
 * na Wikipedia PT ou ES usando action=parse&prop=text (HTML renderizado) para extrair
 * links de jogadores e posições de tabelas de elenco.
 */
async function fetchExpandedSquad(clubName, lang) {
  const search = await fetchJson(
    `https://${lang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(clubName)}&limit=4&namespace=0&format=json`
  )
  const titles = Array.isArray(search?.[1]) ? search[1] : []
  for (const title of titles) {
    const secData = await fetchJson(
      `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&redirects=1&prop=sections&format=json`
    )
    const sections = secData?.parse?.sections || []
    const sec = sections.find((s) =>
      lang === 'pt'
        ? /^(elenco atual|plantel atual|elenco profissional|elenco)$/i.test(s.line.replace(/<[^>]+>/g, '').trim())
        : /(plantilla|jugadores|equipo actual)/i.test(s.line) && !/(goleadores|ex|hist|cuerpo|entrenador)/i.test(s.line)
    )
    if (!sec) continue

    const htmlData = await fetchJson(
      `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(secData.parse.title)}&prop=text&section=${sec.index}&format=json`
    )
    const html = htmlData?.parse?.text?.['*'] || ''
    if (!html || html.length < 500) continue

    // Extrai linhas <tr> da tabela de elenco
    const players = []
    const seen = new Set()
    const trMatches = html.match(/<tr[\s\S]*?<\/tr>/gi) || []
    let currentPos = 'CM'

    for (const tr of trMatches) {
      if (/goleiro|portero/i.test(tr) && /<th/i.test(tr)) { currentPos = 'GK'; continue }
      if (/zagueiro|defensa|defensor/i.test(tr) && /<th/i.test(tr)) { currentPos = 'CB'; continue }
      if (/lateral/i.test(tr) && /<th/i.test(tr)) { currentPos = 'RB'; continue }
      if (/volante/i.test(tr) && /<th/i.test(tr)) { currentPos = 'DM'; continue }
      if (/meia|meio|centrocamp/i.test(tr) && /<th/i.test(tr)) { currentPos = 'CM'; continue }
      if (/atacante|delantero/i.test(tr) && /<th/i.test(tr)) { currentPos = 'ST'; continue }

      // Ignora cabeçalhos ou links de bandeiras/países/clubes
      if (/<th/i.test(tr)) continue
      const posCell = tr.match(/>\s*(GK|GL|G|POR|DF|ZG|Z|DEF|LD|LE|LB|RB|MF|VL|V|MC|M|MED|FW|AT|A|DEL)\s*</i)
      const posMap = {
        GK: 'GK', GL: 'GK', G: 'GK', POR: 'GK',
        DF: 'DF', ZG: 'CB', Z: 'CB', DEF: 'DF',
        LD: 'RB', RB: 'RB', LE: 'LB', LB: 'LB',
        MF: 'MF', VL: 'DM', V: 'DM', MC: 'CM', M: 'MF', MED: 'MF',
        FW: 'FW', AT: 'FW', A: 'FW', DEL: 'FW',
      }
      const rowPos = posCell ? (posMap[posCell[1].toUpperCase()] || currentPos) : currentPos

      // Pega links <a href="/wiki/..." title="...">Nome</a> ignorando bandeiras, arquivos e notas
      const linkRegex = /<a\s+href="\/wiki\/([^":#]+)"[^>]*title="([^"]+)"[^>]*>([^<]+)<\/a>/gi
      let lm
      let chosen = null
      while ((lm = linkRegex.exec(tr)) !== null) {
        const href = decodeURIComponent(lm[1]).replace(/_/g, ' ')
        const text = lm[3].trim()
        if (!text || text.length < 3 || /^\d+$/.test(text)) continue
        if (/^(Brasil|Argentina|Uruguai|Espanha|España|Portugal|Colômbia|Paraguai|Chile|Capitão|Emprestado|Futebol|Seleção)/i.test(text)) continue
        if (/Clube|Futebol|F\.C\.|C\.F\.|S\.A\.D\.|Esporte|Atlético|Associação/i.test(href)) continue
        chosen = { wikiTitle: href, displayName: text.replace(/\s*\([^)]*\)\s*$/, '').trim() }
        break
      }

      if (chosen && !seen.has(chosen.displayName.toLowerCase())) {
        seen.add(chosen.displayName.toLowerCase())
        players.push({
          displayName: chosen.displayName,
          wikiTitle: chosen.wikiTitle,
          wikiLang: lang,
          titleBirthYear: null,
          rawPos: rowPos,
          natCode: lang === 'pt' ? 'BRA' : 'ESP',
          isCaptain: /capit[ãa]o|capit[áa]n/i.test(tr),
        })
      }
    }

    if (players.length >= 14) {
      return {
        sourceName: `Wikipedia (${lang.toUpperCase()}) + Wikidata`,
        sourceUrl: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(secData.parse.title.replace(/ /g, '_'))}`,
        players,
      }
    }
  }
  return null
}

const sqlStr = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`)
const sqlArr = (arr) => (!arr || arr.length === 0 ? 'ARRAY[]::TEXT[]' : `ARRAY[${arr.map(sqlStr).join(',')}]::TEXT[]`)

async function main() {
  const dataDir = path.resolve('scripts/real-players/data')
  const outDir = path.resolve('scripts/real-players/output')
  const countries = JSON.parse(fs.readFileSync(path.join(dataDir, 'countries.json'), 'utf8'))
  const countryByCode = new Map(countries.map((c) => [c.code, c.id]))

  const braData = JSON.parse(fs.readFileSync(path.join(outDir, 'brazil_players.json'), 'utf8'))
  const espData = JSON.parse(fs.readFileSync(path.join(outDir, 'spain_players.json'), 'utf8'))
  const braClubs = JSON.parse(fs.readFileSync(path.join(dataDir, 'clubs_bra.json'), 'utf8'))
  const espClubs = JSON.parse(fs.readFileSync(path.join(dataDir, 'clubs_esp.json'), 'utf8'))

  const pendingBra = braData.coverage.filter((c) => c.status !== 'COMPLETE').map((c) => ({
    club: braClubs.find((x) => x.id === c.clubId),
    lang: 'pt',
    defaultCode: 'BRA',
  })).filter((x) => x.club)

  const pendingEsp = espData.coverage.filter((c) => c.status !== 'COMPLETE').map((c) => ({
    club: espClubs.find((x) => x.id === c.clubId),
    lang: 'es',
    defaultCode: 'ESP',
  })).filter((x) => x.club)

  const allPending = [...pendingBra, ...pendingEsp]
  console.log(`Buscando ${allPending.length} clubes pendentes (${pendingBra.length} BRA PT-WP, ${pendingEsp.length} ESP ES-WP)...`)

  const recovered = []
  const ptTitles = []
  const esTitles = []

  for (const item of allPending) {
    const res = await fetchExpandedSquad(item.club.name, item.lang)
    if (res && res.players.length >= 14) {
      recovered.push({ ...item, res })
      for (const p of res.players) {
        if (p.wikiTitle) {
          if (item.lang === 'pt') ptTitles.push(p.wikiTitle)
          else esTitles.push(p.wikiTitle)
        }
      }
      console.log(`  [RECUPERADO] ${item.club.name} (${item.defaultCode}): ${res.players.length} jogadores`)
    }
    await sleep(180)
  }

  console.log(`Total recuperados: ${recovered.length}/${allPending.length}`)
  if (recovered.length === 0) {
    console.log('Nenhum clube pendente adicional recuperado.')
    return
  }

  const ptQids = ptTitles.length ? await resolveWikidataIdsBatch(ptTitles, 'pt') : new Map()
  const esQids = esTitles.length ? await resolveWikidataIdsBatch(esTitles, 'es') : new Map()
  const allQids = [...new Set([...ptQids.values(), ...esQids.values()])]
  const wdMap = allQids.length ? await fetchWikidataEntitiesBatch(allQids) : new Map()

  const seenExt = new Set()
  const finalPlayers = []
  const completeClubIds = []

  for (const { club, lang, defaultCode, res } of recovered) {
    const slotCounters = {}
    const tier = club.competitions?.tier || 4
    const clubPlayers = []
    for (const raw of res.players) {
      const qid = raw.wikiTitle ? (lang === 'pt' ? ptQids.get(raw.wikiTitle) : esQids.get(raw.wikiTitle)) : null
      const wd = qid ? wdMap.get(qid) : null
      const externalId = qid
        ? `wikidata:${qid}`
        : `wiki:${lang}:${club.id.slice(0, 8)}:${raw.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
      if (seenExt.has(externalId)) continue
      seenExt.add(externalId)

      const { age } = calculateAgeAtReference(wd?.birthDate || null, null)
      const { position, secondaryPositions } = resolvePlayerPositions(raw.rawPos, wd?.positions || [], slotCounters)
      const { firstName, lastName } = splitPlayerName(raw.displayName)
      const generated = generateRealisticAttributes({
        externalId,
        position,
        clubReputation: club.reputation || 55,
        divisionTier: tier,
        age,
        isCaptain: raw.isCaptain,
        hasWikidata: Boolean(qid),
      })

      clubPlayers.push({
        club_id: club.id,
        country_id: countryByCode.get(defaultCode),
        first_name: firstName,
        last_name: lastName,
        full_name: wd?.fullName || raw.displayName,
        external_id: externalId,
        source_name: res.sourceName,
        source_url: res.sourceUrl,
        verified_at: REFERENCE_DATE,
        reference_date: REFERENCE_DATE,
        birth_date: wd?.birthDate || null,
        age,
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
    if (clubPlayers.length >= 14) {
      completeClubIds.push(club.id)
      finalPlayers.push(...clubPlayers)
    }
  }

  const lines = [
    `-- ONZE MANAGER — COBERTURA EXTRA DE PENDENTES BRA/ESP (${completeClubIds.length} clubes, ${finalPlayers.length} atletas)`,
    `BEGIN;`,
    `UPDATE public.players SET is_active = FALSE WHERE is_fictional = TRUE AND is_youth_generated = FALSE AND club_id IN (${completeClubIds.map(sqlStr).join(', ')});`,
  ]
  for (let i = 0; i < finalPlayers.length; i += 200) {
    const batch = finalPlayers.slice(i, i + 200)
    lines.push(
      `INSERT INTO public.players (club_id,country_id,first_name,last_name,full_name,external_id,source_name,source_url,verified_at,reference_date,birth_date,age,position,secondary_positions,overall,potential,value,wage,contract_until,height_cm,weight_kg,preferred_foot,is_fictional,is_active,is_youth_generated) VALUES`
    )
    lines.push(
      batch
        .map(
          (p) =>
            `(${sqlStr(p.club_id)},${sqlStr(p.country_id)},${sqlStr(p.first_name)},${sqlStr(p.last_name)},${sqlStr(p.full_name)},${sqlStr(p.external_id)},${sqlStr(p.source_name)},${sqlStr(p.source_url)},${sqlStr(p.verified_at)},${sqlStr(p.reference_date)},${sqlStr(p.birth_date)},${p.age},${sqlStr(p.position)},${sqlArr(p.secondary_positions)},${p.overall},${p.potential},${p.value},${p.wage},'2028-12-31',${p.height_cm ?? 'NULL'},${p.weight_kg ?? 'NULL'},${sqlStr(p.preferred_foot)},FALSE,TRUE,FALSE)`
        )
        .join(',\n')
    )
    lines.push(
      `ON CONFLICT (external_id) WHERE external_id IS NOT NULL DO UPDATE SET club_id=EXCLUDED.club_id,full_name=EXCLUDED.full_name,birth_date=EXCLUDED.birth_date,age=EXCLUDED.age,position=EXCLUDED.position,secondary_positions=EXCLUDED.secondary_positions,overall=EXCLUDED.overall,potential=EXCLUDED.potential,value=EXCLUDED.value,wage=EXCLUDED.wage,height_cm=EXCLUDED.height_cm,weight_kg=EXCLUDED.weight_kg,preferred_foot=EXCLUDED.preferred_foot,source_name=EXCLUDED.source_name,source_url=EXCLUDED.source_url,verified_at=EXCLUDED.verified_at,reference_date=EXCLUDED.reference_date,is_fictional=FALSE,is_active=TRUE;`
    )
  }
  for (let i = 0; i < finalPlayers.length; i += 200) {
    const batch = finalPlayers.slice(i, i + 200)
    lines.push(
      `INSERT INTO public.player_attributes (player_id,finishing,passing,short_passing,long_passing,crossing,dribbling,marking,tackling,heading,first_touch,ball_control,technique,free_kicks,penalties,corners,pace,acceleration,strength,stamina,agility,jumping,balance,natural_fitness,decisions,concentration,positioning,anticipation,teamwork,determination,leadership,composure,vision,creativity,aggression,consistency,goalkeeping,gk_reflexes,gk_positioning,gk_rushing_out,gk_one_on_ones,gk_penalties,gk_aerial_reach,gk_distribution,gk_handling)`
    )
    lines.push(
      `SELECT p.id,v.a1,v.a2,v.a3,v.a4,v.a5,v.a6,v.a7,v.a8,v.a9,v.a10,v.a11,v.a12,v.a13,v.a14,v.a15,v.a16,v.a17,v.a18,v.a19,v.a20,v.a21,v.a22,v.a23,v.a24,v.a25,v.a26,v.a27,v.a28,v.a29,v.a30,v.a31,v.a32,v.a33,v.a34,v.a35,v.a36,v.a37,v.a38,v.a39,v.a40,v.a41,v.a42,v.a43,v.a44 FROM (VALUES`
    )
    lines.push(
      batch
        .map((p) => {
          const a = p.attributes
          return `(${sqlStr(p.external_id)},${a.finishing},${a.passing},${a.short_passing},${a.long_passing},${a.crossing},${a.dribbling},${a.marking},${a.tackling},${a.heading},${a.first_touch},${a.ball_control},${a.technique},${a.free_kicks},${a.penalties},${a.corners},${a.pace},${a.acceleration},${a.strength},${a.stamina},${a.agility},${a.jumping},${a.balance},${a.natural_fitness},${a.decisions},${a.concentration},${a.positioning},${a.anticipation},${a.teamwork},${a.determination},${a.leadership},${a.composure},${a.vision},${a.creativity},${a.aggression},${a.consistency},${a.goalkeeping},${a.gk_reflexes},${a.gk_positioning},${a.gk_rushing_out},${a.gk_one_on_ones},${a.gk_penalties},${a.gk_aerial_reach},${a.gk_distribution},${a.gk_handling})`
        })
        .join(',\n')
    )
    lines.push(
      `) AS v(ext,a1,a2,a3,a4,a5,a6,a7,a8,a9,a10,a11,a12,a13,a14,a15,a16,a17,a18,a19,a20,a21,a22,a23,a24,a25,a26,a27,a28,a29,a30,a31,a32,a33,a34,a35,a36,a37,a38,a39,a40,a41,a42,a43,a44) JOIN public.players p ON p.external_id = v.ext ON CONFLICT (player_id) DO UPDATE SET finishing=EXCLUDED.finishing,passing=EXCLUDED.passing,short_passing=EXCLUDED.short_passing,long_passing=EXCLUDED.long_passing,crossing=EXCLUDED.crossing,dribbling=EXCLUDED.dribbling,marking=EXCLUDED.marking,tackling=EXCLUDED.tackling,heading=EXCLUDED.heading,first_touch=EXCLUDED.first_touch,ball_control=EXCLUDED.ball_control,technique=EXCLUDED.technique,free_kicks=EXCLUDED.free_kicks,penalties=EXCLUDED.penalties,corners=EXCLUDED.corners,pace=EXCLUDED.pace,acceleration=EXCLUDED.acceleration,strength=EXCLUDED.strength,stamina=EXCLUDED.stamina,agility=EXCLUDED.agility,jumping=EXCLUDED.jumping,balance=EXCLUDED.balance,natural_fitness=EXCLUDED.natural_fitness,decisions=EXCLUDED.decisions,concentration=EXCLUDED.concentration,positioning=EXCLUDED.positioning,anticipation=EXCLUDED.anticipation,teamwork=EXCLUDED.teamwork,determination=EXCLUDED.determination,leadership=EXCLUDED.leadership,composure=EXCLUDED.composure,vision=EXCLUDED.vision,creativity=EXCLUDED.creativity,aggression=EXCLUDED.aggression,consistency=EXCLUDED.consistency,goalkeeping=EXCLUDED.goalkeeping,gk_reflexes=EXCLUDED.gk_reflexes,gk_positioning=EXCLUDED.gk_positioning,gk_rushing_out=EXCLUDED.gk_rushing_out,gk_one_on_ones=EXCLUDED.gk_one_on_ones,gk_penalties=EXCLUDED.gk_penalties,gk_aerial_reach=EXCLUDED.gk_aerial_reach,gk_distribution=EXCLUDED.gk_distribution,gk_handling=EXCLUDED.gk_handling;`
    )
  }
  lines.push(`COMMIT;`)
  const sqlPath = path.resolve('supabase/migrations/20261228000017_real_players_pending_fill.sql')
  fs.writeFileSync(sqlPath, lines.join('\n'))
  console.log(`SQL salvo: ${sqlPath} (${Math.round(fs.statSync(sqlPath).size / 1024)} KB, ${completeClubIds.length} clubes, ${finalPlayers.length} jogadores)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
