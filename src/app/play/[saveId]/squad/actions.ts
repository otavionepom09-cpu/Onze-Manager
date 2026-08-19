'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function updateSquadStatus(saveId: string, updates: { player_id: string, status: string }[]) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  // Using a loop for MVP because supabase-js doesn't easily support bulk upsert with different conditions unless we pass the full records
  for (const update of updates) {
    await supabase
      .from('save_players')
      .update({ squad_status: update.status })
      .eq('save_id', saveId)
      .eq('player_id', update.player_id)
  }

  revalidatePath(`/play/${saveId}/squad`)
}
