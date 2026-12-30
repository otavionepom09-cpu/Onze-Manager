/**
 * Motor Realista de Evolução por Desempenho em Campo + Comissão Técnica (1★–5★)
 * e Sistema de Lesões Reais em Treinos e Partidas (protegido pelo Depto. Médico 1★–5★).
 *
 * Regras de evolução:
 *  - Atacantes/Pontas (ST/CF/LW/RW): gols + assistências por jogo
 *  - Meias/Volantes (AM/CM/DM/LM/RM): participações em gols + jogos + vitórias da equipe
 *  - Defensores (CB/LB/RB/LWB/RWB): jogos sem sofrer gol (clean sheets) + assistências (laterais)
 *  - Goleiros (GK): clean sheets + defesas importantes / pênaltis
 *  - Comissão Técnica 1★ trava a evolução (0 no bimestre); 5★ libera evolução máxima (+2 bimestral / +4 a +6 anual, podendo superar potencial!)
 */

import { getMedicalRecoveryBonusPct } from '@/lib/constants/squadRules'

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

interface PlayerMatchMetrics {
  matches: number
  goals: number
  assists: number
  saves: number
  cleanSheets: number
  wins: number
}

export async function runPerformanceProgressionCycle(
  supabase: any,
  saveId: string,
  clubId: string,
  mode: 'BIMONTHLY' | 'SEASON_END',
  currentDateISO: string
): Promise<{ evolved: number; breakthrough: string | null; summary: string }> {
  const [{ data: clubState }, { data: squad }, { data: matches }] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('staff_assistant_level, staff_fitness_level, staff_gk_level, staff_youth_dev_level, training_level')
      .eq('save_id', saveId)
      .eq('club_id', clubId)
      .maybeSingle(),
    supabase
      .from('save_players')
      .select('player_id, current_overall, squad_status, morale, players!inner(first_name, last_name, position, age, overall, potential, source_name)')
      .eq('save_id', saveId)
      .eq('club_id', clubId),
    supabase
      .from('save_matches')
      .select('home_team_id, away_team_id, home_score, away_score, events')
      .eq('save_id', saveId)
      .eq('played', true)
      .or(`home_team_id.eq.${clubId},away_team_id.eq.${clubId}`)
      .order('match_date', { ascending: false })
      .limit(mode === 'BIMONTHLY' ? 16 : 60),
  ])

  if (!squad || squad.length === 0) {
    return { evolved: 0, breakthrough: null, summary: 'Nenhum atleta encontrado.' }
  }

  // Calcula estrelas médias da Comissão Técnica (1.0★ a 5.0★)
  const s1 = Number((clubState as any)?.staff_assistant_level || 1)
  const s2 = Number((clubState as any)?.staff_fitness_level || 1)
  const s3 = Number((clubState as any)?.staff_gk_level || 1)
  const s4 = Number((clubState as any)?.staff_youth_dev_level || 1)
  const staffAvg = (s1 + s2 + s3 + s4) / 4

  // Comissão muito fraca (1★) praticamente impede a evolução!
  if (staffAvg < 1.6 && mode === 'BIMONTHLY') {
    await supabase.from('save_news_events').insert({
      save_id: saveId,
      event_date: currentDateISO,
      category: 'BOARD',
      title: '⚠️ Relatório Bimestral: Comissão Técnica 1★ travando evolução',
      body: 'O departamento de futebol alertou que a comissão técnica atual (1★) é fraca demais para extrair evolução do elenco. Invista na Comissão Técnica em Treinamento para destravar o crescimento dos seus atletas!',
    })
    return {
      evolved: 0,
      breakthrough: null,
      summary: 'Comissão técnica 1★ travou a evolução bimestral. Evolua sua comissão em Treinamento!',
    }
  }

  // Agrega estatísticas reais dos jogos disputados
  const metrics = new Map<string, PlayerMatchMetrics>()
  const ensureMetric = (pid: string): PlayerMatchMetrics => {
    let m = metrics.get(pid)
    if (!m) {
      m = { matches: 0, goals: 0, assists: 0, saves: 0, cleanSheets: 0, wins: 0 }
      metrics.set(pid, m)
    }
    return m
  }

  const starterIds = new Set(
    (squad as any[]).filter((sp) => sp.squad_status === 'STARTING').map((sp) => sp.player_id as string)
  )
  const benchIds = new Set(
    (squad as any[]).filter((sp) => sp.squad_status === 'BENCH').map((sp) => sp.player_id as string)
  )

  for (const m of (matches || []) as any[]) {
    const isHome = m.home_team_id === clubId
    const conceded = isHome ? Number(m.away_score || 0) : Number(m.home_score || 0)
    const scored = isHome ? Number(m.home_score || 0) : Number(m.away_score || 0)
    const cleanSheet = conceded === 0
    const won = scored > conceded

    for (const pid of starterIds) {
      const pm = ensureMetric(pid)
      pm.matches += 1
      if (cleanSheet) pm.cleanSheets += 1
      if (won) pm.wins += 1
    }
    // Reservas entram em ~35% dos jogos
    for (const pid of benchIds) {
      const pm = ensureMetric(pid)
      pm.matches += 0.35
      if (cleanSheet) pm.cleanSheets += 0.35
      if (won) pm.wins += 0.35
    }

    const evs: any[] = Array.isArray(m.events) ? m.events : []
    for (const ev of evs) {
      if (ev.team_id !== clubId) continue
      if (ev.type === 'GOAL') {
        if (ev.player_id) ensureMetric(ev.player_id).goals += 1
        if (ev.assist_player_id) ensureMetric(ev.assist_player_id).assists += 1
      } else if (ev.type === 'SAVE' && ev.player_id) {
        ensureMetric(ev.player_id).saves += 1
      }
    }
  }

  // Fator da comissão técnica (1★ -> 0.15x, 2★ -> 0.45x, 3★ -> 0.75x, 4★ -> 1.05x, 5★ -> 1.35x)
  const staffFactor =
    staffAvg >= 4.6 ? 1.35 : staffAvg >= 3.6 ? 1.05 : staffAvg >= 2.6 ? 0.75 : staffAvg >= 1.6 ? 0.45 : 0.15

  const currentYear = Number(String(currentDateISO || '2026-01-01').slice(0, 4)) || 2026
  const yearsElapsed = Math.max(0, currentYear - 2026)

  let evolvedCount = 0
  let declinedCount = 0
  let bestDelta = 0
  let breakthroughName: string | null = null
  const highlights: string[] = []
  const declineHighlights: string[] = []
  const updates: PromiseLike<unknown>[] = []

  for (const sp of squad as any[]) {
    const p: any = unwrap(sp.players)
    if (!p) continue
    const pos = String(p.position || 'CM').toUpperCase()
    const age = Number(p.age || 24) + yearsElapsed
    const isGK = pos === 'GK'
    const curOvr = Number(sp.current_overall || p.overall || 70)
    const pot = Number(p.potential || Math.max(curOvr, 75))
    const pm = metrics.get(sp.player_id) || {
      matches: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      cleanSheets: 0,
      wins: 0,
    }

    const played = Math.round(pm.matches)
    const declineStartAge = isGK ? 34 : 31
    if (played < 2 && mode === 'BIMONTHLY' && age < declineStartAge) continue

    // Nota de desempenho por posição (0.0 a 1.5)
    let perfScore = 0
    if (['ST', 'CF', 'LW', 'RW'].includes(pos)) {
      // Atacantes vivem de gols + assistências!
      const gaPerGame = played > 0 ? (pm.goals + pm.assists * 0.85) / played : 0
      if (gaPerGame >= 0.75) perfScore = 1.45
      else if (gaPerGame >= 0.5) perfScore = 1.05
      else if (gaPerGame >= 0.3) perfScore = 0.55
      else perfScore = 0.0 // Ex: 15 jogos e 1 gol -> não evolui!
    } else if (isGK) {
      const csRate = played > 0 ? pm.cleanSheets / played : 0
      const savesBonus = Math.min(0.45, pm.saves * 0.04)
      perfScore = csRate * 1.4 + savesBonus
    } else if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) {
      const csRate = played > 0 ? pm.cleanSheets / played : 0
      const assistBonus = ['LB', 'RB', 'LWB', 'RWB'].includes(pos) ? Math.min(0.55, pm.assists * 0.14) : 0
      perfScore = csRate * 1.35 + assistBonus + (played >= 6 ? 0.2 : 0)
    } else {
      // Meio-campo / Volantes
      const gaRate = played > 0 ? (pm.goals + pm.assists) / played : 0
      const winRate = played > 0 ? pm.wins / played : 0
      perfScore = gaRate * 1.1 + winRate * 0.75
    }

    // Teto efetivo conforme a comissão técnica (comissão 5★ permite ultrapassar o potencial em até +3!)
    const effectiveCeiling =
      staffAvg >= 4.6
        ? Math.min(99, pot + 3)
        : staffAvg >= 3.5
        ? pot
        : staffAvg >= 2.5
        ? Math.max(curOvr, pot - 2)
        : Math.max(curOvr, pot - 4)

    let delta = 0
    const isCustomClubYouth =
      String(p.source_name || '') === 'CustomClubPlayer' && age <= 25 && sp.squad_status === 'STARTING'

    if (age <= 29 && curOvr < effectiveCeiling) {
      const ageBoost = age <= 21 ? 1.25 : age <= 25 ? 1.0 : 0.65
      const customBoost = isCustomClubYouth ? 1.38 : 1.0
      const rawGain = perfScore * staffFactor * ageBoost * customBoost * (mode === 'SEASON_END' ? 2.6 : 1.15)
      const maxCap = mode === 'SEASON_END' ? (staffAvg >= 4.5 ? 5 : 3) : staffAvg >= 4.0 ? 2 : 1
      delta = Math.min(maxCap, Math.floor(rawGain))
      if (curOvr + delta > effectiveCeiling) {
        delta = Math.max(0, effectiveCeiling - curOvr)
      }
    } else if (age >= declineStartAge) {
      // QUEDA DINÂMICA POR IDADE (goleiros declinam a partir dos 34; linha a partir dos 31)
      // Atletas em temporada excepcional (perfScore >= 1.1) amortecem parte da queda, mas o tempo cobra seu preço!
      const yearsOverPeak = age - declineStartAge // 0, 1, 2, 3, 4...
      const elitePerfShield = perfScore >= 1.1 ? 1 : 0
      if (mode === 'SEASON_END') {
        const baseDrop =
          yearsOverPeak === 0
            ? perfScore < 0.95 ? 1 : 0
            : yearsOverPeak <= 2
            ? 2
            : yearsOverPeak <= 4
            ? 3
            : 4
        const finalDrop = Math.max(yearsOverPeak >= 2 ? 1 : 0, baseDrop - elitePerfShield)
        delta = -finalDrop
      } else {
        // Ciclo bimestral: desgaste progressivo conforme a idade avança
        const declineProb =
          yearsOverPeak === 0
            ? perfScore < 0.6 ? 0.22 : 0.08
            : yearsOverPeak <= 2
            ? 0.35
            : yearsOverPeak <= 4
            ? 0.55
            : 0.72
        if (Math.random() < declineProb * (elitePerfShield ? 0.55 : 1.0)) {
          delta = -1
        }
      }
    }

    if (delta !== 0) {
      const nextOvr = Math.max(45, Math.min(99, curOvr + delta))
      if (nextOvr === curOvr) continue
      updates.push(
        supabase
          .from('save_players')
          .update({ current_overall: nextOvr })
          .eq('save_id', saveId)
          .eq('player_id', sp.player_id)
      )
      const name = `${p.first_name || ''} ${p.last_name || ''}`.trim()
      if (delta > 0) {
        evolvedCount += 1
        if (delta > bestDelta) {
          bestDelta = delta
          breakthroughName = `${name} (+${delta} OVR -> ${nextOvr})`
        }
        if (highlights.length < 5) {
          highlights.push(`${name} (+${delta} → ${nextOvr})`)
        }
      } else {
        declinedCount += 1
        if (declineHighlights.length < 4) {
          declineHighlights.push(`${name} (${age} anos: ${delta} → ${nextOvr})`)
        }
      }
    }
  }

  if (updates.length > 0) {
    await Promise.all(updates)
  }

  const label = mode === 'SEASON_END' ? 'Balanço Anual de Elenco' : 'Relatório Bimestral de Elenco'
  const parts: string[] = []
  if (evolvedCount > 0) {
    parts.push(`📈 Evolução (${evolvedCount}): ${highlights.join(', ')}.`)
  }
  if (declinedCount > 0) {
    parts.push(`📉 Declínio físico por idade (${declinedCount}): ${declineHighlights.join(', ')}.`)
  }
  const summaryText =
    parts.length > 0
      ? `${parts.join(' ')} (Comissão ${staffAvg.toFixed(1)}★)`
      : `Elenco estável neste ciclo — nenhum atleta subiu ou caiu de overall (Comissão ${staffAvg.toFixed(1)}★).`

  await supabase.from('save_news_events').insert({
    save_id: saveId,
    event_date: currentDateISO,
    category: 'SEASON',
    title:
      evolvedCount > 0 && declinedCount > 0
        ? `📊 ${label}: ${evolvedCount} em alta, ${declinedCount} em declínio`
        : evolvedCount > 0
        ? `📈 ${label}: ${evolvedCount} atletas em alta!`
        : declinedCount > 0
        ? `📉 ${label}: desgaste físico atinge ${declinedCount} veterano(s)`
        : `📊 ${label}: elenco estável`,
    body: summaryText,
  })

  return { evolved: evolvedCount, breakthrough: breakthroughName, summary: summaryText }
}

/**
 * Simula risco realista de lesão em treinos ou desgaste acumulado (reduzido pelo Depto. Médico 1★–5★).
 * Jogadores mais velhos (31+) possuem risco progressivamente maior de lesões musculares e recuperação mais lenta!
 */
export async function processTrainingInjuryRisk(
  supabase: any,
  saveId: string,
  clubId: string,
  currentDateISO: string
): Promise<void> {
  const [{ data: clubState }, { data: plan }, { data: squad }] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('medical_level')
      .eq('save_id', saveId)
      .eq('club_id', clubId)
      .maybeSingle(),
    supabase
      .from('save_training_plans')
      .select('intensity')
      .eq('save_id', saveId)
      .eq('club_id', clubId)
      .maybeSingle(),
    supabase
      .from('save_players')
      .select('player_id, fitness, players!inner(first_name, last_name, position, age)')
      .eq('save_id', saveId)
      .eq('club_id', clubId)
      .eq('squad_status', 'STARTING'),
  ])

  if (!squad || squad.length === 0) return

  const currentYear = Number(String(currentDateISO || '2026-01-01').slice(0, 4)) || 2026
  const yearsElapsed = Math.max(0, currentYear - 2026)

  const medicalLevel = Number((clubState as any)?.medical_level || 1)
  const dmProtection = 1 - getMedicalRecoveryBonusPct(medicalLevel) / 100 // até -44% risco
  const intensity = String((plan as any)?.intensity || 'NORMAL')
  const baseRisk = intensity === 'INTENSE' ? 0.085 : intensity === 'LIGHT' ? 0.015 : 0.035

  // Quanto mais veteranos no time titular, maior o risco médio de lesão muscular
  const avgStarterAge =
    (squad as any[]).reduce((acc, row) => {
      const pl: any = unwrap(row.players)
      return acc + Number(pl?.age || 25) + yearsElapsed
    }, 0) / squad.length
  const squadAgeRiskMultiplier = avgStarterAge >= 31 ? 1.45 : avgStarterAge >= 29 ? 1.2 : 1.0

  if (Math.random() > baseRisk * dmProtection * squadAgeRiskMultiplier) return

  // Pondera a chance de lesão combinando cansaço (fitness baixo) + idade avançada (31+ muito mais propensos!)
  const weighted = (squad as any[]).map((row) => {
    const pl: any = unwrap(row.players)
    const effAge = Number(pl?.age || 25) + yearsElapsed
    const fit = Number(row.fitness ?? 90)
    const ageWeight = effAge >= 35 ? 2.8 : effAge >= 32 ? 2.0 : effAge >= 29 ? 1.35 : 1.0
    const fatigueWeight = fit < 65 ? 2.2 : fit < 80 ? 1.4 : 1.0
    return { row, effAge, weight: ageWeight * fatigueWeight }
  })
  const totalWeight = weighted.reduce((sum, w) => sum + w.weight, 0)
  let r = Math.random() * totalWeight
  let chosen = weighted[0]
  for (const w of weighted) {
    r -= w.weight
    if (r <= 0) {
      chosen = w
      break
    }
  }

  const victim = chosen.row
  const effAge = chosen.effAge
  const p: any = unwrap(victim?.players)
  if (!victim || !p) return

  const injuries =
    effAge >= 32
      ? [
          { name: 'Lesão muscular grau II na posterior da coxa (desgaste físico)', drop: 44, days: 24 },
          { name: 'Sobrecarga no tendão de Aquiles / panturrilha', drop: 36, days: 18 },
          { name: 'Estiramento muscular na coxa durante o treino', drop: 40, days: 20 },
        ]
      : [
          { name: 'Estiramento muscular na coxa', drop: 38, days: 18 },
          { name: 'Entorse leve no tornozelo durante o treino', drop: 32, days: 12 },
          { name: 'Contratura na panturrilha por sobrecarga', drop: 28, days: 10 },
        ]
  const inj = injuries[Math.floor(Math.random() * injuries.length)]
  const ageRecoveryPenalty = effAge >= 35 ? 1.3 : effAge >= 32 ? 1.15 : 1.0
  const adjustedDays = Math.max(5, Math.round(inj.days * ageRecoveryPenalty * dmProtection))
  const newFitness = Math.max(20, Number(victim.fitness ?? 90) - inj.drop)
  const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim()

  await Promise.all([
    supabase
      .from('save_players')
      .update({ fitness: newFitness })
      .eq('save_id', saveId)
      .eq('player_id', victim.player_id),
    supabase.from('save_news_events').insert({
      save_id: saveId,
      event_date: currentDateISO,
      category: 'MATCH',
      title: `🏥 BOLETIM MÉDICO: ${fullName} se lesiona no treino!`,
      body: `${fullName} sofreu "${inj.name}" (previsão de ~${adjustedDays} dias com o Departamento Médico Nível ${medicalLevel}★). Recomenda-se poupá-lo na Prancheta Tática até recuperar o condicionamento físico!`,
    }),
  ])
}
