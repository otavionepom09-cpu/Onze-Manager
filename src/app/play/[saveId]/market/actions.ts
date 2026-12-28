'use server'

import { revalidatePath } from 'next/cache'
import { requireAuthenticatedUser } from '@/lib/supabase/session'
import { buyPlayerSchema } from '@/lib/validation/schemas'

/**
 * Executa a compra do jogador de forma atômica via RPC `transfer_player`.
 * O preço é sempre consultado no servidor — nunca aceito do cliente.
 */
export async function buyPlayer(saveId: string, playerId: string) {
  const parsed = buyPlayerSchema.safeParse({ saveId, playerId })
  if (!parsed.success) {
    return { error: 'Dados da transferência inválidos.' }
  }

  const { supabase } = await requireAuthenticatedUser()

  const { data, error } = await supabase.rpc('transfer_player', {
    p_save_id: parsed.data.saveId,
    p_player_id: parsed.data.playerId,
  })

  if (error) {
    console.error('transfer_player RPC error:', error)
    return { error: 'Não foi possível concluir a negociação.' }
  }

  if (data?.error) {
    return { error: data.error as string }
  }

  revalidatePath(`/play/${parsed.data.saveId}/market`)
  revalidatePath(`/play/${parsed.data.saveId}/squad`)
  revalidatePath(`/play/${parsed.data.saveId}`)

  return { success: true, price: data?.price as number | undefined }
}

export async function respondOffer(saveId: string, offerId: string, accept: boolean) {
  const parsedSave = buyPlayerSchema.shape.saveId.safeParse(saveId)
  const parsedOffer = buyPlayerSchema.shape.playerId.safeParse(offerId)
  if (!parsedSave.success || !parsedOffer.success) {
    return { error: 'Dados da proposta inválidos.' }
  }

  const { supabase } = await requireAuthenticatedUser()
  const { data, error } = await supabase.rpc('respond_transfer_offer', {
    p_save_id: parsedSave.data,
    p_offer_id: parsedOffer.data,
    p_accept: accept,
  })

  if (error) {
    console.error('respond_transfer_offer error:', error)
    return { error: 'Não foi possível responder à proposta.' }
  }

  if (data?.error) {
    return { error: data.error as string }
  }

  revalidatePath(`/play/${parsedSave.data}/market`)
  revalidatePath(`/play/${parsedSave.data}/squad`)
  revalidatePath(`/play/${parsedSave.data}/finances`)
  revalidatePath(`/play/${parsedSave.data}`)

  return { success: true }
}
