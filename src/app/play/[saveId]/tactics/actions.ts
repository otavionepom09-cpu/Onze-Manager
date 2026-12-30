'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'
import { z } from 'zod'

const VALID_FORMATIONS = [
  '4-3-3',
  '4-2-3-1',
  '4-4-2',
  '4-3-1-2',
  '4-1-4-1',
  '4-3-2-1',
  '4-5-1',
  '4-2-4',
  '3-5-2',
  '3-4-3',
  '3-4-2-1',
  '5-3-2',
  '5-4-1',
] as const
const VALID_MENTALITIES = ['VERY_DEFENSIVE', 'DEFENSIVE', 'BALANCED', 'ATTACKING', 'VERY_ATTACKING'] as const
const VALID_PLAY_STYLES = ['POSSESSION', 'COUNTER', 'DIRECT', 'WING_PLAY', 'BALANCED'] as const
const VALID_PRESSING = ['LOW', 'MEDIUM', 'HIGH', 'GEGENPRESS'] as const
const VALID_DEFENSIVE_LINES = ['DEEP', 'NORMAL', 'HIGH'] as const

function normalizeDefensiveLine(v: unknown): (typeof VALID_DEFENSIVE_LINES)[number] {
  const s = String(v ?? '').toUpperCase().trim()
  if (s === 'DEEP' || s === 'LOW' || s === 'LOW_BLOCK' || s === 'BAIXA') return 'DEEP'
  if (s === 'HIGH' || s === 'ALTA' || s === 'ULTRA_HIGH') return 'HIGH'
  return 'NORMAL'
}

function normalizeEnum<T extends readonly string[]>(v: unknown, allowed: T, fallback: T[number]): T[number] {
  const s = String(v ?? '').toUpperCase().trim()
  return (allowed as readonly string[]).includes(s) ? (s as T[number]) : fallback
}

const tacticsSchema = z.object({
  saveId: uuidSchema,
  formation: z.any().transform((v) => normalizeEnum(v, VALID_FORMATIONS, '4-3-3')),
  mentality: z.any().transform((v) => normalizeEnum(v, VALID_MENTALITIES, 'BALANCED')),
  play_style: z.any().transform((v) => normalizeEnum(v, VALID_PLAY_STYLES, 'BALANCED')),
  pressing: z.any().transform((v) => normalizeEnum(v, VALID_PRESSING, 'MEDIUM')),
  defensive_line: z.any().transform((v) => normalizeDefensiveLine(v)),
  captain_player_id: z.any().optional().transform((v) => (uuidSchema.safeParse(v).success ? (v as string) : null)),
  penalty_taker_id: z.any().optional().transform((v) => (uuidSchema.safeParse(v).success ? (v as string) : null)),
  free_kick_taker_id: z.any().optional().transform((v) => (uuidSchema.safeParse(v).success ? (v as string) : null)),
  corner_taker_id: z.any().optional().transform((v) => (uuidSchema.safeParse(v).success ? (v as string) : null)),
  lineup_slots: z.any().optional().transform((v) => {
    if (!v || typeof v !== 'object') return {} as Record<string, string>
    const clean: Record<string, string> = {}
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (uuidSchema.safeParse(val).success) {
        clean[String(k)] = val as string
      }
    }
    return clean
  }),
})

export async function saveTactics(input: z.input<typeof tacticsSchema>) {
  try {
    const parsed = tacticsSchema.safeParse(input)
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || 'Dados táticos inválidos.' }
    }

    const { supabase, user } = await requireAuthenticatedUser()
    await assertSaveOwnership(supabase, parsed.data.saveId, user.id)

    const { data: manager } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', parsed.data.saveId)
      .single()

    if (!manager?.club_id) {
      return { error: 'Clube do treinador não encontrado.' }
    }

    // Preserva metadados internos de treino posicional (_pos_training) armazenados em lineup_slots
    const { data: existingTactics } = await supabase
      .from('save_tactics')
      .select('lineup_slots')
      .eq('save_id', parsed.data.saveId)
      .eq('club_id', manager.club_id)
      .maybeSingle()

    const existingSlots = (existingTactics?.lineup_slots as Record<string, unknown> | null) || {}
    const mergedLineupSlots: Record<string, unknown> = { ...(parsed.data.lineup_slots || {}) }
    if (existingSlots._pos_training) {
      mergedLineupSlots._pos_training = existingSlots._pos_training
    }

    const basePayload = {
      save_id: parsed.data.saveId,
      club_id: manager.club_id,
      formation: parsed.data.formation,
      mentality: parsed.data.mentality,
      play_style: parsed.data.play_style,
      pressing: parsed.data.pressing,
      captain_player_id: parsed.data.captain_player_id || null,
      penalty_taker_id: parsed.data.penalty_taker_id || null,
      free_kick_taker_id: parsed.data.free_kick_taker_id || null,
      corner_taker_id: parsed.data.corner_taker_id || null,
      lineup_slots: mergedLineupSlots,
      updated_at: new Date().toISOString(),
    }

    let { error } = await supabase.from('save_tactics').upsert(
      {
        ...basePayload,
        defensive_line: parsed.data.defensive_line,
      },
      { onConflict: 'save_id,club_id' }
    )

    // Compatibilidade automática caso a coluna defensive_line no banco legado seja INTEGER (ex: 30/50/75)
    if (error && (error.code === '22P02' || String(error.message || '').includes('type integer'))) {
      const defLineInt =
        parsed.data.defensive_line === 'DEEP'
          ? 30
          : parsed.data.defensive_line === 'HIGH'
          ? 75
          : 50
      const retry = await supabase.from('save_tactics').upsert(
        {
          ...basePayload,
          defensive_line: defLineInt as any,
        },
        { onConflict: 'save_id,club_id' }
      )
      error = retry.error
    }

    if (error) {
      console.error('saveTactics error:', error)
      return { error: `Erro ao salvar táticas (${error.code || 'DB'}): ${error.message}` }
    }

    // Sincroniza os 11 escolhidos no campo com save_players.squad_status para o Dia de Jogo
    if (parsed.data.lineup_slots) {
      const starterIds = Object.values(parsed.data.lineup_slots)
      const uniqueStarters = Array.from(new Set(starterIds))
      if (uniqueStarters.length === 11) {
        const { data: allClubPlayers } = await supabase
          .from('save_players')
          .select('player_id, current_overall')
          .eq('save_id', parsed.data.saveId)
          .eq('club_id', manager.club_id)
          .order('current_overall', { ascending: false })

        const starterSet = new Set(uniqueStarters)
        const nonStarters = (allClubPlayers || [])
          .map((p) => p.player_id)
          .filter((id) => !starterSet.has(id))
        const benchIds = nonStarters.slice(0, 13)
        const reserveIds = nonStarters.slice(13)

        await Promise.all([
          supabase
            .from('save_players')
            .update({ squad_status: 'STARTING' })
            .eq('save_id', parsed.data.saveId)
            .eq('club_id', manager.club_id)
            .in('player_id', uniqueStarters),
          benchIds.length > 0
            ? supabase
                .from('save_players')
                .update({ squad_status: 'BENCH' })
                .eq('save_id', parsed.data.saveId)
                .eq('club_id', manager.club_id)
                .in('player_id', benchIds)
            : Promise.resolve(),
          reserveIds.length > 0
            ? supabase
                .from('save_players')
                .update({ squad_status: 'RESERVE' })
                .eq('save_id', parsed.data.saveId)
                .eq('club_id', manager.club_id)
                .in('player_id', reserveIds)
            : Promise.resolve(),
        ])
      }
    }

    revalidatePath(`/play/${parsed.data.saveId}`, 'layout')
    return { success: true }
  } catch (err: any) {
    console.error('saveTactics exception:', err)
    return { error: err?.message || 'Erro inesperado ao salvar táticas.' }
  }
}
