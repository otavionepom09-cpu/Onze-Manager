import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getClubCurrency } from '@/lib/formatters'
import { MarketBrowser } from './MarketBrowser'
import { IncomingOffers } from './IncomingOffers'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

const PAGE_SIZE = 40

export default async function MarketPage({
  params,
  searchParams,
}: {
  params: Promise<{ saveId: string }>
  searchParams: Promise<{
    q?: string
    pos?: string
    country?: string
    minOvr?: string
    maxAge?: string
    page?: string
  }>
}) {
  const { saveId } = await params
  const sp = await searchParams

  const q = (sp.q || '').trim()
  const pos = (sp.pos || 'ALL').trim()
  const country = (sp.country || 'ALL').trim().toUpperCase()
  const minOvr = Math.max(35, Math.min(99, Number(sp.minOvr) || 40))
  const maxAge = Math.max(15, Math.min(55, Number(sp.maxAge) || 55))
  const page = Math.max(1, Number(sp.page) || 1)
  const from = (page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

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

  // Query paginada server-side em todos os 10.000+ jogadores reais do universo!
  // Especifica FK `clubs!club_id!inner` para evitar ambiguidade PGRST201 com `loan_from_club_id`.
  let marketQuery = supabase
    .from('save_players')
    .select(
      `
      player_id,
      club_id,
      current_overall,
      players!inner (first_name, last_name, full_name, position, age, overall, potential, value, contract_until),
      clubs!club_id!inner (name, countries!inner(code, name))
    `,
      { count: 'exact' }
    )
    .eq('save_id', saveId)
    .neq('club_id', userClubId)
    .gte('current_overall', minOvr)
    .lte('players.age', maxAge)

  if (pos !== 'ALL') {
    marketQuery = marketQuery.eq('players.position', pos)
  }
  if (country !== 'ALL') {
    marketQuery = marketQuery.eq('clubs.countries.code', country)
  }
  if (q) {
    marketQuery = marketQuery.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,full_name.ilike.%${q}%`, {
      referencedTable: 'players',
    })
  }

  const [
    { data: clubState },
    { data: availablePlayers, count: totalCount },
    { data: incomingOffers },
    { data: mySquad },
  ] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('finance_balance, transfer_ban_level')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .single(),
    marketQuery.order('current_overall', { ascending: false }).range(from, to),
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
    supabase
      .from('save_players')
      .select('player_id, current_overall, squad_status, players(first_name, last_name, position, age, overall, value)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .order('current_overall', { ascending: false }),
  ])

  const financeBalance = Number(clubState?.finance_balance || 0)
  const transferBanLevel = Number((clubState as any)?.transfer_ban_level || 0)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      {transferBanLevel > 0 && (
        <div className="p-4 rounded-xl border border-destructive/50 bg-destructive/15 text-destructive flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-black text-sm">
              TRANSFER BAN ATIVO — NÍVEL {transferBanLevel} (Dívida no Onze Capital Bank)
            </div>
            <p className="text-xs mt-0.5">
              {transferBanLevel === 1
                ? 'Seu clube está impedido de contratar jogadores até quitar a dívida bancária.'
                : 'Transfer Ban Total: seu clube está impedido de contratar, inscrever atletas e vender jogadores!'}
            </p>
          </div>
          <Link
            href={`/play/${saveId}/finances`}
            className="text-xs font-bold underline whitespace-nowrap"
          >
            Ir para Finanças e Quitar →
          </Link>
        </div>
      )}
      <IncomingOffers
        saveId={saveId}
        offers={(incomingOffers || []) as any}
        userCurrency={userCurrency}
      />
      <MarketBrowser
        availablePlayers={(availablePlayers || []) as any}
        mySquad={(mySquad || []) as any}
        saveId={saveId}
        financeBalance={financeBalance}
        marketMode={(save as any).market_mode || 'REALISTIC'}
        userCurrency={userCurrency}
        filters={{ q, pos, country, minOvr, maxAge, page }}
        totalCount={totalCount || 0}
        pageSize={PAGE_SIZE}
      />
    </main>
  )
}
