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

const COUNTRY_CONFIG = {
  ESP: {
    label: 'Espanha',
    slug: 'spain',
    clubsFile: 'clubs_esp.json',
    sqlFile: '20261228000013_real_players_spain.sql',
    defaultCountryCode: 'ESP',
    wikiMap: {
      'Real Madrid': 'Real Madrid CF',
      Barcelona: 'FC Barcelona',
      'Atlético de Madrid': 'Atlético Madrid',
      'Athletic Club': 'Athletic Bilbao',
      'Real Sociedad': 'Real Sociedad',
      Villarreal: 'Villarreal CF',
      'Real Betis': 'Real Betis',
      Sevilla: 'Sevilla FC',
      Girona: 'Girona FC',
      Valencia: 'Valencia CF',
      'Celta de Vigo': 'RC Celta de Vigo',
      Osasuna: 'CA Osasuna',
      Mallorca: 'RCD Mallorca',
      Getafe: 'Getafe CF',
      'Rayo Vallecano': 'Rayo Vallecano',
      Espanyol: 'RCD Espanyol',
      Alavés: 'Deportivo Alavés',
      'Las Palmas': 'UD Las Palmas',
      Leganés: 'CD Leganés',
      'Real Valladolid': 'Real Valladolid',
      Granada: 'Granada CF',
      Almería: 'UD Almería',
      Cádiz: 'Cádiz CF',
      Elche: 'Elche CF',
      Levante: 'Levante UD',
      Eibar: 'SD Eibar',
      'Real Oviedo': 'Real Oviedo',
      'Sporting Gijón': 'Sporting de Gijón',
      'Racing Santander': 'Racing de Santander',
      'Real Zaragoza': 'Real Zaragoza',
      'Deportivo La Coruña': 'Deportivo de La Coruña',
      Málaga: 'Málaga CF',
      Huesca: 'SD Huesca',
      Tenerife: 'CD Tenerife',
      Albacete: 'Albacete Balompié',
      Burgos: 'Burgos CF',
      Cartagena: 'FC Cartagena',
      Mirandés: 'CD Mirandés',
      Córdoba: 'Córdoba CF',
      Castellón: 'CD Castellón',
      'Racing Ferrol': 'Racing de Ferrol',
      Eldense: 'CD Eldense',
      Ponferradina: 'SD Ponferradina',
      'Real Murcia': 'Real Murcia',
      Andorra: 'FC Andorra',
      Ibiza: 'UD Ibiza',
      Hércules: 'Hércules CF',
      'Nàstic de Tarragona': 'Gimnàstic de Tarragona',
      Alcorcón: 'AD Alcorcón',
      Lugo: 'CD Lugo',
      Amorebieta: 'SD Amorebieta',
      'Recreativo Huelva': 'Recreativo de Huelva',
      'Cultural Leonesa': 'Cultural y Deportiva Leonesa',
      Fuenlabrada: 'CF Fuenlabrada',
      Ceuta: 'AD Ceuta FC',
      Marbella: 'Marbella FC',
      Algeciras: 'Algeciras CF',
      'Real Unión': 'Real Unión',
      Antequera: 'Antequera CF',
      Unionistas: 'Unionistas de Salamanca CF',
      Barakaldo: 'Barakaldo CF',
      'Sestao River': 'Sestao River Club',
      Numancia: 'CD Numancia',
      Sabadell: 'CE Sabadell FC',
      Logroñés: 'UD Logroñés',
      Pontevedra: 'Pontevedra CF',
      'UCAM Murcia': 'UCAM Murcia CF',
      'Salamanca UDS': 'Salamanca CF UDS',
      Europa: 'CE Europa',
      'Sant Andreu': 'UE Sant Andreu',
      Lleida: 'Lleida Esportiu',
      'Xerez CD': 'Xerez CD',
      Linares: 'Linares Deportivo',
      'Rayo Majadahonda': 'CF Rayo Majadahonda',
      'San Fernando': 'San Fernando CD',
      'Real Avilés': 'Real Avilés Industrial',
      Talavera: 'CF Talavera de la Reina',
      'Arenas Getxo': 'Arenas Club de Getxo',
      Compostela: 'SD Compostela',
      'Badalona Futur': 'CF Badalona Futur',
      Tudelano: 'CD Tudelano',
      Utebo: 'Utebo FC',
      Badajoz: 'CD Badajoz',
      'Real Jaén': 'Real Jaén',
      Toledo: 'CD Toledo',
      'Mérida UD': 'Mérida AD',
      'Recreativo Granada B': 'Club Recreativo Granada',
      'Ourense CF': 'Ourense CF',
      Portugalete: 'Club Portugalete',
      Alcalá: 'RSD Alcalá',
      Extremadura: 'CD Extremadura 1924',
      'Atlético Saguntino': 'Atlético Saguntino',
      Poblense: 'UD Poblense',
      Formentera: 'SD Formentera',
      Tamaraceite: 'UD Tamaraceite',
      Beasain: 'SD Beasain',
      Arosa: 'Arosa SC',
      Manchego: 'CD Manchego Ciudad Real',
      Palencia: 'Palencia CF',
      'Caudal Deportivo': 'Caudal Deportivo',
    },
  },
  ENG: {
    label: 'Inglaterra',
    slug: 'england',
    clubsFile: 'clubs_eng.json',
    sqlFile: '20261228000014_real_players_england.sql',
    defaultCountryCode: 'ENG',
    wikiMap: {
      'Manchester City': 'Manchester City F.C.',
      Arsenal: 'Arsenal F.C.',
      Liverpool: 'Liverpool F.C.',
      'Manchester United': 'Manchester United F.C.',
      Chelsea: 'Chelsea F.C.',
      'Tottenham Hotspur': 'Tottenham Hotspur F.C.',
      'Newcastle United': 'Newcastle United F.C.',
      'Aston Villa': 'Aston Villa F.C.',
      Brighton: 'Brighton & Hove Albion F.C.',
      'West Ham United': 'West Ham United F.C.',
      Brentford: 'Brentford F.C.',
      Fulham: 'Fulham F.C.',
      'Crystal Palace': 'Crystal Palace F.C.',
      Everton: 'Everton F.C.',
      'Nottingham Forest': 'Nottingham Forest F.C.',
      Wolverhampton: 'Wolverhampton Wanderers F.C.',
      Bournemouth: 'AFC Bournemouth',
      'Leicester City': 'Leicester City F.C.',
      Southampton: 'Southampton F.C.',
      'Ipswich Town': 'Ipswich Town F.C.',
      'Leeds United': 'Leeds United F.C.',
      'Sheffield United': 'Sheffield United F.C.',
      Burnley: 'Burnley F.C.',
      Sunderland: 'Sunderland A.F.C.',
      'Luton Town': 'Luton Town F.C.',
      'Norwich City': 'Norwich City F.C.',
      Middlesbrough: 'Middlesbrough F.C.',
      'West Bromwich Albion': 'West Bromwich Albion F.C.',
      'Coventry City': 'Coventry City F.C.',
      Watford: 'Watford F.C.',
      'Blackburn Rovers': 'Blackburn Rovers F.C.',
      'Hull City': 'Hull City A.F.C.',
      'Stoke City': 'Stoke City F.C.',
      'Bristol City': 'Bristol City F.C.',
      'Swansea City': 'Swansea City A.F.C.',
      'Sheffield Wednesday': 'Sheffield Wednesday F.C.',
      'Cardiff City': 'Cardiff City F.C.',
      Millwall: 'Millwall F.C.',
      'Preston North End': 'Preston North End F.C.',
      'Queens Park Rangers': 'Queens Park Rangers F.C.',
      'Derby County': 'Derby County F.C.',
      Portsmouth: 'Portsmouth F.C.',
      'Plymouth Argyle': 'Plymouth Argyle F.C.',
      'Oxford United': 'Oxford United F.C.',
      'Birmingham City': 'Birmingham City F.C.',
      Wrexham: 'Wrexham A.F.C.',
      'Huddersfield Town': 'Huddersfield Town A.F.C.',
      'Bolton Wanderers': 'Bolton Wanderers F.C.',
      'Charlton Athletic': 'Charlton Athletic F.C.',
      'Rotherham United': 'Rotherham United F.C.',
      'Peterborough United': 'Peterborough United F.C.',
      'Wigan Athletic': 'Wigan Athletic F.C.',
      Blackpool: 'Blackpool F.C.',
      Barnsley: 'Barnsley F.C.',
      Reading: 'Reading F.C.',
      'Wycombe Wanderers': 'Wycombe Wanderers F.C.',
      'Stockport County': 'Stockport County F.C.',
      'Bristol Rovers': 'Bristol Rovers F.C.',
      'Lincoln City': 'Lincoln City F.C.',
      'Exeter City': 'Exeter City F.C.',
      'Mansfield Town': 'Mansfield Town F.C.',
      'Leyton Orient': 'Leyton Orient F.C.',
      Stevenage: 'Stevenage F.C.',
      'Northampton Town': 'Northampton Town F.C.',
      'Shrewsbury Town': 'Shrewsbury Town F.C.',
      'Burton Albion': 'Burton Albion F.C.',
      'Cambridge United': 'Cambridge United F.C.',
      'Crawley Town': 'Crawley Town F.C.',
      'Bradford City': 'Bradford City A.F.C.',
      'Notts County': 'Notts County F.C.',
      'Port Vale': 'Port Vale F.C.',
      'MK Dons': 'Milton Keynes Dons F.C.',
      'Doncaster Rovers': 'Doncaster Rovers F.C.',
      Gillingham: 'Gillingham F.C.',
      'AFC Wimbledon': 'AFC Wimbledon',
      Chesterfield: 'Chesterfield F.C.',
      Walsall: 'Walsall F.C.',
      'Cheltenham Town': 'Cheltenham Town F.C.',
      'Swindon Town': 'Swindon Town F.C.',
      'Crewe Alexandra': 'Crewe Alexandra F.C.',
      'Carlisle United': 'Carlisle United F.C.',
      'Fleetwood Town': 'Fleetwood Town F.C.',
      'Salford City': 'Salford City F.C.',
      'Colchester United': 'Colchester United F.C.',
      'Grimsby Town': 'Grimsby Town F.C.',
      'Tranmere Rovers': 'Tranmere Rovers F.C.',
      Barrow: 'Barrow A.F.C.',
      'Newport County': 'Newport County A.F.C.',
      'Harrogate Town': 'Harrogate Town A.F.C.',
      'Accrington Stanley': 'Accrington Stanley F.C.',
      Morecambe: 'Morecambe F.C.',
      Bromley: 'Bromley F.C.',
      'Forest Green Rovers': 'Forest Green Rovers F.C.',
      'Oldham Athletic': 'Oldham Athletic A.F.C.',
      'York City': 'York City F.C.',
      'Sutton United': 'Sutton United F.C.',
      Barnet: 'Barnet F.C.',
      Rochdale: 'Rochdale A.F.C.',
      'Southend United': 'Southend United F.C.',
      Gateshead: 'Gateshead F.C.',
      'Halifax Town': 'FC Halifax Town',
      'Solihull Moors': 'Solihull Moors F.C.',
      'Aldershot Town': 'Aldershot Town F.C.',
      Altrincham: 'Altrincham F.C.',
      'Hartlepool United': 'Hartlepool United F.C.',
      Eastleigh: 'Eastleigh F.C.',
      Woking: 'Woking F.C.',
      'Dagenham & Redbridge': 'Dagenham & Redbridge F.C.',
      'Yeovil Town': 'Yeovil Town F.C.',
      'Maidenhead United': 'Maidenhead United F.C.',
      Fylde: 'AFC Fylde',
      Tamworth: 'Tamworth F.C.',
      'Braintree Town': 'Braintree Town F.C.',
      Wealdstone: 'Wealdstone F.C.',
      'Boston United': 'Boston United F.C.',
      'Ebbsfleet United': 'Ebbsfleet United F.C.',
    },
  },
}

function sqlStr(v) {
  if (v === null || v === undefined) return 'NULL'
  return `'${String(v).replace(/'/g, "''")}'`
}

function sqlArr(arr) {
  if (!arr || arr.length === 0) return `ARRAY[]::TEXT[]`
  return `ARRAY[${arr.map(sqlStr).join(',')}]::TEXT[]`
}

async function runCountry(code) {
  const cfg = COUNTRY_CONFIG[code]
  if (!cfg) throw new Error(`País não suportado: ${code}`)

  const dataDir = path.resolve('scripts/real-players/data')
  const outDir = path.resolve('scripts/real-players/output')
  fs.mkdirSync(outDir, { recursive: true })

  const clubs = JSON.parse(fs.readFileSync(path.join(dataDir, cfg.clubsFile), 'utf8'))
  const countries = JSON.parse(fs.readFileSync(path.join(dataDir, 'countries.json'), 'utf8'))
  const countryByCode = new Map(countries.map((c) => [c.code, c.id]))
  const defaultCountryId = countryByCode.get(cfg.defaultCountryCode)

  console.log(`\n=== Iniciando coleta verificável: ${cfg.label} (${clubs.length} clubes) ===`)

  const clubResults = []
  const enTitlesToResolve = []
  const ptTitlesToResolve = []

  for (let i = 0; i < clubs.length; i += 4) {
    const chunk = clubs.slice(i, i + 4)
    const settled = await Promise.all(
      chunk.map(async (club) => {
        const res = await fetchClubSquadFromWiki(club, cfg.wikiMap)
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
    console.log(`  [${cfg.label}] [${done}/${clubs.length}] clubes consultados (${foundSoFar} com elenco)...`)
    await sleep(180)
  }

  console.log(`[${cfg.label}] Resolvendo QIDs do Wikidata (${enTitlesToResolve.length} EN)...`)
  const enQidMap = await resolveWikidataIdsBatch(enTitlesToResolve, 'en')
  const ptQidMap = ptTitlesToResolve.length > 0 ? await resolveWikidataIdsBatch(ptTitlesToResolve, 'pt') : new Map()

  const allQids = [...new Set([...enQidMap.values(), ...ptQidMap.values()])]
  console.log(`[${cfg.label}] Buscando entidades no Wikidata (${allQids.length} QIDs únicos)...`)
  const wikidataMap = await fetchWikidataEntitiesBatch(allQids)

  const seenExternalIds = new Set()
  const finalPlayers = []
  const coverage = []

  for (const { club, res } of clubResults) {
    const tier = club.competitions?.tier || 5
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
      const qid = raw.wikiTitle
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

      const playerCountryId = countryByCode.get(raw.natCode) || defaultCountryId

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

  fs.writeFileSync(
    path.join(outDir, `${cfg.slug}_players.json`),
    JSON.stringify({ referenceDate: REFERENCE_DATE, totalPlayers: finalPlayers.length, coverage, players: finalPlayers }, null, 2)
  )

  const completeClubs = coverage.filter((c) => c.status === 'COMPLETE')
  const partialClubs = coverage.filter((c) => c.status === 'PARTIAL')
  const pendingClubs = coverage.filter((c) => c.status === 'PENDING')
  const totalVerifiedQids = coverage.reduce((s, c) => s + c.verifiedQids, 0)
  const totalIncompleteDates = coverage.reduce((s, c) => s + c.incompleteDates, 0)

  const reportLines = [
    `# Relatório de Cobertura — Jogadores Reais: ${cfg.label}`,
    ``,
    `- **Data de referência:** ${REFERENCE_DATE}`,
    `- **Fontes públicas utilizadas:** Wikipedia (CC BY-SA 4.0) + Wikidata (CC0)`,
    `- **Clubes processados:** ${coverage.length}`,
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

  for (const tier of [1, 2, 3, 4, 5]) {
    const tClubs = coverage.filter((c) => c.tier === tier)
    if (tClubs.length === 0) continue
    const name = tClubs[0]?.competition || `Tier ${tier}`
    const comp = tClubs.filter((c) => c.status === 'COMPLETE').length
    const part = tClubs.filter((c) => c.status === 'PARTIAL').length
    const pend = tClubs.filter((c) => c.status === 'PENDING').length
    const pCount = tClubs.reduce((s, c) => s + c.playerCount, 0)
    reportLines.push(`| ${name} | ${tClubs.length} | ${comp} | ${part} | ${pend} | ${pCount} |`)
  }

  if (pendingClubs.length > 0 || partialClubs.length > 0) {
    reportLines.push(``, `## Clubes Pendentes ou Parciais (genéricos preservados até verificação completa)`, ``)
    for (const c of [...partialClubs, ...pendingClubs]) {
      reportLines.push(`- **${c.clubName}** (${c.competition}): ${c.status} (${c.playerCount} jogadores)`)
    }
  }

  fs.writeFileSync(path.join(outDir, `${cfg.slug}_coverage_report.md`), reportLines.join('\n'))

  // Gera SQL compacto em lote
  const completeClubIds = completeClubs.map((c) => c.clubId)
  const sqlLines = [
    `-- ============================================================================`,
    `-- ONZE MANAGER — JOGADORES REAIS: ${cfg.label.toUpperCase()} (${finalPlayers.length} atletas)`,
    `-- Clubes com elenco real completo: ${completeClubs.length}/${coverage.length}`,
    `-- Data de referência: ${REFERENCE_DATE} | Fontes: Wikipedia (CC BY-SA) + Wikidata (CC0)`,
    `-- Seguro e idempotente: NÃO usa DELETE (preserva 100% dos saves antigos).`,
    `-- ============================================================================`,
    ``,
    `BEGIN;`,
    ``,
    `ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_age_check;`,
    `ALTER TABLE public.players ADD CONSTRAINT players_age_check CHECK (age BETWEEN 15 AND 55);`,
    ``,
  ]

  if (completeClubIds.length > 0) {
    sqlLines.push(
      `UPDATE public.players`,
      `SET is_active = FALSE`,
      `WHERE is_fictional = TRUE`,
      `  AND is_youth_generated = FALSE`,
      `  AND club_id IN (${completeClubIds.map(sqlStr).join(', ')});`,
      ``
    )
  }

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

  const sqlPath = path.resolve('supabase/migrations', cfg.sqlFile)
  fs.writeFileSync(sqlPath, sqlLines.join('\n'))

  console.log(`\n=== RESUMO ${cfg.label.toUpperCase()} ===`)
  console.log(`Clubes completos (>=14): ${completeClubs.length}/${coverage.length}`)
  console.log(`Clubes parciais: ${partialClubs.length} | Pendentes: ${pendingClubs.length}`)
  console.log(`Total jogadores reais: ${finalPlayers.length} (QIDs Wikidata: ${totalVerifiedQids})`)
  console.log(`SQL: ${sqlPath} (${Math.round(fs.statSync(sqlPath).size / 1024)} KB)`)
}

const targets = process.argv.slice(2).map((s) => s.toUpperCase())
if (targets.length === 0) {
  console.error('Uso: node collect-country.mjs ESP ENG')
  process.exit(1)
}

;(async () => {
  for (const code of targets) {
    await runCountry(code)
  }
})().catch((err) => {
  console.error('Erro no ETL:', err)
  process.exit(1)
})
