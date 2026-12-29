import fs from 'node:fs'
import path from 'node:path'

const sqlStr = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`)
const sqlArr = (arr) => (!arr || arr.length === 0 ? 'ARRAY[]::TEXT[]' : `ARRAY[${arr.map(sqlStr).join(',')}]::TEXT[]`)

function buildPartSql(label, partNum, totalParts, players, deactivateClubIds) {
  const lines = [
    `-- ONZE MANAGER — JOGADORES REAIS: ${label} (PARTE ${partNum}/${totalParts}, ${players.length} atletas)`,
    `BEGIN;`,
  ]
  if (partNum === 1) {
    lines.push(`ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_age_check;`)
    lines.push(`ALTER TABLE public.players ADD CONSTRAINT players_age_check CHECK (age BETWEEN 15 AND 55);`)
    if (deactivateClubIds.length > 0) {
      lines.push(
        `UPDATE public.players SET is_active = FALSE WHERE is_fictional = TRUE AND is_youth_generated = FALSE AND club_id IN (${deactivateClubIds.map(sqlStr).join(', ')});`
      )
    }
  }
  for (let i = 0; i < players.length; i += 200) {
    const batch = players.slice(i, i + 200)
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
  for (let i = 0; i < players.length; i += 200) {
    const batch = players.slice(i, i + 200)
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
  return lines.join('\n')
}

for (const cfg of [
  { slug: 'spain', label: 'ESPANHA', prefix: '20261228000013_real_players_spain', parts: 2 },
  { slug: 'england', label: 'INGLATERRA', prefix: '20261228000014_real_players_england', parts: 3 },
]) {
  const data = JSON.parse(fs.readFileSync(path.resolve('scripts/real-players/output', `${cfg.slug}_players.json`), 'utf8'))
  const completeIds = data.coverage.filter((c) => c.status === 'COMPLETE').map((c) => c.clubId)
  const chunkSize = Math.ceil(data.players.length / cfg.parts)
  for (let p = 0; p < cfg.parts; p++) {
    const slice = data.players.slice(p * chunkSize, (p + 1) * chunkSize)
    const outPath = path.resolve('supabase/migrations', `${cfg.prefix}_part${p + 1}.sql`)
    fs.writeFileSync(outPath, buildPartSql(cfg.label, p + 1, cfg.parts, slice, completeIds))
    console.log(path.basename(outPath), Math.round(fs.statSync(outPath).size / 1024) + ' KB', `(${slice.length} players)`)
  }
}
