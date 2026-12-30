'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'
import { runPerformanceProgressionCycle } from '@/lib/game/playerProgressionEngine'
import {
  parseIndividualFocus,
  RETRAINABLE_POSITIONS,
} from '@/lib/game/positionTraining'
import { z } from 'zod'

const trainingSchema = z.object({
  saveId: uuidSchema,
  collective_focus: z.enum(['BALANCED', 'PHYSICAL', 'TECHNICAL', 'TACTICAL', 'RECOVERY', 'YOUTH']),
  intensity: z.enum(['LIGHT', 'NORMAL', 'INTENSE']),
})

export async function saveTrainingPlan(input: z.infer<typeof trainingSchema>) {
  try {
    const parsed = trainingSchema.safeParse(input)
    if (!parsed.success) {
      return { error: 'Configuração de treino inválida.' }
    }

    const { supabase, user } = await requireAuthenticatedUser()
    await assertSaveOwnership(supabase, parsed.data.saveId, user.id)

    const { data: manager } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', parsed.data.saveId)
      .single()

    if (!manager?.club_id) {
      return { error: 'Clube não encontrado.' }
    }

    const { error } = await supabase.from('save_training_plans').upsert(
      {
        save_id: parsed.data.saveId,
        club_id: manager.club_id,
        collective_focus: parsed.data.collective_focus,
        intensity: parsed.data.intensity,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'save_id,club_id' }
    )

    if (error) {
      console.error('saveTrainingPlan error:', error)
      return { error: `Erro ao salvar treino (${error.code || 'DB'}): ${error.message}` }
    }

    revalidatePath(`/play/${parsed.data.saveId}/training`)
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro inesperado ao salvar plano de treinamento.' }
  }
}

export async function hireStaffMemberAction(
  saveId: string,
  role: 'ASSISTANT' | 'FITNESS' | 'GK_COACH' | 'YOUTH_DEV'
) {
  try {
    if (!uuidSchema.safeParse(saveId).success) return { error: 'Save inválido.' }
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, saveId, user.id)
    const { data: mgr } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', saveId)
      .single()
    if (!mgr?.club_id) return { error: 'Clube não encontrado.' }

    const colMap: Record<typeof role, { col: string; label: string }> = {
      ASSISTANT: { col: 'staff_assistant_level', label: 'Auxiliar Técnico' },
      FITNESS: { col: 'staff_fitness_level', label: 'Preparador Físico' },
      GK_COACH: { col: 'staff_gk_level', label: 'Treinador de Goleiros' },
      YOUTH_DEV: { col: 'staff_youth_dev_level', label: 'Coordenador da Base' },
    }
    const meta = colMap[role]

    const { data: sc } = await supabase
      .from('save_clubs')
      .select('finance_balance, staff_assistant_level, staff_fitness_level, staff_gk_level, staff_youth_dev_level')
      .eq('save_id', saveId)
      .eq('club_id', mgr.club_id)
      .single()

    if (!sc) return { error: 'Dados do clube não encontrados.' }
    const curLevel = Number((sc as any)[meta.col] || 1)
    if (curLevel >= 5) return { error: `${meta.label} já está no nível máximo (5★)!` }

    const costEur = curLevel * 1_200_000
    const balance = Number(sc.finance_balance || 0)
    if (balance < costEur) {
      return { error: `Saldo insuficiente para contratar ${meta.label} (${curLevel + 1}★).` }
    }

    const nextLevel = curLevel + 1
    const { error: updErr } = await supabase
      .from('save_clubs')
      .update({ finance_balance: balance - costEur, [meta.col]: nextLevel })
      .eq('save_id', saveId)
      .eq('club_id', mgr.club_id)

    if (updErr) return { error: `Erro ao contratar comissão técnica: ${updErr.message}` }

    await Promise.all([
      supabase.from('save_finances_ledger').insert({
        save_id: saveId,
        club_id: mgr.club_id,
        entry_date: save.current_date || '2026-01-01',
        category: 'WAGES',
        amount: -costEur,
        description: `Comissão Técnica: ${meta.label} (${nextLevel}★)`,
      }),
      supabase.from('save_news_events').insert({
        save_id: saveId,
        event_date: save.current_date || '2026-01-01',
        category: 'CAREER',
        title: `Novo ${meta.label} (${nextLevel}★)`,
        body: `O clube reforçou sua comissão técnica com ${meta.label} nível ${nextLevel}★, elevando a evolução do elenco!`,
      }),
    ])

    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, newLevel: nextLevel }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao contratar comissão técnica.' }
  }
}

export async function applySeasonDevelopmentAction(saveId: string) {
  try {
    if (!uuidSchema.safeParse(saveId).success) return { error: 'Save inválido.' }
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, saveId, user.id)
    const { data: mgr } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', saveId)
      .single()
    if (!mgr?.club_id) return { error: 'Clube não encontrado.' }

    const res = await runPerformanceProgressionCycle(
      supabase,
      saveId,
      mgr.club_id,
      'BIMONTHLY',
      save.current_date || '2026-01-01'
    )
    revalidatePath(`/play/${saveId}`, 'layout')
    return {
      success: true,
      evolved: res.evolved,
      breakthrough: res.breakthrough,
    }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao aplicar evolução do elenco.' }
  }
}

export async function startPositionTrainingAction(
  saveId: string,
  playerId: string,
  targetPosition: string
) {
  try {
    if (!uuidSchema.safeParse(saveId).success || !uuidSchema.safeParse(playerId).success) {
      return { error: 'Dados inválidos para treino posicional.' }
    }
    if (!(RETRAINABLE_POSITIONS as readonly string[]).includes(targetPosition)) {
      return { error: 'Posição alvo inválida.' }
    }

    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, saveId, user.id)
    const { data: mgr } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', saveId)
      .single()
    if (!mgr?.club_id) return { error: 'Clube não encontrado.' }

    const { data: plan } = await supabase
      .from('save_training_plans')
      .select('individual_focus')
      .eq('save_id', saveId)
      .eq('club_id', mgr.club_id)
      .maybeSingle()

    const focus = parseIndividualFocus(plan?.individual_focus)
    const nextFocus = {
      ...focus,
      positionTraining: {
        ...(focus.positionTraining || {}),
        [playerId]: {
          targetPosition,
          progress: 0,
          startedDate: save.current_date || '2026-01-01',
        },
      },
    }

    const { error } = await supabase.from('save_training_plans').upsert(
      {
        save_id: saveId,
        club_id: mgr.club_id,
        individual_focus: nextFocus,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'save_id,club_id' }
    )

    if (error) {
      return { error: `Erro ao salvar treino de nova função: ${error.message}` }
    }

    revalidatePath(`/play/${saveId}/training`)
    revalidatePath(`/play/${saveId}/tactics`)
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro inesperado ao iniciar treino posicional.' }
  }
}

export async function cancelPositionTrainingAction(saveId: string, playerId: string) {
  try {
    if (!uuidSchema.safeParse(saveId).success || !uuidSchema.safeParse(playerId).success) {
      return { error: 'Dados inválidos.' }
    }

    const { supabase, user } = await requireAuthenticatedUser()
    await assertSaveOwnership(supabase, saveId, user.id)
    const { data: mgr } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', saveId)
      .single()
    if (!mgr?.club_id) return { error: 'Clube não encontrado.' }

    const { data: plan } = await supabase
      .from('save_training_plans')
      .select('individual_focus')
      .eq('save_id', saveId)
      .eq('club_id', mgr.club_id)
      .maybeSingle()

    const focus = parseIndividualFocus(plan?.individual_focus)
    const nextTraining = { ...(focus.positionTraining || {}) }
    delete nextTraining[playerId]

    const { error } = await supabase.from('save_training_plans').upsert(
      {
        save_id: saveId,
        club_id: mgr.club_id,
        individual_focus: {
          ...focus,
          positionTraining: nextTraining,
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'save_id,club_id' }
    )

    if (error) {
      return { error: `Erro ao cancelar treino posicional: ${error.message}` }
    }

    revalidatePath(`/play/${saveId}/training`)
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro inesperado ao cancelar treino posicional.' }
  }
}
