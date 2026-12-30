import type { SupabaseClient } from '@supabase/supabase-js'

export interface PositionTrainingEntry {
  targetPosition: string
  progress: number // 0..100
  startedDate: string
}

export interface IndividualFocusData {
  positionTraining?: Record<string, PositionTrainingEntry>
  learnedPositions?: Record<string, string[]>
  [key: string]: unknown
}

export const RETRAINABLE_POSITIONS = [
  'CB',
  'LB',
  'RB',
  'LWB',
  'RWB',
  'DM',
  'CM',
  'LM',
  'RM',
  'AM',
  'LW',
  'RW',
  'ST',
] as const

export type RetrainablePosition = (typeof RETRAINABLE_POSITIONS)[number]

export const POSITION_NAMES_PT: Record<string, string> = {
  GK: 'Goleiro',
  CB: 'Zagueiro',
  LB: 'Lateral-Esquerdo',
  RB: 'Lateral-Direito',
  LWB: 'Ala-Esquerdo',
  RWB: 'Ala-Direito',
  DM: 'Volante',
  CM: 'Meio-Campista',
  LM: 'Meia-Esquerda',
  RM: 'Meia-Direita',
  AM: 'Meia-Atacante',
  LW: 'Ponta-Esquerda',
  RW: 'Ponta-Direita',
  CF: 'Segundo Atacante',
  ST: 'Centroavante',
}

// Afinidade natural entre posições (quanto mais próxima a função, mais rápido o atleta aprende)
const HIGH_AFFINITY: Record<string, string[]> = {
  CB: ['DM', 'LB', 'RB'],
  LB: ['LWB', 'LM', 'CB', 'RB'],
  RB: ['RWB', 'RM', 'CB', 'LB'],
  LWB: ['LB', 'LM', 'LW'],
  RWB: ['RB', 'RM', 'RW'],
  DM: ['CM', 'CB'],
  CM: ['DM', 'AM', 'LM', 'RM'],
  LM: ['LW', 'LWB', 'LB', 'CM', 'RM'],
  RM: ['RW', 'RWB', 'RB', 'CM', 'LM'],
  AM: ['CM', 'LW', 'RW', 'ST', 'CF'],
  LW: ['LM', 'RW', 'AM', 'ST', 'CF'],
  RW: ['RM', 'LW', 'AM', 'ST', 'CF'],
  CF: ['ST', 'AM', 'LW', 'RW'],
  ST: ['CF', 'LW', 'RW', 'AM'],
}

const MEDIUM_AFFINITY: Record<string, string[]> = {
  CB: ['LWB', 'RWB', 'CM'],
  LB: ['LW', 'DM', 'CM'],
  RB: ['RW', 'DM', 'CM'],
  LWB: ['CM', 'CB', 'DM'],
  RWB: ['CM', 'CB', 'DM'],
  DM: ['LB', 'RB', 'AM', 'LM', 'RM'],
  CM: ['LW', 'RW', 'LB', 'RB'],
  LM: ['AM', 'ST', 'DM'],
  RM: ['AM', 'ST', 'DM'],
  AM: ['LM', 'RM', 'DM'],
  LW: ['CM', 'LWB'],
  RW: ['CM', 'RWB'],
  ST: ['LM', 'RM', 'CM'],
}

export function getPositionAffinity(
  fromPos: string,
  toPos: string
): { level: 'HIGH' | 'MEDIUM' | 'LOW'; label: string; estDays: number; multiplier: number } {
  if (HIGH_AFFINITY[fromPos]?.includes(toPos)) {
    return { level: 'HIGH', label: 'Alta (~3 sem.)', estDays: 22, multiplier: 1.45 }
  }
  if (MEDIUM_AFFINITY[fromPos]?.includes(toPos)) {
    return { level: 'MEDIUM', label: 'Média (~5 sem.)', estDays: 35, multiplier: 1.0 }
  }
  return { level: 'LOW', label: 'Baixa (~8 sem.)', estDays: 55, multiplier: 0.65 }
}

export function parseIndividualFocus(raw: unknown): IndividualFocusData {
  if (!raw || typeof raw !== 'object') return { positionTraining: {}, learnedPositions: {} }
  const obj = raw as Record<string, unknown>
  return {
    ...obj,
    positionTraining:
      obj.positionTraining && typeof obj.positionTraining === 'object'
        ? (obj.positionTraining as Record<string, PositionTrainingEntry>)
        : {},
    learnedPositions:
      obj.learnedPositions && typeof obj.learnedPositions === 'object'
        ? (obj.learnedPositions as Record<string, string[]>)
        : {},
  }
}

/**
 * Lê o estado de treino posicional a partir de `save_tactics.lineup_slots._pos_training`
 * (coluna JSONB já existente em produção — 100% isolado por save/clube, zero migration manual).
 */
export async function loadPositionTrainingData(
  supabase: SupabaseClient,
  saveId: string,
  clubId: string
): Promise<IndividualFocusData> {
  const { data } = await supabase
    .from('save_tactics')
    .select('lineup_slots')
    .eq('save_id', saveId)
    .eq('club_id', clubId)
    .maybeSingle()

  const rawSlots = (data?.lineup_slots as Record<string, unknown> | null) || {}
  return parseIndividualFocus(rawSlots._pos_training)
}

/**
 * Persiste o estado de treino posicional em `save_tactics.lineup_slots._pos_training`,
 * preservando todos os 11 slots titulares da escalação.
 */
export async function savePositionTrainingData(
  supabase: SupabaseClient,
  saveId: string,
  clubId: string,
  nextFocus: IndividualFocusData
): Promise<{ error?: string }> {
  const { data: existing } = await supabase
    .from('save_tactics')
    .select('lineup_slots')
    .eq('save_id', saveId)
    .eq('club_id', clubId)
    .maybeSingle()

  const rawSlots = (existing?.lineup_slots as Record<string, unknown> | null) || {}
  const mergedSlots = {
    ...rawSlots,
    _pos_training: {
      positionTraining: nextFocus.positionTraining || {},
      learnedPositions: nextFocus.learnedPositions || {},
    },
  }

  const { error } = await supabase.from('save_tactics').upsert(
    {
      save_id: saveId,
      club_id: clubId,
      lineup_slots: mergedSlots,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'save_id,club_id' }
  )

  if (error) return { error: error.message }
  return {}
}

/**
 * Avança o treino de nova posição para todos os atletas em adaptação no clube do usuário.
 * Chamado automaticamente ao avançar dias no calendário (tanto +1 Dia quanto Próximo Jogo).
 */
export async function advancePositionTraining(
  supabase: SupabaseClient,
  saveId: string,
  clubId: string,
  daysPassed: number,
  currentDate: string
): Promise<{ completedCount: number }> {
  if (daysPassed <= 0) return { completedCount: 0 }

  const [focus, { data: plan }, { data: clubState }] = await Promise.all([
    loadPositionTrainingData(supabase, saveId, clubId),
    supabase
      .from('save_training_plans')
      .select('intensity')
      .eq('save_id', saveId)
      .eq('club_id', clubId)
      .maybeSingle(),
    supabase
      .from('save_clubs')
      .select('staff_assistant_level')
      .eq('save_id', saveId)
      .eq('club_id', clubId)
      .maybeSingle(),
  ])

  const activeEntries = Object.entries(focus.positionTraining || {})
  if (activeEntries.length === 0) return { completedCount: 0 }

  const playerIds = activeEntries.map(([id]) => id)
  const { data: playersData } = await supabase
    .from('save_players')
    .select('player_id, players(first_name, last_name, age, position)')
    .eq('save_id', saveId)
    .eq('club_id', clubId)
    .in('player_id', playerIds)

  const playerMap = new Map<string, { name: string; age: number; position: string }>()
  for (const row of (playersData || []) as any[]) {
    const pl = Array.isArray(row.players) ? row.players[0] : row.players
    playerMap.set(row.player_id, {
      name: `${pl?.first_name || ''} ${pl?.last_name || ''}`.trim() || 'Atleta',
      age: Number(pl?.age ?? 25),
      position: String(pl?.position || 'CM'),
    })
  }

  const staffLevel = Math.max(1, Math.min(5, Number((clubState as any)?.staff_assistant_level || 1)))
  const staffBonus = 1 + (staffLevel - 1) * 0.14 // 1.00 (1★) até 1.56 (5★)
  const intensityBonus =
    plan?.intensity === 'INTENSE' ? 1.2 : plan?.intensity === 'LIGHT' ? 0.8 : 1.0

  const nextTraining: Record<string, PositionTrainingEntry> = { ...(focus.positionTraining || {}) }
  const nextLearned: Record<string, string[]> = { ...(focus.learnedPositions || {}) }
  const newsInserts: {
    save_id: string
    event_date: string
    category: string
    title: string
    body: string
  }[] = []

  let completedCount = 0

  for (const [playerId, entry] of activeEntries) {
    const info = playerMap.get(playerId)
    if (!info) {
      delete nextTraining[playerId]
      continue
    }

    const ageFactor = info.age <= 22 ? 1.25 : info.age <= 27 ? 1.0 : info.age <= 30 ? 0.8 : 0.62
    const affinity = getPositionAffinity(info.position, entry.targetPosition)
    const dailyGain = 2.6 * affinity.multiplier * ageFactor * staffBonus * intensityBonus
    const nextProgress = Math.min(100, Math.round((entry.progress + dailyGain * daysPassed) * 10) / 10)

    if (nextProgress >= 100) {
      completedCount++
      const existing = new Set(nextLearned[playerId] || [])
      existing.add(entry.targetPosition)
      nextLearned[playerId] = Array.from(existing)
      delete nextTraining[playerId]

      const targetLabel = POSITION_NAMES_PT[entry.targetPosition] || entry.targetPosition
      newsInserts.push({
        save_id: saveId,
        event_date: currentDate,
        category: 'CAREER',
        title: `Nova função dominada: ${info.name}`,
        body: `${info.name} concluiu o treino posicional no CT e agora também atua com naturalidade como ${targetLabel}! Já está liberado nas Táticas.`,
      })
    } else {
      nextTraining[playerId] = {
        ...entry,
        progress: nextProgress,
      }
    }
  }

  const nextFocus: IndividualFocusData = {
    positionTraining: nextTraining,
    learnedPositions: nextLearned,
  }

  const ops: PromiseLike<unknown>[] = [
    savePositionTrainingData(supabase, saveId, clubId, nextFocus),
  ]

  if (newsInserts.length > 0) {
    ops.push(supabase.from('save_news_events').insert(newsInserts))
  }

  await Promise.all(ops)
  return { completedCount }
}
