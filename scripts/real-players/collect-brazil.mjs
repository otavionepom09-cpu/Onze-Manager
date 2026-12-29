import fs from 'node:fs'
import path from 'node:path'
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

const BRAZIL_WIKI_MAP = {
  // Série A
  Flamengo: 'CR Flamengo',
  Palmeiras: 'Sociedade Esportiva Palmeiras',
  Botafogo: 'Botafogo de Futebol e Regatas',
  Corinthians: 'SC Corinthians Paulista',
  'Atlético Mineiro': 'Clube Atlético Mineiro',
  'São Paulo': 'São Paulo FC',
  Internacional: 'Sport Club Internacional',
  Fluminense: 'Fluminense FC',
  Grêmio: 'Grêmio Foot-Ball Porto Alegrense',
  Cruzeiro: 'Cruzeiro Esporte Clube',
  'Athletico Paranaense': 'Club Athletico Paranaense',
  Fortaleza: 'Fortaleza Esporte Clube',
  Bahia: 'Esporte Clube Bahia',
  Santos: 'Santos FC',
  'Red Bull Bragantino': 'Red Bull Bragantino',
  Vasco: 'CR Vasco da Gama',
  Ceará: 'Ceará Sporting Club',
  'Sport Recife': 'Sport Club do Recife',
  Coritiba: 'Coritiba Foot Ball Club',
  Vitória: 'Esporte Clube Vitória',

  // Série B
  'América Mineiro': 'América Futebol Clube (MG)',
  Goiás: 'Goiás Esporte Clube',
  Cuiabá: 'Cuiabá Esporte Clube',
  Juventude: 'Esporte Clube Juventude',
  Criciúma: 'Criciúma Esporte Clube',
  Mirassol: 'Mirassol Futebol Clube',
  'Atlético Goianiense': 'Atlético Clube Goianiense',
  Avaí: 'Avaí Futebol Clube',
  Novorizontino: 'Grêmio Novorizontino',
  CRB: 'Clube de Regatas Brasil',
  Chapecoense: 'Associação Chapecoense de Futebol',
  'Vila Nova': 'Vila Nova Futebol Clube',
  Guarani: 'Guarani Futebol Clube',
  'Ponte Preta': 'Associação Atlética Ponte Preta',
  'Operário-PR': 'Operário Ferroviário Esporte Clube',
  Paysandu: 'Paysandu Sport Club',
  Amazonas: 'Amazonas Futebol Clube',
  'Botafogo-SP': 'Botafogo Futebol Clube (SP)',
  Ituano: 'Ituano Futebol Clube',
  Brusque: 'Brusque Futebol Clube',

  // Série C
  Remo: 'Clube do Remo',
  Figueirense: 'Figueirense Futebol Clube',
  Náutico: 'Clube Náutico Capibaribe',
  'Volta Redonda': 'Volta Redonda Futebol Clube',
  Ferroviária: 'Associação Ferroviária de Esportes',
  'São Bernardo': 'São Bernardo Futebol Clube',
  'Botafogo-PB': 'Botafogo Futebol Clube (PB)',
  CSA: 'Centro Sportivo Alagoano',
  Londrina: 'Londrina Esporte Clube',
  'Athletic Club-MG': 'Athletic Club (Minas Gerais)',
  'Ypiranga-RS': 'Ypiranga Futebol Clube (RS)',
  Caxias: 'Sociedade Esportiva e Recreativa Caxias do Sul',
  ABC: 'ABC Futebol Clube',
  Tombense: 'Tombense Futebol Clube',
  'Sampaio Corrêa': 'Sampaio Corrêa Futebol Clube',
  Confiança: 'Associação Desportiva Confiança',
  Ferroviário: 'Ferroviário Atlético Clube (CE)',
  'São José-RS': 'Esporte Clube São José',
  Aparecidense: 'Associação Atlética Aparecidense',
  Floresta: 'Floresta Esporte Clube',

  // Série D
  'Santa Cruz': 'Santa Cruz Futebol Clube',
  Portuguesa: 'Associação Portuguesa de Desportos',
  Retrô: 'Retrô Futebol Clube Brasil',
  'América de Natal': 'América Futebol Clube (RN)',
  Maringá: 'Maringá Futebol Clube',
  'Água Santa': 'Esporte Clube Água Santa',
  'Nova Iguaçu': 'Nova Iguaçu Futebol Clube',
  'Inter de Limeira': 'Associação Atlética Internacional (Limeira)',
  Anápolis: 'Anápolis Futebol Clube',
  'Santo André': 'Esporte Clube Santo André',
  'Portuguesa-RJ': 'Associação Atlética Portuguesa (RJ)',
  'Brasil de Pelotas': 'Grêmio Esportivo Brasil',
  Brasiliense: 'Brasiliense Futebol Clube',
  Manaus: 'Manaus Futebol Clube',
  Treze: 'Treze Futebol Clube',
  ASA: 'Agremiação Sportiva Arapiraquense',
  'Pouso Alegre': 'Pouso Alegre Futebol Clube',
  Itabaiana: 'Associação Olímpica de Itabaiana',
  Joinville: 'Joinville Esporte Clube',
  Sousa: 'Sousa Esporte Clube',
  Altos: 'Associação Atlética de Altos',
  Ceilândia: 'Ceilândia Esporte Clube',
  'River-PI': 'Ríver Atlético Clube',
  Maranhão: 'Maranhão Atlético Clube',
  Jacuipense: 'Esporte Clube Jacuipense',
  Juazeirense: 'Sociedade Desportiva Juazeirense',
  'Hercílio Luz': 'Hercílio Luz Futebol Clube',
  'Águia de Marabá': 'Águia de Marabá Futebol Clube',
  'Moto Club': 'Moto Club de São Luís',
  'Democrata-GV': 'Esporte Clube Democrata',
  CSE: 'Clube Sociedade Esportiva',
  'Rio Branco-ES': 'Rio Branco Atlético Clube',
}

function sqlStr(v) {
  if (v === null || v === undefined) return 'NULL'
  return `'${String(v).replace(/'/g, "''")}'`
}

function sqlArr(arr) {
  if (!arr || arr.length === 0) return `ARRAY[]::TEXT[]`
  return `ARRAY[${arr.map(sqlStr).join(',')}]::TEXT[]`
}

async function main() {
  const dataDir = path.resolve('scripts/real-players/data')
  const outDir = path.resolve('scripts/real-players/output')
  fs.mkdirSync(outDir, { recursive: true })

  const clubs = JSON.parse(fs.readFileSync(path.join(dataDir, 'clubs_bra.json'), 'utf8'))
  const countries = JSON.parse(fs.readFileSync(path.join(dataDir, 'countries.json'), 'utf8'))
  const countryByCode = new Map(countries.map((c) => [c.code, c.id]))
  const braCountryId = countryByCode.get('BRA')

  console.log(`Iniciando coleta verificável de ${clubs.length} clubes brasileiros...`)

  const clubResults = []
  const enTitlesToResolve = []
  const ptTitlesToResolve = []

  // Passo 1: Buscar elencos na Wikipedia (4 em paralelo para ser rápido e respeitoso)
  for (let i = 0; i < clubs.length; i += 4) {
    const chunk = clubs.slice(i, i + 4)
    const settled = await Promise.all(
      chunk.map(async (club) => {
        const res = await fetchClubSquadFromWiki(club, BRAZIL_WIKI_MAP)
        return { club, res }
      })
    )
    for (const { club, res } of settled) {
      clubResults.push({ club, res })
      if (res?.players?.length) {
        for (const p of res.players) {
          if (p.wikiTitle) {
            if (p.wikiLang === 'pt') ptTitlesToResolve.push(p.wikiTitle)
            else enTitlesToResolve.push(p.wikiTitle)
          }
        }
      }
    }
    const done = Math.min(clubs.length, i + 4)
    const foundSoFar = clubResults.filter((r) => r.res?.players?.length > 0).length
    console.log(`  [${done}/${clubs.length}] clubes consultados (${foundSoFar} com elenco encontrado)...`)
    await sleep(180)
  }

  console.log(`Resolvendo QIDs do Wikidata (${enTitlesToResolve.length} EN, ${ptTitlesToResolve.length} PT)...`)
  const enQidMap = await resolveWikidataIdsBatch(enTitlesToResolve, 'en')
  const ptQidMap = ptTitlesToResolve.length > 0 ? await resolveWikidataIdsBatch(ptTitlesToResolve, 'pt') : new Map()

  const allQids = [...new Set([...enQidMap.values(), ...ptQidMap.values()])]
  console.log(`Buscando entidades no Wikidata (${allQids.length} QIDs únicos)...`)
  const wikidataMap = await fetchWikidataEntitiesBatch(allQids)

  // Passo 2: Montar jogadores finais com deduplicação global por external_id
  const seenExternalIds = new Set()
  const finalPlayers = []
  const coverage = []

  for (const { club, res } of clubResults) {
    const tier = club.competitions?.tier || 4
    const compName = club.competitions?.name || 'Desconhecida'

    if (!res || !res.players || res.players.length === 0) {
      coverage.push({
        clubId: club.id,
        clubName: club.name,
        competition: compName,
        tier,
        status: 'PENDING',
        playerCount: 0,
        verifiedQids: 0,
        incompleteDates: 0,
        sourceUrl: null,
        wikiUpdated: null,
      })
      continue
    }

    const slotCounters = {}
    const clubPlayers = []
    let verifiedQids = 0
    let incompleteDates = 0

    for (const raw of res.players) {
      const qid =
        raw.wikiTitle
          ? raw.wikiLang === 'pt'
            ? ptQidMap.get(raw.wikiTitle)
            : enQidMap.get(raw.wikiTitle)
          : null

      const wd = qid ? wikidataMap.get(qid) : null
      if (qid) verifiedQids++

      const externalId = qid
        ? `wikidata:${qid}`
        : `wiki:${raw.wikiLang}:${club.id.slice(0, 8)}:${raw.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`

      if (seenExternalIds.has(externalId)) continue
      seenExternalIds.add(externalId)

      const { age, ageVerified } = calculateAgeAtReference(wd?.birthDate || null, raw.titleBirthYear)
      if (!ageVerified) incompleteDates++

      const { position, secondaryPositions } = resolvePlayerPositions(
        raw.rawPos,
        wd?.positions || [],
        slotCounters
      )

      const { firstName, lastName } = splitPlayerName(raw.displayName)
      const fullName = wd?.fullName || raw.displayName

      const generated = generateRealisticAttributes({
        externalId,
        position,
        clubReputation: club.reputation || 60,
        divisionTier: tier,
        age,
        isCaptain: raw.isCaptain,
        hasWikidata: Boolean(qid),
      })

      const playerCountryId = countryByCode.get(raw.natCode) || braCountryId

      clubPlayers.push({
        club_id: club.id,
        club_name: club.name,
        country_id: playerCountryId,
        nat_code: raw.natCode,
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
        is_on_loan: raw.isOnLoan,
        attributes: generated.attributes,
      })
    }

    finalPlayers.push(...clubPlayers)

    const status = clubPlayers.length >= 14 ? 'COMPLETE' : clubPlayers.length > 0 ? 'PARTIAL' : 'PENDING'
    coverage.push({
      clubId: club.id,
      clubName: club.name,
      competition: compName,
      tier,
      status,
      playerCount: clubPlayers.length,
      verifiedQids,
      incompleteDates,
      sourceUrl: res.sourceUrl,
      wikiUpdated: res.wikiUpdated,
    })
  }

  // Salva JSON estruturado
  fs.writeFileSync(
    path.join(outDir, 'brazil_players.json'),
    JSON.stringify({ referenceDate: REFERENCE_DATE, totalPlayers: finalPlayers.length, coverage, players: finalPlayers }, null, 2)
  )

  // Gera Relatório de Cobertura honesto
  const completeClubs = coverage.filter((c) => c.status === 'COMPLETE')
  const partialClubs = coverage.filter((c) => c.status === 'PARTIAL')
  const pendingClubs = coverage.filter((c) => c.status === 'PENDING')
  const totalVerifiedQids = coverage.reduce((s, c) => s + c.verifiedQids, 0)
  const totalIncompleteDates = coverage.reduce((s, c) => s + c.incompleteDates, 0)

  const reportLines = [
    `# Relatório de Cobertura — Fase 3: Jogadores Reais do Brasil`,
    ``,
    `- **Data de referência:** ${REFERENCE_DATE}`,
    `- **Fontes públicas utilizadas:** Wikipedia (CC BY-SA 4.0) + Wikidata (CC0)`,
    `- **Clubes brasileiros processados:** ${coverage.length}`,
    `- **Clubes com elenco completo (>= 14 jogadores reais):** ${completeClubs.length} / ${coverage.length}`,
    `- **Clubes com elenco parcial (1–13 jogadores reais):** ${partialClubs.length}`,
    `- **Clubes pendentes (0 jogadores coletados automaticamente):** ${pendingClubs.length}`,
    `- **Total de jogadores reais cadastrados:** ${finalPlayers.length}`,
    `- **Jogadores com QID Wikidata verificado:** ${totalVerifiedQids}`,
    `- **Jogadores com data de nascimento incompleta (birth_date NULL):** ${totalIncompleteDates}`,
    ``,
    `## Resumo por Divisão`,
    ``,
    `| Divisão | Total Clubes | Completos | Parciais | Pendentes | Jogadores Reais |`,
    `|---|---:|---:|---:|---:|---:|`,
  ]

  for (const tier of [1, 2, 3, 4]) {
    const tClubs = coverage.filter((c) => c.tier === tier)
    const name = tClubs[0]?.competition || `Tier ${tier}`
    const comp = tClubs.filter((c) => c.status === 'COMPLETE').length
    const part = tClubs.filter((c) => c.status === 'PARTIAL').length
    const pend = tClubs.filter((c) => c.status === 'PENDING').length
    const pCount = tClubs.reduce((s, c) => s + c.playerCount, 0)
    reportLines.push(`| ${name} | ${tClubs.length} | ${comp} | ${part} | ${pend} | ${pCount} |`)
  }

  if (pendingClubs.length > 0 || partialClubs.length > 0) {
    reportLines.push(``, `## Clubes Pendentes ou Parciais (sem desativar genéricos até verificação completa)`, ``)
    for (const c of [...partialClubs, ...pendingClubs]) {
      reportLines.push(`- **${c.clubName}** (${c.competition}): ${c.status} (${c.playerCount} jogadores)`)
    }
  }

  reportLines.push(``, `## Detalhamento por Clube`, ``, `| Clube | Divisão | Status | Jogadores | QIDs | Sem Data Nasc. | Atualização Wiki |`, `|---|---|---|---:|---:|---:|---|`)
  for (const c of coverage) {
    reportLines.push(`| ${c.clubName} | Série ${['A', 'B', 'C', 'D'][c.tier - 1] || c.tier} | ${c.status} | ${c.playerCount} | ${c.verifiedQids} | ${c.incompleteDates} | ${c.wikiUpdated || '-'} |`)
  }

  fs.writeFileSync(path.join(outDir, 'brazil_coverage_report.md'), reportLines.join('\n'))

  // Gera Migration SQL compacta em lote (execução <2s no Supabase SQL Editor)
  const completeClubIds = completeClubs.map((c) => c.clubId)
  const sqlLines = [
    `-- ============================================================================`,
    `-- ONZE MANAGER — FASE 3: JOGADORES REAIS DO BRASIL (${finalPlayers.length} atletas)`,
    `-- Clubes com elenco real completo: ${completeClubs.length}/${coverage.length}`,
    `-- Data de referência: ${REFERENCE_DATE} | Fontes: Wikipedia (CC BY-SA) + Wikidata (CC0)`,
    `-- Seguro e idempotente: NÃO usa DELETE (preserva 100% dos saves antigos).`,
    `-- ============================================================================`,
    ``,
    `BEGIN;`,
    ``,
  ]

  if (completeClubIds.length > 0) {
    sqlLines.push(
      `-- 1. Desativa apenas jogadores genéricos dos clubes brasileiros que já possuem elenco real completo`,
      `UPDATE public.players`,
      `SET is_active = FALSE`,
      `WHERE is_fictional = TRUE`,
      `  AND is_youth_generated = FALSE`,
      `  AND club_id IN (${completeClubIds.map(sqlStr).join(', ')});`,
      ``
    )
  }

  sqlLines.push(`-- 2. Bulk Upsert dos jogadores reais (em lotes de 200)`)
  for (let i = 0; i < finalPlayers.length; i += 200) {
    const batch = finalPlayers.slice(i, i + 200)
    sqlLines.push(
      `INSERT INTO public.players (club_id, country_id, first_name, last_name, full_name, external_id, source_name, source_url, verified_at, reference_date, birth_date, age, position, secondary_positions, overall, potential, value, wage, contract_until, height_cm, weight_kg, preferred_foot, is_fictional, is_active, is_youth_generated) VALUES`
    )
    const vals = batch.map(
      (p) =>
        `(${sqlStr(p.club_id)},${sqlStr(p.country_id)},${sqlStr(p.first_name)},${sqlStr(p.last_name)},${sqlStr(p.full_name)},${sqlStr(p.external_id)},${sqlStr(p.source_name)},${sqlStr(p.source_url)},${sqlStr(p.verified_at)},${sqlStr(p.reference_date)},${sqlStr(p.birth_date)},${p.age},${sqlStr(p.position)},${sqlArr(p.secondary_positions)},${p.overall},${p.potential},${p.value},${p.wage},'2028-12-31',${p.height_cm ?? 'NULL'},${p.weight_kg ?? 'NULL'},${sqlStr(p.preferred_foot)},FALSE,TRUE,FALSE)`
    )
    sqlLines.push(vals.join(',\n'))
    sqlLines.push(
      `ON CONFLICT (external_id) WHERE external_id IS NOT NULL DO UPDATE SET`,
      `  club_id=EXCLUDED.club_id,full_name=EXCLUDED.full_name,birth_date=EXCLUDED.birth_date,age=EXCLUDED.age,position=EXCLUDED.position,secondary_positions=EXCLUDED.secondary_positions,overall=EXCLUDED.overall,potential=EXCLUDED.potential,value=EXCLUDED.value,wage=EXCLUDED.wage,height_cm=EXCLUDED.height_cm,weight_kg=EXCLUDED.weight_kg,preferred_foot=EXCLUDED.preferred_foot,source_name=EXCLUDED.source_name,source_url=EXCLUDED.source_url,verified_at=EXCLUDED.verified_at,reference_date=EXCLUDED.reference_date,is_fictional=FALSE,is_active=TRUE;`,
      ``
    )
  }

  sqlLines.push(`-- 3. Bulk Upsert dos 42 atributos (1-20) via external_id (em lotes de 200)`)
  for (let i = 0; i < finalPlayers.length; i += 200) {
    const batch = finalPlayers.slice(i, i + 200)
    sqlLines.push(
      `INSERT INTO public.player_attributes (player_id,finishing,passing,short_passing,long_passing,crossing,dribbling,marking,tackling,heading,first_touch,ball_control,technique,free_kicks,penalties,corners,pace,acceleration,strength,stamina,agility,jumping,balance,natural_fitness,decisions,concentration,positioning,anticipation,teamwork,determination,leadership,composure,vision,creativity,aggression,consistency,goalkeeping,gk_reflexes,gk_positioning,gk_rushing_out,gk_one_on_ones,gk_penalties,gk_aerial_reach,gk_distribution,gk_handling)`,
      `SELECT p.id,v.a1,v.a2,v.a3,v.a4,v.a5,v.a6,v.a7,v.a8,v.a9,v.a10,v.a11,v.a12,v.a13,v.a14,v.a15,v.a16,v.a17,v.a18,v.a19,v.a20,v.a21,v.a22,v.a23,v.a24,v.a25,v.a26,v.a27,v.a28,v.a29,v.a30,v.a31,v.a32,v.a33,v.a34,v.a35,v.a36,v.a37,v.a38,v.a39,v.a40,v.a41,v.a42,v.a43,v.a44`,
      `FROM (VALUES`
    )
    const vals = batch.map((p) => {
      const a = p.attributes
      return `(${sqlStr(p.external_id)},${a.finishing},${a.passing},${a.short_passing},${a.long_passing},${a.crossing},${a.dribbling},${a.marking},${a.tackling},${a.heading},${a.first_touch},${a.ball_control},${a.technique},${a.free_kicks},${a.penalties},${a.corners},${a.pace},${a.acceleration},${a.strength},${a.stamina},${a.agility},${a.jumping},${a.balance},${a.natural_fitness},${a.decisions},${a.concentration},${a.positioning},${a.anticipation},${a.teamwork},${a.determination},${a.leadership},${a.composure},${a.vision},${a.creativity},${a.aggression},${a.consistency},${a.goalkeeping},${a.gk_reflexes},${a.gk_positioning},${a.gk_rushing_out},${a.gk_one_on_ones},${a.gk_penalties},${a.gk_aerial_reach},${a.gk_distribution},${a.gk_handling})`
    })
    sqlLines.push(vals.join(',\n'))
    sqlLines.push(
      `) AS v(ext,a1,a2,a3,a4,a5,a6,a7,a8,a9,a10,a11,a12,a13,a14,a15,a16,a17,a18,a19,a20,a21,a22,a23,a24,a25,a26,a27,a28,a29,a30,a31,a32,a33,a34,a35,a36,a37,a38,a39,a40,a41,a42,a43,a44)`,
      `JOIN public.players p ON p.external_id = v.ext`,
      `ON CONFLICT (player_id) DO UPDATE SET`,
      `  finishing=EXCLUDED.finishing,passing=EXCLUDED.passing,short_passing=EXCLUDED.short_passing,long_passing=EXCLUDED.long_passing,crossing=EXCLUDED.crossing,dribbling=EXCLUDED.dribbling,marking=EXCLUDED.marking,tackling=EXCLUDED.tackling,heading=EXCLUDED.heading,first_touch=EXCLUDED.first_touch,ball_control=EXCLUDED.ball_control,technique=EXCLUDED.technique,free_kicks=EXCLUDED.free_kicks,penalties=EXCLUDED.penalties,corners=EXCLUDED.corners,pace=EXCLUDED.pace,acceleration=EXCLUDED.acceleration,strength=EXCLUDED.strength,stamina=EXCLUDED.stamina,agility=EXCLUDED.agility,jumping=EXCLUDED.jumping,balance=EXCLUDED.balance,natural_fitness=EXCLUDED.natural_fitness,decisions=EXCLUDED.decisions,concentration=EXCLUDED.concentration,positioning=EXCLUDED.positioning,anticipation=EXCLUDED.anticipation,teamwork=EXCLUDED.teamwork,determination=EXCLUDED.determination,leadership=EXCLUDED.leadership,composure=EXCLUDED.composure,vision=EXCLUDED.vision,creativity=EXCLUDED.creativity,aggression=EXCLUDED.aggression,consistency=EXCLUDED.consistency,goalkeeping=EXCLUDED.goalkeeping,gk_reflexes=EXCLUDED.gk_reflexes,gk_positioning=EXCLUDED.gk_positioning,gk_rushing_out=EXCLUDED.gk_rushing_out,gk_one_on_ones=EXCLUDED.gk_one_on_ones,gk_penalties=EXCLUDED.gk_penalties,gk_aerial_reach=EXCLUDED.gk_aerial_reach,gk_distribution=EXCLUDED.gk_distribution,gk_handling=EXCLUDED.gk_handling;`,
      ``
    )
  }

  sqlLines.push(`COMMIT;`)

  const sqlPath = path.resolve('supabase/migrations/20261228000011_real_players_brazil.sql')
  fs.writeFileSync(sqlPath, sqlLines.join('\n'))

  console.log('\n=== RESUMO FASE 3 (BRASIL) ===')
  console.log(`Clubes completos (>=14): ${completeClubs.length}/${coverage.length}`)
  console.log(`Clubes parciais: ${partialClubs.length}`)
  console.log(`Clubes pendentes: ${pendingClubs.length}`)
  console.log(`Total jogadores reais: ${finalPlayers.length} (QIDs Wikidata: ${totalVerifiedQids})`)
  console.log(`Relatório salvo em: ${path.join(outDir, 'brazil_coverage_report.md')}`)
  console.log(`SQL salvo em: ${sqlPath}`)
}

main().catch((err) => {
  console.error('Erro no ETL Brasil:', err)
  process.exit(1)
})
