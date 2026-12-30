import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'
import { LockerRoomClient, type LockerPlayer } from './LockerRoomClient'

export default async function LockerRoomPage({
  params,
}: {
  params: Promise<{ saveId: string }>
}) {
  const { saveId } = await params
  if (!uuidSchema.safeParse(saveId).success) redirect('/saves')

  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, managers(club_id, clubs(name))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!save) redirect('/saves')
  const manager: any = Array.isArray(save.managers) ? save.managers[0] : save.managers
  const clubId: string | null = manager?.club_id || null
  const clubObj: any = Array.isArray(manager?.clubs) ? manager.clubs[0] : manager?.clubs
  const clubName: string = clubObj?.name || 'Seu Clube'

  if (!clubId) redirect(`/play/${saveId}`)

  const { data: rows } = await supabase
    .from('save_players')
    .select('player_id, current_overall, morale, fitness, squad_status, players!inner(first_name, last_name, position, age, overall)')
    .eq('save_id', saveId)
    .eq('club_id', clubId)
    .order('current_overall', { ascending: false })

  const players: LockerPlayer[] = (rows || []).map((r: any) => {
    const p = Array.isArray(r.players) ? r.players[0] : r.players
    return {
      player_id: r.player_id,
      current_overall: Number(r.current_overall || p?.overall || 70),
      morale: Number(r.morale ?? 80),
      fitness: Number(r.fitness ?? 90),
      squad_status: (r.squad_status || 'RESERVE') as LockerPlayer['squad_status'],
      first_name: p?.first_name || '',
      last_name: p?.last_name || '',
      position: p?.position || 'CM',
      age: Number(p?.age || 24),
    }
  })

  return (
    <LockerRoomClient
      saveId={saveId}
      clubName={clubName}
      currentDate={save.current_date || '2026-01-01'}
      initialPlayers={players}
    />
  )
}
