import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { getClubCurrency } from '@/lib/formatters'
import { MarketBrowser } from './MarketBrowser'
import { IncomingOffers } from './IncomingOffers'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function MarketPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  // Load Save & Manager (ownership verified) + country code for currency
  const { data: save } = await supabase
    .from('saves')
    .select('id, market_mode, managers!inner(club_id, clubs(countries(code)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const userCountryCode = unwrapOne(unwrapOne(manager.clubs)?.countries)?.code
  const userCurrency = getClubCurrency(userCountryCode)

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
        clubs (name, countries(code, name))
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
        buyer_club:clubs!buyer_club_id(name, countries(code, name))
      `)
      .eq('save_id', saveId)
      .eq('seller_club_id', userClubId)
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false }),
  ])

  const financeBalance = Number(clubState?.finance_balance || 0)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <IncomingOffers
        saveId={saveId}
        offers={(incomingOffers || []) as any}
        userCurrency={userCurrency}
      />
      <MarketBrowser
        availablePlayers={(availablePlayers || []) as any}
        saveId={saveId}
        financeBalance={financeBalance}
        marketMode={(save as any).market_mode || 'REALISTIC'}
        userCurrency={userCurrency}
      />
    </main>
  )
}
