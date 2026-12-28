import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { SquadManager } from './SquadManager'

export default async function SquadPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(club_id)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userClubId = save.managers[0].club_id

  const { data: squad } = await supabase
    .from('save_players')
    .select(`
      player_id,
      squad_status,
      current_overall,
      morale,
      fitness,
      players (
        first_name,
        last_name,
        position,
        secondary_positions,
        age,
        overall,
        potential,
        value,
        wage,
        contract_until,
        height_cm,
        weight_kg,
        preferred_foot,
        player_attributes (*)
      )
    `)
    .eq('save_id', saveId)
    .eq('club_id', userClubId)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6">
      <SquadManager initialPlayers={(squad || []) as any} saveId={saveId} />
    </main>
  )
}
