/**
 * Motor Realista de Bilheteria de Jogos em Casa + Penhora/Abatimento Automático de Dívidas.
 *
 * Quando o clube do usuário joga em casa:
 *  - Calcula público pagante real (capacidade do estádio × ocupação; Clássicos/Mata-Mata lotam 95–99%)
 *  - Calcula renda bruta conforme política de ingressos (POPULAR / STANDARD / PREMIUM)
 *  - Se o clube tiver dívida ativa no Onze Capital Bank, 60% da bilheteria abate a dívida automaticamente
 *    (podendo inclusive quitar o empréstimo e encerrar o Transfer Ban!), e 40% vão para o caixa.
 *  - Se não houver dívida, 100% da bilheteria entra direto no caixa do clube!
 */

import { getDerbyName } from '@/lib/constants/rivalries'

export async function processHomeMatchGateRevenue(params: {
  supabase: any
  saveId: string
  userClubId: string
  homeClubName: string
  awayClubName: string
  matchDate: string
  isKnockout?: boolean
}): Promise<{ gateEur: number; debtPaidEur: number; netToCashEur: number; spectators: number }> {
  const { supabase, saveId, userClubId, homeClubName, awayClubName, matchDate, isKnockout } = params

  const [{ data: clubState }, { data: activeLoans }] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('finance_balance, stadium_capacity, ticket_tier')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .single(),
    supabase
      .from('save_bank_loans')
      .select('id, remaining_due_eur')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .eq('status', 'ACTIVE')
      .order('due_date', { ascending: true }),
  ])

  if (!clubState) {
    return { gateEur: 0, debtPaidEur: 0, netToCashEur: 0, spectators: 0 }
  }

  const capacity = Math.max(5000, Number(clubState.stadium_capacity || 25000))
  const derbyName = getDerbyName(homeClubName, awayClubName)
  const tier = String((clubState as any).ticket_tier || 'STANDARD').toUpperCase()

  const ticketPriceEur = tier === 'PREMIUM' ? 38 : tier === 'POPULAR' ? 16 : 26
  const baseFill = derbyName ? 0.96 : isKnockout ? 0.92 : tier === 'POPULAR' ? 0.86 : tier === 'PREMIUM' ? 0.68 : 0.78
  const variance = (Math.random() * 0.06) - 0.02
  const fillPct = Math.max(0.45, Math.min(0.99, baseFill + variance))
  const spectators = Math.round(capacity * fillPct)
  const gateEur = Math.max(25_000, Math.round((spectators * ticketPriceEur) / 1000) * 1000)

  let debtPaidEur = 0
  const loans = (activeLoans || []) as { id: string; remaining_due_eur: number }[]
  const ops: PromiseLike<unknown>[] = []

  if (loans.length > 0) {
    // 60% da renda do jogo em casa é destinada automaticamente para abater dívidas bancárias!
    const targetDebtCut = Math.round(gateEur * 0.6)
    let remainingToApply = targetDebtCut
    let allPaid = true

    for (const loan of loans) {
      const due = Math.max(0, Number(loan.remaining_due_eur || 0))
      if (due <= 0 || remainingToApply <= 0) {
        if (due > 0) allPaid = false
        continue
      }
      const pay = Math.min(due, remainingToApply)
      const nextDue = due - pay
      remainingToApply -= pay
      debtPaidEur += pay
      if (nextDue > 0) allPaid = false

      ops.push(
        supabase
          .from('save_bank_loans')
          .update({
            remaining_due_eur: nextDue,
            status: nextDue <= 0 ? 'PAID' : 'ACTIVE',
          })
          .eq('id', loan.id)
      )
    }

    if (allPaid && debtPaidEur > 0) {
      // Quitar todas as dívidas derruba o Transfer Ban automaticamente!
      ops.push(
        supabase
          .from('save_clubs')
          .update({ transfer_ban_level: 0 })
          .eq('save_id', saveId)
          .eq('club_id', userClubId)
      )
    }
  }

  const netToCashEur = gateEur - debtPaidEur
  const nextBalance = Number(clubState.finance_balance || 0) + netToCashEur

  ops.push(
    supabase
      .from('save_clubs')
      .update({ finance_balance: nextBalance })
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
    supabase.from('save_finances_ledger').insert({
      save_id: saveId,
      club_id: userClubId,
      entry_date: matchDate,
      category: 'TICKETS',
      amount: netToCashEur,
      description: derbyName
        ? `Bilheteria (${derbyName} · ${spectators.toLocaleString('pt-BR')} pagantes)${
            debtPaidEur > 0 ? ` — 60% retido p/ abater dívida bancária` : ''
          }`
        : `Bilheteria em Casa: ${homeClubName} × ${awayClubName} (${spectators.toLocaleString('pt-BR')} pagantes)${
            debtPaidEur > 0 ? ` — 60% retido p/ abater dívida` : ''
          }`,
    })
  )

  await Promise.all(ops)
  return { gateEur, debtPaidEur, netToCashEur, spectators }
}
