import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { TacticsBoard } from './TacticsBoard'

export default async function TacticsPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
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

  const [{ data: tactics }, { data: squad }] = await Promise.all([
    supabase
      .from('save_tactics')
      .select(
        'formation, mentality, play_style, pressing, defensive_line, captain_player_id, penalty_taker_id, free_kick_taker_id, corner_taker_id, lineup_slots'
      )
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .maybeSingle(),
    supabase
      .from('save_players')
      .select(
        'player_id, squad_status, current_overall, fitness, players(first_name, last_name, position, secondary_positions, overall)'
      )
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
  ])

  const rawDef = tactics?.defensive_line
  const numDef = typeof rawDef === 'number' ? rawDef : Number(rawDef)
  const rawDefStr = String(rawDef || 'NORMAL').toUpperCase()
  const safeDefLine = !Number.isNaN(numDef) && rawDef !== null && rawDef !== ''
    ? numDef <= 35
      ? 'DEEP'
      : numDef >= 65
      ? 'HIGH'
      : 'NORMAL'
    : rawDefStr === 'DEEP' || rawDefStr === 'LOW'
    ? 'DEEP'
    : rawDefStr === 'HIGH'
    ? 'HIGH'
    : 'NORMAL'

  const initialTactics = {
    formation: (['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'].includes(tactics?.formation || '')
      ? tactics?.formation
      : '4-3-3') as any,
    mentality: (['VERY_DEFENSIVE', 'DEFENSIVE', 'BALANCED', 'ATTACKING', 'VERY_ATTACKING'].includes(tactics?.mentality || '')
      ? tactics?.mentality
      : 'BALANCED') as any,
    play_style: (['POSSESSION', 'COUNTER', 'DIRECT', 'WING_PLAY', 'BALANCED'].includes(tactics?.play_style || '')
      ? tactics?.play_style
      : 'BALANCED') as any,
    pressing: (['LOW', 'MEDIUM', 'HIGH', 'GEGENPRESS'].includes(tactics?.pressing || '')
      ? tactics?.pressing
      : 'MEDIUM') as any,
    defensive_line: safeDefLine as any,
    captain_player_id: tactics?.captain_player_id || null,
    penalty_taker_id: tactics?.penalty_taker_id || null,
    free_kick_taker_id: tactics?.free_kick_taker_id || null,
    corner_taker_id: tactics?.corner_taker_id || null,
    lineup_slots: (tactics?.lineup_slots as Record<string, string>) || {},
  }

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6">
      <TacticsBoard
        saveId={saveId}
        initialTactics={initialTactics}
        players={(squad || []) as any}
      />
    </main>
  )
}
