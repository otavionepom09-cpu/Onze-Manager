'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { updateSquadSchema } from '@/lib/validation/schemas'

export async function updateSquadStatus(
  saveId: string,
  updates: { player_id: string; status: string }[]
) {
  try {
    const parsed = updateSquadSchema.safeParse({ saveId, updates })
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || 'Escalação inválida.' }
    }

    const starters = parsed.data.updates.filter((u) => u.status === 'STARTING').map((u) => u.player_id)
    const bench = parsed.data.updates.filter((u) => u.status === 'BENCH').map((u) => u.player_id)
    const reserves = parsed.data.updates.filter((u) => u.status === 'RESERVE').map((u) => u.player_id)

    if (starters.length !== 11) {
      return { error: `Você precisa selecionar exatamente 11 titulares (atual: ${starters.length}).` }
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

    const results = await Promise.all([
      supabase
        .from('save_players')
        .update({ squad_status: 'STARTING' })
        .eq('save_id', parsed.data.saveId)
        .eq('club_id', manager.club_id)
        .in('player_id', starters),
      bench.length > 0
        ? supabase
            .from('save_players')
            .update({ squad_status: 'BENCH' })
            .eq('save_id', parsed.data.saveId)
            .eq('club_id', manager.club_id)
            .in('player_id', bench)
        : Promise.resolve({ error: null }),
      reserves.length > 0
        ? supabase
            .from('save_players')
            .update({ squad_status: 'RESERVE' })
            .eq('save_id', parsed.data.saveId)
            .eq('club_id', manager.club_id)
            .in('player_id', reserves)
        : Promise.resolve({ error: null }),
    ])

    const dbError = results.find((r) => r.error)?.error
    if (dbError) {
      return { error: `Erro ao salvar escalação: ${dbError.message}` }
    }

    revalidatePath(`/play/${parsed.data.saveId}/squad`)
    revalidatePath(`/play/${parsed.data.saveId}`)
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro inesperado ao salvar escalação.' }
  }
}

export async function renewPlayerContract(saveId: string, playerId: string) {
  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, saveId, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id')
    .eq('save_id', save.id)
    .single()

  if (!manager?.club_id) return { error: 'Clube não encontrado.' }

  const nextContractDate = `${(save.current_season || 2026) + 2}-12-31`

  const { error } = await supabase
    .from('save_players')
    .update({
      morale: 100,
    })
    .eq('save_id', save.id)
    .eq('club_id', manager.club_id)
    .eq('player_id', playerId)

  if (error) return { error: 'Erro ao renovar contrato.' }

  await supabase.from('save_news_events').insert({
    save_id: save.id,
    event_date: save.current_date,
    category: 'CAREER',
    title: 'Renovação de contrato acertada',
    body: `Contrato renovado até ${nextContractDate}! O atleta ficou extremamente satisfeito (+Moral).`,
  })

  revalidatePath(`/play/${save.id}/squad`)
  return { success: true, until: nextContractDate }
}

export async function talkToPlayer(
  saveId: string,
  playerId: string,
  tone: 'PRAISE' | 'DEMAND' | 'ASSURE'
) {
  try {
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, saveId, user.id)

    const { data: manager } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', save.id)
      .single()

    if (!manager?.club_id) return { error: 'Clube não encontrado.' }

    const { data: sp } = await supabase
      .from('save_players')
      .select('morale, players(first_name, last_name)')
      .eq('save_id', save.id)
      .eq('club_id', manager.club_id)
      .eq('player_id', playerId)
      .single()

    if (!sp) return { error: 'Atleta não encontrado no elenco.' }

    const currentMorale = sp.morale ?? 80
    const delta = tone === 'PRAISE' ? 8 : tone === 'ASSURE' ? 10 : -3
    const nextMorale = Math.max(20, Math.min(100, currentMorale + delta))

    const playerObj = Array.isArray(sp.players) ? sp.players[0] : sp.players
    const playerName = `${playerObj?.first_name || ''} ${playerObj?.last_name || ''}`.trim()

    const reply =
      tone === 'PRAISE'
        ? `"Obrigado pela confiança, professor! Vou manter o ritmo nos treinos e nos jogos." (Moral: ${nextMorale}%)`
        : tone === 'ASSURE'
        ? `"Fico muito feliz em saber que faço parte dos seus planos principais." (Moral: ${nextMorale}%)`
        : `"Entendido, treinador. Vou me dedicar mais para responder dentro de campo." (Moral: ${nextMorale}%)`

    await Promise.all([
      supabase
        .from('save_players')
        .update({ morale: nextMorale })
        .eq('save_id', save.id)
        .eq('club_id', manager.club_id)
        .eq('player_id', playerId),
      supabase.from('save_news_events').insert({
        save_id: save.id,
        event_date: save.current_date,
        category: 'CAREER',
        title: `Conversa individual com ${playerName}`,
        body: reply,
      }),
    ])

    revalidatePath(`/play/${save.id}/squad`)
    return { success: true, morale: nextMorale, reply }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao conversar com o atleta.' }
  }
}

export async function medicalTreatmentAction(
  saveId: string,
  playerId: string,
  mode: 'INTENSIVE' | 'RUSH_RETURN'
) {
  try {
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('medical_treatment_action', {
      p_save_id: saveId,
      p_player_id: playerId,
      p_mode: mode,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error as string }
    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, message: data?.message as string }
  } catch (err: any) {
    return { error: err?.message || 'Erro no tratamento médico.' }
  }
}

export async function loanOutPlayerAction(saveId: string, playerId: string) {
  try {
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('loan_out_player', {
      p_save_id: saveId,
      p_player_id: playerId,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error as string }
    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, destClub: data?.destClub as string }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao emprestar jogador.' }
  }
}

export async function recallLoanedPlayerAction(saveId: string, playerId: string) {
  try {
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('recall_loaned_player', {
      p_save_id: saveId,
      p_player_id: playerId,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error as string }
    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, gain: Number(data?.gain || 1), playerName: data?.playerName as string }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao chamar jogador de volta.' }
  }
}
