import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { getClubCurrency } from '@/lib/formatters'
import { SquadManager } from './SquadManager'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function SquadPage({ params }: { params: Promise<{ saveId: string }> }) {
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

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const userClubObj: any = unwrapOne(manager.clubs)
  const userClubName: string = userClubObj?.name || 'Seu Clube'
  const userClubShort: string | null = userClubObj?.short_name || null
  const userCountryCode = unwrapOne(userClubObj?.countries)?.code
  const userCurrency = getClubCurrency(userCountryCode)

  const [{ data: squad }, { data: loanedOut }] = await Promise.all([
    supabase
      .from('save_players')
      .select(`
        player_id,
        squad_status,
        current_overall,
        morale,
        fitness,
        players (
          *,
          countries (name, code),
          player_attributes (*)
        )
      `)
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
    supabase
      .from('save_players')
      .select('player_id, current_overall, loaned_out_date, clubs!club_id(name), players(first_name, last_name, position, age)')
      .eq('save_id', saveId)
      .eq('loaned_out_from_club_id', userClubId),
  ])

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6">
      <SquadManager
        initialPlayers={(squad || []) as any}
        loanedOutPlayers={(loanedOut || []) as any}
        saveId={saveId}
        clubName={userClubName}
        clubShortName={userClubShort}
        currency={userCurrency}
      />
    </main>
  )
}
