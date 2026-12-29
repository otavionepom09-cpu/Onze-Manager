/**
 * Biblioteca ETL de fontes públicas verificáveis (Wikipedia CC BY-SA 4.0 + Wikidata CC0)
 * para extração de elencos profissionais reais sem inventar jogadores ou dados.
 */

import { VALID_POSITIONS } from './attributes.mjs'

const USER_AGENT = 'OnzeManagerETL/1.0 (https://github.com/otavionepom09-cpu/Onze-Manager; educational-football-sim)'

export const REFERENCE_DATE = '2026-12-28'

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchJson(url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
      })
      if (res.status === 429 || res.status >= 500) {
        await sleep(800 * attempt)
        continue
      }
      if (!res.ok) return null
      return await res.json()
    } catch {
      if (attempt === retries) return null
      await sleep(600 * attempt)
    }
  }
  return null
}

/**
 * Mapeamento de QIDs de posição de futebol do Wikidata (P413) para posições padronizadas.
 */
const WIKIDATA_POSITION_MAP = {
  Q201330: 'GK', // goalkeeper
  Q55009111: 'CB', // centre-back
  Q11552490: 'CB', // centre-back (alt)
  Q55009116: 'LB', // left-back
  Q55009120: 'RB', // right-back
  Q55009118: 'RB', // full-back -> refined later
  Q336286: 'DF', // defender (generic)
  Q55009124: 'DM', // defensive midfielder
  Q55009129: 'CM', // central midfielder
  Q55009133: 'AM', // attacking midfielder
  Q193592: 'MF', // midfielder (generic)
  Q55009139: 'LW', // left winger
  Q55009142: 'RW', // right winger
  Q6008848: 'RW', // winger
  Q2827965: 'RW', // winger (alt)
  Q55009148: 'CF', // second striker
  Q55009145: 'ST', // centre-forward
  Q280658: 'FW', // forward (generic)
}

/**
 * Mapeia códigos FIFA/ISO-3 de nacionalidade para ISO-3 do nosso banco de dados.
 */
const FIFA_TO_ISO3 = {
  BRA: 'BRA', ARG: 'ARG', URU: 'URU', COL: 'COL', CHI: 'CHI', PAR: 'PRY', PER: 'PER',
  ECU: 'ECU', VEN: 'VEN', BOL: 'BOL', ESP: 'ESP', ENG: 'ENG', POR: 'POR', FRA: 'FRA',
  ITA: 'ITA', GER: 'DEU', NED: 'NLD', BEL: 'BEL', CRO: 'HRV', SUI: 'CHE', AUT: 'AUT',
  DEN: 'DNK', SWE: 'SWE', NOR: 'NOR', POL: 'POL', SRB: 'SRB', UKR: 'UKR', SCO: 'SCO',
  WAL: 'WAL', IRL: 'IRL', NIR: 'NIR', USA: 'USA', MEX: 'MEX', CAN: 'CAN', JPN: 'JPN',
  KOR: 'KOR', AUS: 'AUS', MAR: 'MAR', SEN: 'SEN', NGA: 'NGA', GHA: 'GHA', CIV: 'CIV',
  CMR: 'CMR', EGY: 'EGY', ALG: 'DZA', TUN: 'TUN', ANG: 'AGO', MOZ: 'MOZ', CPV: 'CPV',
  GNB: 'GNB', PAN: 'PAN', CRC: 'CRI', HON: 'HND', JAM: 'JAM', TRI: 'TTO', HAI: 'HTI',
  GEO: 'GEO', TUR: 'TUR', GRE: 'GRC', CZE: 'CZE', SVK: 'SVK', HUN: 'HUN', ROU: 'ROU',
  BUL: 'BGR', FIN: 'FIN', ISL: 'ISL', SVN: 'SVN', BIH: 'BIH', ALB: 'ALB', MKD: 'MKD',
  MNE: 'MNE', RUS: 'RUS', ISR: 'ISR', IRN: 'IRN', KSA: 'SAU', QAT: 'QAT', CHN: 'CHN',
  PAR: 'PAR', CHI: 'CHI',
}

/**
 * Busca a página da Wikipedia (EN ou PT) para um clube.
 */
export async function resolveClubWikiPage(wikiTitle, lang = 'en') {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(wikiTitle)}&redirects=1&prop=sections&format=json`
  const data = await fetchJson(url)
  if (!data?.parse?.sections) return null
  return {
    lang,
    title: data.parse.title,
    pageUrl: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(data.parse.title.replace(/ /g, '_'))}`,
    sections: data.parse.sections,
  }
}

export async function searchClubWikiTitle(query, lang = 'en') {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=5&namespace=0&format=json`
  const data = await fetchJson(url)
  if (!Array.isArray(data) || !Array.isArray(data[1])) return []
  return data[1]
}

/**
 * Extrai a seção de elenco principal do clube a partir das seções da página.
 */
function findSquadSection(sections, lang = 'en') {
  if (lang === 'en') {
    const exact = sections.find((s) =>
      /^(first[- ]team squad|current squad|first[- ]team|senior squad)$/i.test(s.line.replace(/<[^>]+>/g, '').trim())
    )
    if (exact) return exact
    return sections.find((s) =>
      /(first[- ]team|current squad|squad)/i.test(s.line) &&
      !/(out on loan|youth|reserve|women|former|past|notable|coaching|staff|history|records)/i.test(s.line)
    )
  }
  const exactPt = sections.find((s) =>
    /^(elenco atual|plantel atual|elenco profissional|elenco)$/i.test(s.line.replace(/<[^>]+>/g, '').trim())
  )
  if (exactPt) return exactPt
  return sections.find((s) =>
    /(elenco atual|plantel atual|elenco)/i.test(s.line) &&
    !/(emprestad|base|feminino|sub-|técnic|comissão|históri)/i.test(s.line)
  )
}

/**
 * Faz parse de templates {{Fs player|...}} / {{Football squad player|...}} da EN Wikipedia.
 */
function parseEnSquadWikitext(wikitext) {
  const players = []
  // Interrompe antes de subseções como "Out on loan", "Other players under contract", "Youth"
  const cutMatch = wikitext.match(/===\s*(Out on loan|Other players|Reserve|Youth|Under-|Unregistered|Coaching|Staff)/i)
  const relevant = cutMatch ? wikitext.slice(0, cutMatch.index) : wikitext

  // Extrai data de atualização se presente: {{updated|21 December 2026}}
  const updatedMatch = relevant.match(/\{\{(?:updated|as of)\|([^|}\n]+)/i)
  const wikiUpdated = updatedMatch ? updatedMatch[1].replace(/<[^>]+>/g, '').trim() : null

  const regex = /\{\{(?:Fs player|Football squad player|Fs2 player)([^}]*(?:\{\{[^}]*\}\}[^}]*)*)\}\}/gi
  let m
  while ((m = regex.exec(relevant)) !== null) {
    const body = m[1]
    const params = {}
    // Split por | fora de [[...]] e {{...}}
    let depthSq = 0
    let depthCu = 0
    let cur = ''
    const parts = []
    for (let i = 0; i < body.length; i++) {
      const ch = body[i]
      if (ch === '[' && body[i + 1] === '[') { depthSq++; cur += '[['; i++; continue }
      if (ch === ']' && body[i + 1] === ']') { depthSq = Math.max(0, depthSq - 1); cur += ']]'; i++; continue }
      if (ch === '{' && body[i + 1] === '{') { depthCu++; cur += '{{'; i++; continue }
      if (ch === '}' && body[i + 1] === '}') { depthCu = Math.max(0, depthCu - 1); cur += '}}'; i++; continue }
      if (ch === '|' && depthSq === 0 && depthCu === 0) {
        parts.push(cur)
        cur = ''
      } else {
        cur += ch
      }
    }
    if (cur) parts.push(cur)

    for (const part of parts) {
      const eq = part.indexOf('=')
      if (eq > -1) {
        const k = part.slice(0, eq).trim().toLowerCase()
        const v = part.slice(eq + 1).trim()
        params[k] = v
      }
    }

    const rawName = params.name || ''
    if (!rawName) continue

    // Extrai wikiTitle e displayName de [[Target|Display]] ou [[Name]]
    const linkMatch = rawName.match(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/)
    const wikiTitle = linkMatch ? linkMatch[1].trim() : null
    let displayName = linkMatch ? (linkMatch[2] || linkMatch[1]).trim() : rawName.replace(/<[^>]+>/g, '').trim()
    displayName = displayName.replace(/\s*\([^)]*\)\s*$/, '').trim()
    if (!displayName || displayName.length < 2) continue

    // Ano de nascimento no título da Wikipedia se houver (ex: "Matheuzinho (footballer, born 2000)")
    let titleBirthYear = null
    if (wikiTitle) {
      const ym = wikiTitle.match(/born\s+(?:[A-Za-z]+\s+)?(\d{4})/i)
      if (ym) titleBirthYear = parseInt(ym[1], 10)
    }

    const rawPos = (params.pos || 'MF').toUpperCase().replace(/[^A-Z]/g, '')
    const rawNat = (params.nat || 'BRA').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)
    const other = (params.other || '').toLowerCase()
    const isCaptain = /\bcaptain\b/.test(other) && !/vice/.test(other)
    const isOnLoan = /on loan from/.test(other)

    players.push({
      displayName,
      wikiTitle,
      wikiLang: 'en',
      titleBirthYear,
      rawPos,
      natCode: FIFA_TO_ISO3[rawNat] || rawNat || 'BRA',
      isCaptain,
      isOnLoan,
    })
  }

  return { players, wikiUpdated }
}

/**
 * Faz parse de templates {{Elenco de futebol}} / {{Futebol jogador}} da PT Wikipedia.
 */
function parsePtSquadWikitext(wikitext) {
  const players = []
  const cutMatch = wikitext.match(/===\s*(Emprestados|Saídas|Comissão|Base|Sub-|Transferências)/i)
  const relevant = cutMatch ? wikitext.slice(0, cutMatch.index) : wikitext

  // Formato comum na PT-WP: {{Elenco de futebol|...}} ou linhas com {{Futebol jogador|...}} / {{Fs player|...}}
  const fsRes = parseEnSquadWikitext(relevant)
  if (fsRes.players.length > 0) {
    return {
      players: fsRes.players.map((p) => ({ ...p, wikiLang: 'pt' })),
      wikiUpdated: fsRes.wikiUpdated,
    }
  }

  // Formato tabela PT-WP: {{Jogador|...|...}} ou linhas de tabela com [[Nome]]
  const posMapPt = { G: 'GK', GL: 'GK', Z: 'CB', ZG: 'CB', LD: 'RB', LE: 'LB', L: 'RB', V: 'DM', M: 'CM', MC: 'CM', MEI: 'AM', A: 'ST', AT: 'ST', P: 'RW' }
  const lines = relevant.split('\n')
  let currentPos = 'CM'
  for (const line of lines) {
    if (/goleiro/i.test(line)) currentPos = 'GK'
    else if (/zagueiro/i.test(line)) currentPos = 'CB'
    else if (/lateral/i.test(line)) currentPos = 'RB'
    else if (/volante/i.test(line)) currentPos = 'DM'
    else if (/meio|meia/i.test(line)) currentPos = 'CM'
    else if (/atacante/i.test(line)) currentPos = 'ST'

    const tmpl = line.match(/\{\{(?:Elenco de futebol\/jogador|Futebol jogador|Jogador de futebol)([^}]+)\}\}/i)
    if (tmpl) {
      const body = tmpl[1]
      const linkMatch = body.match(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/)
      if (!linkMatch) continue
      const wikiTitle = linkMatch[1].trim()
      const displayName = (linkMatch[2] || linkMatch[1]).replace(/\s*\([^)]*\)\s*$/, '').trim()
      const posM = body.match(/\|\s*(?:pos|posição)\s*=\s*([A-Za-z]+)/i)
      const mappedPos = posM ? (posMapPt[posM[1].toUpperCase()] || currentPos) : currentPos
      players.push({
        displayName,
        wikiTitle,
        wikiLang: 'pt',
        titleBirthYear: null,
        rawPos: mappedPos,
        natCode: 'BRA',
        isCaptain: /capitão/i.test(body),
        isOnLoan: /empréstimo|emprestado/i.test(body),
      })
    }
  }

  return { players, wikiUpdated: null }
}

/**
 * Busca elenco bruto de um clube na Wikipedia (tenta EN primeiro, depois PT).
 */
export async function fetchClubSquadFromWiki(club, customWikiMap = {}) {
  const candidates = []
  if (customWikiMap[club.name]) {
    candidates.push({ title: customWikiMap[club.name], lang: 'en' })
  }
  candidates.push({ title: club.name, lang: 'en' })
  candidates.push({ title: `${club.name} FC`, lang: 'en' })

  for (const cand of candidates) {
    const page = await resolveClubWikiPage(cand.title, cand.lang)
    if (!page) continue
    const sec = findSquadSection(page.sections, cand.lang)
    if (!sec) continue
    const url = `https://${cand.lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page.title)}&prop=wikitext&section=${sec.index}&format=json`
    const data = await fetchJson(url)
    const wt = data?.parse?.wikitext?.['*']
    if (!wt) continue
    const parsed = cand.lang === 'en' ? parseEnSquadWikitext(wt) : parsePtSquadWikitext(wt)
    if (parsed.players.length >= 8) {
      return {
        sourceName: `Wikipedia (${cand.lang.toUpperCase()}) + Wikidata`,
        sourceUrl: page.pageUrl,
        wikiTitle: page.title,
        wikiUpdated: parsed.wikiUpdated,
        players: parsed.players,
      }
    }
  }

  // Fallback: busca via opensearch na EN Wikipedia
  const searchResults = await searchClubWikiTitle(`${club.name} football`, 'en')
  for (const title of searchResults.slice(0, 2)) {
    const page = await resolveClubWikiPage(title, 'en')
    if (!page) continue
    const sec = findSquadSection(page.sections, 'en')
    if (!sec) continue
    const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page.title)}&prop=wikitext&section=${sec.index}&format=json`
    const data = await fetchJson(url)
    const wt = data?.parse?.wikitext?.['*']
    if (!wt) continue
    const parsed = parseEnSquadWikitext(wt)
    if (parsed.players.length >= 8) {
      return {
        sourceName: 'Wikipedia (EN) + Wikidata',
        sourceUrl: page.pageUrl,
        wikiTitle: page.title,
        wikiUpdated: parsed.wikiUpdated,
        players: parsed.players,
      }
    }
  }

  // Fallback: PT Wikipedia
  const ptTitles = await searchClubWikiTitle(club.name, 'pt')
  for (const title of ptTitles.slice(0, 2)) {
    const page = await resolveClubWikiPage(title, 'pt')
    if (!page) continue
    const sec = findSquadSection(page.sections, 'pt')
    if (!sec) continue
    const url = `https://pt.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page.title)}&prop=wikitext&section=${sec.index}&format=json`
    const data = await fetchJson(url)
    const wt = data?.parse?.wikitext?.['*']
    if (!wt) continue
    const parsed = parsePtSquadWikitext(wt)
    if (parsed.players.length >= 8) {
      return {
        sourceName: 'Wikipedia (PT) + Wikidata',
        sourceUrl: page.pageUrl,
        wikiTitle: page.title,
        wikiUpdated: parsed.wikiUpdated,
        players: parsed.players,
      }
    }
  }

  return null
}

/**
 * Resolve em lote (50 por chamada) os QIDs do Wikidata a partir dos títulos da Wikipedia.
 */
export async function resolveWikidataIdsBatch(titles, lang = 'en') {
  const map = new Map() // title -> QID
  const unique = [...new Set(titles.filter(Boolean))]
  for (let i = 0; i < unique.length; i += 25) {
    const batch = unique.slice(i, i + 25)
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(batch.join('|'))}&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json`
    const data = await fetchJson(url, 4)
    if (!data?.query) {
      await sleep(500)
      continue
    }

    const normalized = new Map()
    for (const n of data.query.normalized || []) normalized.set(n.from, n.to)
    const redirects = new Map()
    for (const r of data.query.redirects || []) redirects.set(r.from, r.to)

    const pagesByTitle = new Map()
    for (const page of Object.values(data.query.pages || {})) {
      if (page?.title && page?.pageprops?.wikibase_item) {
        pagesByTitle.set(page.title, page.pageprops.wikibase_item)
      }
    }

    for (const orig of batch) {
      let cur = normalized.get(orig) || orig
      cur = redirects.get(cur) || cur
      const qid = pagesByTitle.get(cur)
      if (qid) map.set(orig, qid)
    }
    await sleep(220)
  }
  return map
}

/**
 * Busca entidades do Wikidata em lote (50 por chamada) para obter:
 * birth_date (P569), height_cm (P2048), weight_kg (P2067), positions (P413),
 * full_name (P1477 / label), preferred_foot (P552/P741).
 */
export async function fetchWikidataEntitiesBatch(qids) {
  const result = new Map()
  const unique = [...new Set(qids.filter(Boolean))]

  for (let i = 0; i < unique.length; i += 45) {
    const batch = unique.slice(i, i + 45)
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join('|')}&props=claims|labels&languages=pt|en&format=json`
    const data = await fetchJson(url)
    if (!data?.entities) continue

    for (const [qid, entity] of Object.entries(data.entities)) {
      if (!entity || entity.missing) continue
      const claims = entity.claims || {}

      // Data de nascimento (P569)
      let birthDate = null
      const p569 = claims.P569?.[0]?.mainsnak?.datavalue?.value?.time
      if (typeof p569 === 'string') {
        const dm = p569.match(/^\+?(\d{4})-(\d{2})-(\d{2})/)
        if (dm) {
          const y = parseInt(dm[1], 10)
          const mo = dm[2] === '00' ? '01' : dm[2]
          const da = dm[3] === '00' ? '01' : dm[3]
          if (y >= 1975 && y <= 2012) {
            birthDate = `${y}-${mo}-${da}`
          }
        }
      }

      // Altura (P2048)
      let heightCm = null
      const hVal = claims.P2048?.[0]?.mainsnak?.datavalue?.value
      if (hVal?.amount) {
        let num = parseFloat(hVal.amount)
        if (num > 1.4 && num < 2.25) num = Math.round(num * 100)
        else num = Math.round(num)
        if (num >= 155 && num <= 215) heightCm = num
      }

      // Peso (P2067)
      let weightKg = null
      const wVal = claims.P2067?.[0]?.mainsnak?.datavalue?.value
      if (wVal?.amount) {
        const num = Math.round(parseFloat(wVal.amount))
        if (num >= 50 && num <= 115) weightKg = num
      }

      // Posições (P413)
      const positions = []
      for (const c of claims.P413 || []) {
        const posQid = c?.mainsnak?.datavalue?.value?.id
        if (posQid && WIKIDATA_POSITION_MAP[posQid]) {
          const mapped = WIKIDATA_POSITION_MAP[posQid]
          if (!positions.includes(mapped)) positions.push(mapped)
        }
      }

      // Nome completo (P1477 ou label)
      const birthName = claims.P1477?.[0]?.mainsnak?.datavalue?.value?.text
      const label = entity.labels?.pt?.value || entity.labels?.en?.value || null
      const fullName = birthName || label

      // Pé dominante (P552 handedness / P741 playing hand - só quando explicitamente presente)
      let preferredFoot = null
      const footQid = claims.P552?.[0]?.mainsnak?.datavalue?.value?.id
      if (footQid === 'Q789447') preferredFoot = 'LEFT'
      else if (footQid === 'Q3039938') preferredFoot = 'RIGHT'
      else if (footQid === 'Q457332') preferredFoot = 'BOTH'

      result.set(qid, {
        qid,
        birthDate,
        heightCm,
        weightKg,
        positions,
        fullName,
        preferredFoot,
      })
    }
    await sleep(150)
  }

  return result
}

/**
 * Calcula idade na data de referência (2026-12-28).
 */
export function calculateAgeAtReference(birthDate, titleBirthYear = null) {
  if (birthDate) {
    const [y, m, d] = birthDate.split('-').map(Number)
    const [ry, rm, rd] = REFERENCE_DATE.split('-').map(Number)
    let age = ry - y
    if (rm < m || (rm === m && rd < d)) age -= 1
    if (age >= 15 && age <= 46) return { age, ageVerified: true }
  }
  if (titleBirthYear && titleBirthYear >= 1978 && titleBirthYear <= 2011) {
    return { age: 2026 - titleBirthYear, ageVerified: true }
  }
  return { age: 23, ageVerified: false }
}

/**
 * Refina posição genérica (DF/MF/FW) para uma das 11 posições padronizadas
 * usando primeiro as posições verificadas no Wikidata (P413) e, se genérico,
 * distribuindo de forma determinística e equilibrada no elenco.
 */
export function resolvePlayerPositions(rawPos, wikidataPositions = [], slotCounters = {}) {
  const specificFromWd = wikidataPositions.filter((p) => VALID_POSITIONS.includes(p))
  if (specificFromWd.length > 0) {
    return {
      position: specificFromWd[0],
      secondaryPositions: specificFromWd.slice(1, 3),
    }
  }

  if (VALID_POSITIONS.includes(rawPos)) {
    return { position: rawPos, secondaryPositions: [] }
  }

  if (rawPos === 'GK') return { position: 'GK', secondaryPositions: [] }

  if (rawPos === 'DF') {
    const idx = (slotCounters.DF = (slotCounters.DF || 0) + 1)
    // Padrão realista de defesa: CB, CB, RB, LB, CB, CB, LB, RB...
    const cycle = ['CB', 'CB', 'RB', 'LB']
    return { position: cycle[(idx - 1) % cycle.length], secondaryPositions: [] }
  }

  if (rawPos === 'MF') {
    const idx = (slotCounters.MF = (slotCounters.MF || 0) + 1)
    const cycle = ['DM', 'CM', 'AM', 'CM']
    return { position: cycle[(idx - 1) % cycle.length], secondaryPositions: [] }
  }

  if (rawPos === 'FW') {
    const idx = (slotCounters.FW = (slotCounters.FW || 0) + 1)
    const cycle = ['ST', 'RW', 'LW', 'CF']
    return { position: cycle[(idx - 1) % cycle.length], secondaryPositions: [] }
  }

  return { position: 'CM', secondaryPositions: [] }
}

/**
 * Separa displayName em first_name e last_name mantendo nome artístico limpo.
 */
export function splitPlayerName(displayName) {
  const clean = displayName.replace(/\s+/g, ' ').trim()
  const parts = clean.split(' ')
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' }
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  }
}
