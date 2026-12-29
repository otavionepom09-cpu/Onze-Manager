import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { getClubCurrency } from '@/lib/formatters'
import { ManagerPhone, type PhoneMessage } from './ManagerPhone'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function MessagesPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, current_season, managers!inner(name, club_id, reputation, clubs(name, short_name, countries(code)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const clubObj: any = unwrapOne(manager.clubs)
  const countryCode = unwrapOne(clubObj?.countries)?.code
  const userCurrency = getClubCurrency(countryCode)

  const [{ data: pendingOffers }, { data: newsRows }, { data: clubState }] = await Promise.all([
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
      .from('save_news_events')
      .select('id, event_date, category, title, body')
      .eq('save_id', saveId)
      .order('created_at', { ascending: false })
      .limit(35),
    supabase
      .from('save_clubs')
      .select('board_confidence, fan_confidence, transfer_ban_level, unpaid_wage_months')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .maybeSingle(),
  ])

  const messages: PhoneMessage[] = []

  // 1. Propostas pelos seus jogadores (prioridade máxima!)
  for (const o of (pendingOffers || []) as any[]) {
    const p = unwrapOne(o.players) as any
    const buyer = unwrapOne(o.buyer_club) as any
    const buyerCountry = unwrapOne(buyer?.countries) as any
    messages.push({
      id: `offer-${o.id}`,
      channel: 'PLAYER_OFFER',
      sender: buyer?.name || 'Clube Interessado',
      senderRole: 'Proposta Oficial por Jogador',
      date: o.offer_date || save.current_date,
      title: `Proposta por ${p?.first_name || ''} ${p?.last_name || ''} (OVR ${p?.overall || '?'})`,
      body: `O ${buyer?.name || 'clube'}${buyerCountry?.name ? ` (${buyerCountry.name})` : ''} enviou uma oferta oficial pelo seu atleta. Acesse o Mercado para aceitar ou recusar.`,
      offerAmountEur: Number(o.offer_amount || 0),
      offerCurrency: getClubCurrency(buyerCountry?.code),
      actionHref: `/play/${saveId}/market`,
      actionLabel: 'Responder no Mercado',
      urgent: true,
    })
  }

  // 2. Alertas críticos da Diretoria / Finanças
  if (Number((clubState as any)?.transfer_ban_level || 0) > 0) {
    messages.push({
      id: 'alert-ban',
      channel: 'BOARD',
      sender: 'Presidente do Clube',
      senderRole: 'Diretoria Executiva',
      date: save.current_date,
      title: `URGENTE: Transfer Ban Nível ${(clubState as any).transfer_ban_level} ativo`,
      body: 'Nossa dívida com o Onze Capital Bank gerou punição da federação. Precisamos quitar o débito em Finanças o quanto antes.',
      actionHref: `/play/${saveId}/finances`,
      actionLabel: 'Abrir Finanças',
      urgent: true,
    })
  }

  if (Number((clubState as any)?.unpaid_wage_months || 0) > 0) {
    messages.push({
      id: 'alert-wages',
      channel: 'BOARD',
      sender: 'Capitão do Elenco',
      senderRole: 'Vestiário',
      date: save.current_date,
      title: `Salários em atraso (${(clubState as any).unpaid_wage_months} mês/meses)`,
      body: 'Professor, o grupo está preocupado com o atraso salarial. Se completar 3 meses, atletas podem acionar a Justiça.',
      actionHref: `/play/${saveId}/finances`,
      actionLabel: 'Quitar Salários',
      urgent: true,
    })
  }

  // 3. Eventos recentes do universo (candidaturas de emprego, diretoria, mercado, imprensa)
  for (const n of (newsRows || []) as any[]) {
    const cat = String(n.category || '').toUpperCase()
    let channel: PhoneMessage['channel'] = 'NEWS'
    let sender = 'Assessoria de Imprensa'
    let senderRole = 'Notícias do Clube'
    let actionHref: string | undefined
    let actionLabel: string | undefined

    if (cat === 'CAREER') {
      channel = 'JOB'
      sender = 'Agente / Mercado de Técnicos'
      senderRole = 'Carreira & Emprego'
      actionHref = `/play/${saveId}/jobs`
      actionLabel: 'Ver Mercado de Técnicos'
    } else if (cat === 'BOARD' || cat === 'FINANCE') {
      channel = 'BOARD'
      sender = cat === 'FINANCE' ? 'Departamento Financeiro' : 'Diretoria do Clube'
      senderRole = 'Mensagem Interna'
      actionHref = cat === 'FINANCE' ? `/play/${saveId}/finances` : undefined
      actionLabel = cat === 'FINANCE' ? 'Abrir Finanças' : undefined
    } else if (cat === 'TRANSFER') {
      channel = 'PLAYER_OFFER'
      sender = 'Departamento de Futebol'
      senderRole = 'Mercado da Bola'
      actionHref = `/play/${saveId}/market`
      actionLabel: 'Ir ao Mercado'
    }

    messages.push({
      id: `news-${n.id}`,
      channel,
      sender,
      senderRole,
      date: n.event_date || save.current_date,
      title: n.title,
      body: n.body,
      actionHref,
      actionLabel,
    })
  }

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6">
      <ManagerPhone
        saveId={saveId}
        managerName={manager.name}
        clubName={clubObj?.name || 'Seu Clube'}
        currentDate={save.current_date || '2026-01-01'}
        userCurrency={userCurrency}
        messages={messages}
      />
    </main>
  )
}
