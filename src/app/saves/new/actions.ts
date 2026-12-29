'use server'

import { revalidatePath } from 'next/cache'
import { ensureSessionUser } from '@/lib/supabase/session'
import { createSaveSchema } from '@/lib/validation/schemas'
import { ensureStateChampionshipDrawn } from '@/lib/game/autoDrawState'

export type CreateSaveResult =
  | { success: true; saveId: string }
  | { success: false; error: string }

export async function createSave(formData: FormData): Promise<CreateSaveResult> {
  try {
    const parsed = createSaveSchema.safeParse({
      managerName: formData.get('managerName'),
      nationalityCountryId: formData.get('nationalityCountryId'),
      age: formData.get('age'),
      experienceLevel: formData.get('experienceLevel'),
      avatarKey: formData.get('avatarKey') || 'tactical-1',
      clubId: formData.get('clubId'),
      difficulty: formData.get('difficulty') || 'NORMAL',
      marketMode: formData.get('marketMode') || 'REALISTIC',
    })

    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Dados inválidos.',
      }
    }

    const { supabase, user } = await ensureSessionUser()

    const { data: saveId, error: rpcError } = await supabase.rpc('create_new_save', {
      p_user_id: user.id,
      p_manager_name: parsed.data.managerName,
      p_club_id: parsed.data.clubId,
      p_nationality_country_id: parsed.data.nationalityCountryId,
      p_age: parsed.data.age,
      p_experience_level: parsed.data.experienceLevel,
      p_avatar_key: parsed.data.avatarKey,
      p_difficulty: parsed.data.difficulty,
      p_market_mode: parsed.data.marketMode,
    })

    if (rpcError || !saveId) {
      console.error('RPC Save Error:', rpcError)
      return {
        success: false,
        error: rpcError?.message || 'Erro ao criar o universo do jogo. Tente novamente.',
      }
    }

    // Persiste a configuração 3D estruturada (JSONB) se enviada — tolerante caso a migração opcional ainda não tenha sido executada
    const rawAppearance = formData.get('appearanceConfig')
    if (typeof rawAppearance === 'string' && rawAppearance.trim().startsWith('{')) {
      try {
        const appearanceObj = JSON.parse(rawAppearance)
        await supabase
          .from('managers')
          .update({ appearance_config: appearanceObj })
          .eq('save_id', String(saveId))
      } catch {
        // fallback silencioso — avatar_key compacto já garante a identidade completa
      }
    }

    // Sorteia automaticamente o Campeonato Estadual logo no início da temporada (01/01/2026) para clubes brasileiros!
    await ensureStateChampionshipDrawn(
      supabase,
      String(saveId),
      parsed.data.clubId,
      2026,
      '2026-01-01'
    )

    revalidatePath('/saves')
    return { success: true, saveId: String(saveId) }
  } catch (err) {
    console.error('createSave unexpected error:', err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Erro inesperado ao criar carreira.',
    }
  }
}
