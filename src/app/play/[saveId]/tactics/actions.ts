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
  captain_player_id: uuidSchema.nullable().optional(),
  penalty_taker_id: uuidSchema.nullable().optional(),
  free_kick_taker_id: uuidSchema.nullable().optional(),
  corner_taker_id: uuidSchema.nullable().optional(),
})

export async function saveTactics(input: z.infer<typeof tacticsSchema>) {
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
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'save_id,club_id' }
  )

  if (error) {
    console.error('saveTactics error:', error)
    return { error: 'Erro ao salvar táticas.' }
  }

  revalidatePath(`/play/${parsed.data.saveId}/tactics`)
  return { success: true }
}
