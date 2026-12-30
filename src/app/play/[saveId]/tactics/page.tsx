import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { parseIndividualFocus } from '@/lib/game/positionTraining'
import { TacticsBoard } from './TacticsBoard'

export default async function TacticsPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(club_id, clubs(name, short_name, countries(code)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const mgr: any = save.managers[0]
  const userClubId = mgr.club_id
  const clubMeta: any = Array.isArray(mgr.clubs) ? mgr.clubs[0] : mgr.clubs
  const clubName: string = clubMeta?.name || 'Seu Clube'
  const clubShortName: string | null = clubMeta?.short_name || null
  const countryMeta: any = Array.isArray(clubMeta?.countries) ? clubMeta.countries[0] : clubMeta?.countries
  const clubCountryCode: string = countryMeta?.code || 'BRA'

  const [{ data: tactics }, { data: squad }, { data: clubState }] = await Promise.all([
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
        'player_id, squad_status, current_overall, fitness, morale, players(first_name, last_name, position, secondary_positions, overall, countries(code))'
      )
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
    supabase
      .from('save_clubs')
      .select('medical_level')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .maybeSingle(),
  ])

  const rawSlotsObj = (tactics?.lineup_slots as Record<string, unknown> | null) || {}
  const learnedPositions = parseIndividualFocus(rawSlotsObj._pos_training).learnedPositions || {}
  const cleanLineupSlots: Record<string, string> = {}
  for (const [k, v] of Object.entries(rawSlotsObj)) {
    if (!k.startsWith('_') && typeof v === 'string') {
      cleanLineupSlots[k] = v
    }
  }
  const enrichedSquad = (squad || []).map((sp: any) => {
    const learned = learnedPositions[sp.player_id]
    if (!learned || learned.length === 0) return sp
    const pl = Array.isArray(sp.players) ? sp.players[0] : sp.players
    if (!pl) return sp
    const mergedSecondary = Array.from(new Set([...(pl.secondary_positions || []), ...learned]))
    return {
      ...sp,
      players: {
        ...pl,
        secondary_positions: mergedSecondary,
      },
    }
  })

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

  const VALID_FORMATIONS = [
    '4-3-3',
    '4-2-3-1',
    '4-4-2',
    '4-3-1-2',
    '4-1-4-1',
    '4-3-2-1',
    '4-5-1',
    '4-2-4',
    '3-5-2',
    '3-4-3',
    '3-4-2-1',
    '5-3-2',
    '5-4-1',
  ]

  const initialTactics = {
    formation: (VALID_FORMATIONS.includes(tactics?.formation || '')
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
    lineup_slots: cleanLineupSlots,
  }

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6">
      <TacticsBoard
        saveId={saveId}
        initialTactics={initialTactics}
        players={enrichedSquad as any}
        clubName={clubName}
        clubShortName={clubShortName}
        clubCountryCode={clubCountryCode}
        medicalLevel={Number((clubState as any)?.medical_level || 1)}
      />
    </main>
  )
}
