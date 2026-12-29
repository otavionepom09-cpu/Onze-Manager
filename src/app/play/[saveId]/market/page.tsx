import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { addDaysISO, getClubCurrency } from '@/lib/formatters'
import { getTransferWindowStatus } from '@/lib/constants/transferWindows'
import { MarketBrowser } from './MarketBrowser'
import { IncomingOffers } from './IncomingOffers'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

const PAGE_SIZE = 40

const SECTOR_POSITIONS: Record<string, string[]> = {
  GK: ['GK'],
  DEF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  MID: ['DM', 'CM', 'AM', 'LM', 'RM'],
  FWD: ['LW', 'RW', 'CF', 'ST'],
}

export default async function MarketPage({
  params,
  searchParams,
}: {
  params: Promise<{ saveId: string }>
  searchParams: Promise<{
    q?: string
    club?: string
    sector?: string
    pos?: string
    country?: string
    minOvr?: string
    maxOvr?: string
    minAge?: string
    maxAge?: string
    affordable?: string
    expiring?: string
    sort?: string
    page?: string
  }>
}) {
  const { saveId } = await params
  const sp = await searchParams

  const q = (sp.q || '').trim()
  const clubQ = (sp.club || '').trim()
  const sector = (sp.sector || 'ALL').trim().toUpperCase()
  const pos = (sp.pos || 'ALL').trim().toUpperCase()
  const country = (sp.country || 'ALL').trim().toUpperCase()
  const minOvr = Math.max(35, Math.min(99, Number(sp.minOvr) || 40))
  const maxOvr = Math.max(minOvr, Math.min(99, Number(sp.maxOvr) || 99))
  const minAge = Math.max(15, Math.min(55, Number(sp.minAge) || 15))
  const maxAge = Math.max(minAge, Math.min(55, Number(sp.maxAge) || 55))
  const affordable = sp.affordable === '1'
  const expiring = sp.expiring === '1'
  const sort = (sp.sort || 'ovr_desc').trim()
  const page = Math.max(1, Number(sp.page) || 1)
  const from = (page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, market_mode, managers!inner(club_id, clubs(countries(code)))')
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

  const { data: clubState } = await supabase
    .from('save_clubs')
    .select('finance_balance, transfer_ban_level')
    .eq('save_id', saveId)
    .eq('club_id', userClubId)
    .single()

  const financeBalance = Number(clubState?.finance_balance || 0)
  const transferBanLevel = Number((clubState as any)?.transfer_ban_level || 0)

  // Query paginada server-side em todos os 10.000+ jogadores reais do universo!
  // Especifica FK `clubs!club_id!inner` para evitar ambiguidade PGRST201 com `loan_from_club_id`.
  let marketQuery = supabase
    .from('save_players')
    .select(
      `
      player_id,
      club_id,
      current_overall,
      players!inner (first_name, last_name, full_name, position, age, overall, potential, value, wage, contract_until),
      clubs!club_id!inner (name, short_name, countries!inner(code, name))
    `,
      { count: 'exact' }
    )
    .eq('save_id', saveId)
    .neq('club_id', userClubId)
    .gte('current_overall', minOvr)
    .lte('current_overall', maxOvr)
    .gte('players.age', minAge)
    .lte('players.age', maxAge)

  if (pos !== 'ALL') {
    marketQuery = marketQuery.eq('players.position', pos)
  } else if (sector !== 'ALL' && SECTOR_POSITIONS[sector]) {
    marketQuery = marketQuery.in('players.position', SECTOR_POSITIONS[sector])
  }

  if (country !== 'ALL') {
    marketQuery = marketQuery.eq('clubs.countries.code', country)
  }
  if (clubQ) {
    marketQuery = marketQuery.ilike('clubs.name', `%${clubQ}%`)
  }
  if (q) {
    marketQuery = marketQuery.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,full_name.ilike.%${q}%`, {
      referencedTable: 'players',
    })
  }
  if (affordable && financeBalance > 0) {
    const capEur = (save as any).market_mode === 'ACCESSIBLE' ? Math.round(financeBalance / 0.8) : financeBalance
    marketQuery = marketQuery.lte('players.value', capEur)
  }
  if (expiring) {
    const sixMonthsLimit = addDaysISO((save as any).current_date || '2026-01-01', 183)
    marketQuery = marketQuery.lte('players.contract_until', sixMonthsLimit)
  }

  // Ordenação selecionada pelo usuário
  if (sort === 'val_asc') {
    marketQuery = marketQuery.order('value', { referencedTable: 'players', ascending: true })
  } else if (sort === 'val_desc') {
    marketQuery = marketQuery.order('value', { referencedTable: 'players', ascending: false })
  } else if (sort === 'age_asc') {
    marketQuery = marketQuery.order('age', { referencedTable: 'players', ascending: true })
  } else if (sort === 'pot_desc') {
    marketQuery = marketQuery.order('potential', { referencedTable: 'players', ascending: false })
  } else {
    marketQuery = marketQuery.order('current_overall', { ascending: false })
  }

  const [
    { data: availablePlayers, count: totalCount },
    { data: incomingOffers },
    { data: mySquad },
  ] = await Promise.all([
    marketQuery.range(from, to),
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

  const windowStatus = getTransferWindowStatus(userCountryCode, (save as any).current_date || '2026-01-01')

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6 space-y-6">
      {/* Banner Oficial da Janela de Transferência + Deadline Day */}
      <div
        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
          windowStatus.isDeadlineDay
            ? 'border-amber-500/60 bg-amber-500/15 text-amber-200 animate-pulse'
            : windowStatus.isOpen
            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
            : 'border-slate-500/35 bg-slate-800/40 text-slate-300'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
              windowStatus.isDeadlineDay
                ? 'bg-amber-400'
                : windowStatus.isOpen
                ? 'bg-emerald-400'
                : 'bg-slate-400'
            }`}
          />
          <div>
            <span className="font-black uppercase tracking-wider">
              {windowStatus.isDeadlineDay
                ? `DEADLINE DAY — ÚLTIMAS HORAS (${windowStatus.countryName})`
                : windowStatus.isOpen
                ? `JANELA ABERTA · ${windowStatus.windowName} (${windowStatus.countryName})`
                : `JANELA FECHADA (${windowStatus.countryName})`}
            </span>
            <p className="text-[11px] opacity-85 mt-0.5">
              {windowStatus.isOpen
                ? `Encerra em ${windowStatus.closeDateFormatted} (faltam ${windowStatus.daysRemaining} dia(s)). Compras, empréstimos, multas e cláusulas liberados.`
                : `Próxima abertura (${windowStatus.windowName}) em ${windowStatus.nextOpenDateFormatted}. Pré-contratos gratuitos (Lei Bosman € 0) continuam liberados!`}
            </p>
          </div>
        </div>
      </div>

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
        currentDate={(save as any).current_date || '2026-01-01'}
        financeBalance={financeBalance}
        marketMode={(save as any).market_mode || 'REALISTIC'}
        userCurrency={userCurrency}
        filters={{
          q,
          club: clubQ,
          sector,
          pos,
          country,
          minOvr,
          maxOvr,
          minAge,
          maxAge,
          affordable,
          expiring,
          sort,
          page,
        }}
        totalCount={totalCount || 0}
        pageSize={PAGE_SIZE}
      />
    </main>
  )
}
