'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'
import { z } from 'zod'

const tacticsSchema = z.object({
  saveId: uuidSchema,
  formation: z.enum(['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2']),
  mentality: z.enum(['VERY_DEFENSIVE', 'DEFENSIVE', 'BALANCED', 'ATTACKING', 'VERY_ATTACKING']),
  play_style: z.enum(['POSSESSION', 'COUNTER', 'DIRECT', 'WING_PLAY', 'BALANCED']),
  pressing: z.enum(['LOW', 'MEDIUM', 'HIGH', 'GEGENPRESS']),
  defensive_line: z.enum(['DEEP', 'NORMAL', 'HIGH']),
  captain_player_id: z.union([uuidSchema, z.literal(''), z.null()]).optional().transform((v) => v || null),
  penalty_taker_id: z.union([uuidSchema, z.literal(''), z.null()]).optional().transform((v) => v || null),
  free_kick_taker_id: z.union([uuidSchema, z.literal(''), z.null()]).optional().transform((v) => v || null),
  corner_taker_id: z.union([uuidSchema, z.literal(''), z.null()]).optional().transform((v) => v || null),
  lineup_slots: z.record(z.string(), uuidSchema).optional(),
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

    const { error } = await supabase.from('save_tactics').upsert(
      {
        save_id: parsed.data.saveId,
        club_id: manager.club_id,
        formation: parsed.data.formation,
        mentality: parsed.data.mentality,
        play_style: parsed.data.play_style,
        pressing: parsed.data.pressing,
        defensive_line: parsed.data.defensive_line,
        captain_player_id: parsed.data.captain_player_id || null,
        penalty_taker_id: parsed.data.penalty_taker_id || null,
        free_kick_taker_id: parsed.data.free_kick_taker_id || null,
        corner_taker_id: parsed.data.corner_taker_id || null,
        lineup_slots: parsed.data.lineup_slots || {},
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'save_id,club_id' }
    )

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
        const benchIds = nonStarters.slice(0, 7)
        const reserveIds = nonStarters.slice(7)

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
