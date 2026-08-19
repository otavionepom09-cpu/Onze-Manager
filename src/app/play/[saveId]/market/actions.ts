'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function buyPlayer(saveId: string, playerId: string, price: number) {
  const supabase = await createClient()

  // Verify auth
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  // Load Manager Club
  const { data: manager } = await supabase
    .from('managers')
    .select('club_id')
    .eq('save_id', saveId)
    .single()
    
  if (!manager) throw new Error("Manager not found")

  // Check finances
  const { data: clubState } = await supabase
    .from('save_clubs')
    .select('finance_balance')
    .eq('save_id', saveId)
    .eq('club_id', manager.club_id)
    .single()

  if (!clubState) throw new Error("Club state not found")

  if (clubState.finance_balance < price) {
    return { error: "Saldo insuficiente para esta contratação." }
  }

  // Deduct money
  const newBalance = Number(clubState.finance_balance) - price
  await supabase
    .from('save_clubs')
    .update({ finance_balance: newBalance })
    .eq('save_id', saveId)
    .eq('club_id', manager.club_id)

  // Transfer player
  await supabase
    .from('save_players')
    .update({ 
      club_id: manager.club_id,
      squad_status: 'RESERVE' // New player arrives as reserve
    })
    .eq('save_id', saveId)
    .eq('player_id', playerId)

  revalidatePath(`/play/${saveId}/market`)
  revalidatePath(`/play/${saveId}/squad`)
  revalidatePath(`/play/${saveId}`)
  
  return { success: true }
}
