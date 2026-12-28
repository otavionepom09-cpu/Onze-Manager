import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { MarketBrowser } from './MarketBrowser'
import { IncomingOffers } from './IncomingOffers'

export default async function MarketPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  // Load Save & Manager (ownership verified)
  const { data: save } = await supabase
    .from('saves')
    .select('id, market_mode, managers!inner(club_id)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userClubId = save.managers[0].club_id

  const [{ data: clubState }, { data: availablePlayers }, { data: incomingOffers }] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('finance_balance')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .single(),
    supabase
      .from('save_players')
      .select(`
        player_id,
        club_id,
        current_overall,
        players!inner (first_name, last_name, position, age, overall, potential, value),
        clubs (name)
      `)
      .eq('save_id', saveId)
      .neq('club_id', userClubId)
      .order('current_overall', { ascending: false })
      .limit(100),
    supabase
      .from('save_transfer_offers')
      .select(`
        id,
        offer_amount,
        offer_date,
        players(first_name, last_name, position, overall),
        buyer_club:clubs!buyer_club_id(name)
      `)
      .eq('save_id', saveId)
      .eq('seller_club_id', userClubId)
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false }),
  ])

  const financeBalance = clubState?.finance_balance || 0

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <IncomingOffers saveId={saveId} offers={(incomingOffers || []) as any} />
      <MarketBrowser
        availablePlayers={(availablePlayers || []) as any}
        saveId={saveId}
        financeBalance={financeBalance}
        marketMode={(save as any).market_mode || 'REALISTIC'}
      />
    </main>
  )
}
