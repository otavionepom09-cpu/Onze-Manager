'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { buyPlayerSchema, uuidSchema } from '@/lib/validation/schemas'
import { addDaysISO, formatDateBR } from '@/lib/formatters'
import { getTransferWindowStatus } from '@/lib/constants/transferWindows'
import { z } from 'zod'

/**
 * Executa a compra direta do jogador via RPC atômica `transfer_player`.
 */
export async function buyPlayer(saveId: string, playerId: string) {
  const parsed = buyPlayerSchema.safeParse({ saveId, playerId })
  if (!parsed.success) {
    return { error: 'Dados da transferência inválidos.' }
  }

  const { supabase } = await requireAuthenticatedUser()

  const { data, error } = await supabase.rpc('transfer_player', {
    p_save_id: parsed.data.saveId,
    p_player_id: parsed.data.playerId,
  })

  if (error) {
    console.error('transfer_player RPC error:', error)
    return { error: 'Não foi possível concluir a negociação.' }
  }

  if (data?.error) {
    return { error: data.error as string }
  }

  revalidatePath(`/play/${parsed.data.saveId}`, 'layout')
  return { success: true, price: data?.price as number | undefined }
}

const negotiateSchema = z.object({
  saveId: uuidSchema,
  playerId: uuidSchema,
  offerEur: z.number().int().positive(),
  sellOnPct: z.number().int().min(0).max(25).optional(),
})

export type NegotiateResult =
  | { status: 'ACCEPTED'; finalPriceEur: number; message: string }
  | { status: 'COUNTER'; counterOfferEur: number; message: string }
  | { status: 'REJECTED'; message: string }
  | { status: 'ERROR'; message: string }

/**
 * Negociação interativa com avaliação da IA (clube vendedor + modo realista/facilitado + cláusula de revenda + janela oficial).
 */
export async function negotiateTransfer(
  saveId: string,
  playerId: string,
  offerEur: number,
  sellOnPct = 0
): Promise<NegotiateResult> {
  const parsed = negotiateSchema.safeParse({ saveId, playerId, offerEur, sellOnPct })
  if (!parsed.success) {
    return { status: 'ERROR', message: 'Proposta inválida.' }
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsed.data.saveId, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id, clubs(countries(code))')
    .eq('save_id', save.id)
    .single()

  if (!manager?.club_id) {
    return { status: 'ERROR', message: 'Clube do treinador não encontrado.' }
  }

  const clubObj: any = Array.isArray((manager as any).clubs) ? (manager as any).clubs[0] : (manager as any).clubs
  const countryObj: any = Array.isArray(clubObj?.countries) ? clubObj.countries[0] : clubObj?.countries
  const winStatus = getTransferWindowStatus(countryObj?.code, save.current_date || '2026-01-01')
  if (!winStatus.isOpen) {
    return {
      status: 'ERROR',
      message: `JANELA DE TRANSFERÊNCIA FECHADA (${winStatus.countryName}). A próxima janela (${winStatus.windowName}) abre em ${winStatus.nextOpenDateFormatted}. Enquanto isso, você pode assinar Pré-Contratos gratuitos (Lei Bosman)!`,
    }
  }

  const [{ data: sp }, { data: buyerClub }] = await Promise.all([
    supabase
      .from('save_players')
      .select('club_id, current_overall, players(first_name, last_name, age, potential, value)')
      .eq('save_id', save.id)
      .eq('player_id', parsed.data.playerId)
      .single(),
    supabase
      .from('save_clubs')
      .select('finance_balance, transfer_ban_level')
      .eq('save_id', save.id)
      .eq('club_id', manager.club_id)
      .single(),
  ])

  if (!sp || !buyerClub) {
    return { status: 'ERROR', message: 'Atleta ou clube não encontrado.' }
  }

  if (Number((buyerClub as any).transfer_ban_level || 0) >= 1) {
    return {
      status: 'ERROR',
      message: `TRANSFER BAN ATIVO (Nível ${(buyerClub as any).transfer_ban_level}): seu clube está proibido de contratar jogadores até quitar a dívida com o Onze Capital Bank em Finanças.`,
    }
  }

  if (sp.club_id === manager.club_id) {
    return { status: 'ERROR', message: 'Este jogador já pertence ao seu clube.' }
  }

  const pInfo: any = Array.isArray(sp.players) ? sp.players[0] : sp.players
  const baseValue = Number(pInfo?.value || 1000000)
  const isAccessible = save.market_mode === 'ACCESSIBLE'
  const age = Number(pInfo?.age || 25)
  const potential = Number(pInfo?.potential || sp.current_overall || 70)
  const youthPremium = age <= 22 && potential >= 80 ? 1.12 : 1.0

  // Valor mínimo aceitável pela IA (cláusula de % de revenda futura reduz o preço à vista)
  const clausePct = parsed.data.sellOnPct || 0
  const sellOnDiscount = 1 - Math.min(0.2, clausePct * 0.008) // ex: 20% revenda = -16% no preço à vista
  const minAcceptable = Math.round(baseValue * youthPremium * (isAccessible ? 0.78 : 0.96) * sellOnDiscount)
  const counterTarget = Math.round(baseValue * youthPremium * (isAccessible ? 0.85 : 1.06) * sellOnDiscount)

  if (Number(buyerClub.finance_balance) < parsed.data.offerEur) {
    return { status: 'ERROR', message: 'Saldo insuficiente em caixa para esta proposta.' }
  }

  if (parsed.data.offerEur < Math.round(minAcceptable * 0.72)) {
    return {
      status: 'REJECTED',
      message: 'A diretoria adversária considerou a proposta muito abaixo do valor de mercado e encerrou a conversa.',
    }
  }

  if (parsed.data.offerEur < minAcceptable) {
    return {
      status: 'COUNTER',
      counterOfferEur: counterTarget,
      message: `O clube recusou sua oferta inicial, mas aceita liberar ${pInfo?.first_name} ${pInfo?.last_name} mediante contraproposta.`,
    }
  }

  // Proposta aceita! Efetiva transferência + finanças + extrato
  const finalPrice = parsed.data.offerEur
  const sellerClubId = sp.club_id
  const playerName = `${pInfo?.first_name || ''} ${pInfo?.last_name || ''}`.trim()

  const [clubRes, playerRes, ledgerRes] = await Promise.all([
    supabase
      .from('save_clubs')
      .update({ finance_balance: Number(buyerClub.finance_balance) - finalPrice })
      .eq('save_id', save.id)
      .eq('club_id', manager.club_id),
    supabase
      .from('save_players')
      .update({ club_id: manager.club_id, squad_status: 'RESERVE' })
      .eq('save_id', save.id)
      .eq('player_id', parsed.data.playerId),
    supabase.from('save_finances_ledger').insert({
      save_id: save.id,
      club_id: manager.club_id,
      entry_date: save.current_date,
      category: 'TRANSFERS',
      amount: -finalPrice,
      description: `Contratação negociada: ${playerName}${clausePct > 0 ? ` (+${clausePct}% de mais-valia em revenda)` : ''}`,
    }),
    supabase.from('save_news_events').insert({
      save_id: save.id,
      event_date: save.current_date,
      category: 'TRANSFER',
      title: `Reforço anunciado: ${playerName}`,
      body: `Negociação concluída com sucesso! ${playerName} agora integra o seu elenco.${clausePct > 0 ? ` O acordo inclui ${clausePct}% de cláusula de revenda futura.` : ''}`,
    }),
  ])

  if (clubRes.error || playerRes.error) {
    console.error('negotiateTransfer update error:', clubRes.error || playerRes.error)
    return {
      status: 'ERROR',
      message: `Erro ao registrar transferência: ${(clubRes.error || playerRes.error)?.message || 'tente novamente.'}`,
    }
  }
  if (ledgerRes.error) {
    console.error('negotiateTransfer ledger warning:', ledgerRes.error)
  }

  if (sellerClubId) {
    const { data: sellerClub } = await supabase
      .from('save_clubs')
      .select('finance_balance')
      .eq('save_id', save.id)
      .eq('club_id', sellerClubId)
      .maybeSingle()

    if (sellerClub) {
      await supabase
        .from('save_clubs')
        .update({ finance_balance: Number(sellerClub.finance_balance) + finalPrice })
        .eq('save_id', save.id)
        .eq('club_id', sellerClubId)
    }
  }

  revalidatePath(`/play/${save.id}`, 'layout')

  return {
    status: 'ACCEPTED',
    finalPriceEur: finalPrice,
    message: `Acordo fechado! ${playerName} foi contratado com sucesso.`,
  }
}

/**
 * Vende um jogador do seu elenco para um clube da IA interessado (85% do valor de mercado).
 */
export async function sellPlayer(saveId: string, playerId: string) {
  const parsed = buyPlayerSchema.safeParse({ saveId, playerId })
  if (!parsed.success) {
    return { error: 'Dados inválidos.' }
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsed.data.saveId, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id')
    .eq('save_id', save.id)
    .single()

  if (!manager?.club_id) return { error: 'Clube não encontrado.' }

  const [{ data: squadCountRows }, { data: sp }, { data: clubState }, { data: buyers }] =
    await Promise.all([
      supabase
        .from('save_players')
        .select('player_id')
        .eq('save_id', save.id)
        .eq('club_id', manager.club_id),
      supabase
        .from('save_players')
        .select('player_id, players(first_name, last_name, value)')
        .eq('save_id', save.id)
        .eq('club_id', manager.club_id)
        .eq('player_id', parsed.data.playerId)
        .single(),
      supabase
        .from('save_clubs')
        .select('finance_balance, transfer_ban_level')
        .eq('save_id', save.id)
        .eq('club_id', manager.club_id)
        .single(),
      supabase
        .from('save_clubs')
        .select('club_id, finance_balance, clubs(name)')
        .eq('save_id', save.id)
        .neq('club_id', manager.club_id)
        .order('finance_balance', { ascending: false })
        .limit(15),
    ])

  if (Number((clubState as any)?.transfer_ban_level || 0) >= 2) {
    return {
      error: `TRANSFER BAN TOTAL (Nível ${(clubState as any).transfer_ban_level}): seu clube está proibido de contratar, inscrever e vender jogadores até quitar a dívida bancária em Finanças.`,
    }
  }

  if ((squadCountRows?.length || 0) <= 14) {
    return { error: 'Você precisa manter pelo menos 14 jogadores no elenco.' }
  }

  if (!sp || !clubState || !buyers || buyers.length === 0) {
    return { error: 'Não há clubes interessados disponíveis no momento.' }
  }

  const pInfo: any = Array.isArray(sp.players) ? sp.players[0] : sp.players
  const salePrice = Math.max(50000, Math.round(Number(pInfo?.value || 500000) * 0.85))
  const buyer: any = buyers[Math.floor(Math.random() * buyers.length)]
  const buyerMeta = Array.isArray(buyer.clubs) ? buyer.clubs[0] : buyer.clubs
  const playerName = `${pInfo?.first_name || ''} ${pInfo?.last_name || ''}`.trim()

  await Promise.all([
    supabase
      .from('save_clubs')
      .update({ finance_balance: Number(clubState.finance_balance) + salePrice })
      .eq('save_id', save.id)
      .eq('club_id', manager.club_id),
    supabase
      .from('save_players')
      .update({ club_id: buyer.club_id, squad_status: 'RESERVE' })
      .eq('save_id', save.id)
      .eq('player_id', parsed.data.playerId),
    supabase.from('save_finances_ledger').insert({
      save_id: save.id,
      club_id: manager.club_id,
      entry_date: save.current_date,
      category: 'TRANSFERS',
      amount: salePrice,
      description: `Venda para ${buyerMeta?.name || 'Clube IA'}: ${playerName}`,
    }),
  ])

  revalidatePath(`/play/${save.id}`, 'layout')
  return { success: true, buyerName: buyerMeta?.name || 'Clube IA', salePrice }
}

export async function respondOffer(saveId: string, offerId: string, accept: boolean) {
  try {
    const parsedSave = buyPlayerSchema.shape.saveId.safeParse(saveId)
    const parsedOffer = buyPlayerSchema.shape.playerId.safeParse(offerId)
    if (!parsedSave.success || !parsedOffer.success) {
      return { error: 'Dados da proposta inválidos.' }
    }

    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, parsedSave.data, user.id)

    const { data: offer, error: offerErr } = await supabase
      .from('save_transfer_offers')
      .select('id, player_id, buyer_club_id, seller_club_id, offer_amount, status')
      .eq('id', parsedOffer.data)
      .eq('save_id', save.id)
      .maybeSingle()

    if (offerErr || !offer) {
      return { error: 'Proposta não encontrada.' }
    }
    if (offer.status !== 'PENDING') {
      return { error: 'Esta proposta já foi respondida.' }
    }

    if (!accept) {
      const { error: rejErr } = await supabase
        .from('save_transfer_offers')
        .update({ status: 'REJECTED' })
        .eq('id', offer.id)
        .eq('save_id', save.id)
      if (rejErr) return { error: 'Erro ao recusar a proposta.' }
      revalidatePath(`/play/${save.id}`, 'layout')
      return { success: true }
    }

    const [{ data: squadRows }, { data: sellerClub }, { data: buyerClub }, { data: playerRow }, { data: buyerMeta }] =
      await Promise.all([
        supabase
          .from('save_players')
          .select('player_id')
          .eq('save_id', save.id)
          .eq('club_id', offer.seller_club_id),
        supabase
          .from('save_clubs')
          .select('finance_balance, transfer_ban_level')
          .eq('save_id', save.id)
          .eq('club_id', offer.seller_club_id)
          .maybeSingle(),
        supabase
          .from('save_clubs')
          .select('finance_balance')
          .eq('save_id', save.id)
          .eq('club_id', offer.buyer_club_id)
          .maybeSingle(),
        supabase
          .from('players')
          .select('first_name, last_name')
          .eq('id', offer.player_id)
          .maybeSingle(),
        supabase
          .from('clubs')
          .select('name')
          .eq('id', offer.buyer_club_id)
          .maybeSingle(),
      ])

    if (Number((sellerClub as any)?.transfer_ban_level || 0) >= 2) {
      return {
        error: 'TRANSFER BAN TOTAL ativo: seu clube está impedido de concluir vendas até regularizar a dívida em Finanças.',
      }
    }

    if ((squadRows?.length || 0) <= 14) {
      return { error: 'Você precisa manter pelo menos 14 jogadores no elenco antes de vender este atleta.' }
    }

    const amount = Number(offer.offer_amount || 0)
    const playerName = playerRow
      ? `${playerRow.first_name || ''} ${playerRow.last_name || ''}`.trim()
      : 'Atleta'
    const buyerName = buyerMeta?.name || 'Clube Comprador'

    const [playerMoveRes, sellerCashRes, offerStatusRes] = await Promise.all([
      supabase
        .from('save_players')
        .update({ club_id: offer.buyer_club_id, squad_status: 'RESERVE' })
        .eq('save_id', save.id)
        .eq('player_id', offer.player_id),
      supabase
        .from('save_clubs')
        .update({ finance_balance: Number(sellerClub?.finance_balance || 0) + amount })
        .eq('save_id', save.id)
        .eq('club_id', offer.seller_club_id),
      supabase
        .from('save_transfer_offers')
        .update({ status: 'ACCEPTED' })
        .eq('id', offer.id)
        .eq('save_id', save.id),
    ])

    if (playerMoveRes.error || sellerCashRes.error || offerStatusRes.error) {
      console.error('respondOffer write error:', playerMoveRes.error || sellerCashRes.error || offerStatusRes.error)
      return {
        error: `Não foi possível concluir a transferência: ${(playerMoveRes.error || sellerCashRes.error || offerStatusRes.error)?.message || 'tente novamente.'}`,
      }
    }

    const followUps: PromiseLike<unknown>[] = [
      supabase.from('save_finances_ledger').insert({
        save_id: save.id,
        club_id: offer.seller_club_id,
        entry_date: save.current_date,
        category: 'TRANSFERS',
        amount,
        description: `Venda aceita para ${buyerName}: ${playerName}`,
      }),
      supabase.from('save_news_events').insert({
        save_id: save.id,
        event_date: save.current_date,
        category: 'TRANSFER',
        title: `Venda concluída: ${playerName} acerta com ${buyerName}`,
        body: `Proposta oficial aceita! ${playerName} foi negociado com o ${buyerName} e o valor já entrou no caixa do clube.`,
      }),
    ]

    if (buyerClub) {
      followUps.push(
        supabase
          .from('save_clubs')
          .update({ finance_balance: Number(buyerClub.finance_balance || 0) - amount })
          .eq('save_id', save.id)
          .eq('club_id', offer.buyer_club_id)
      )
    }

    await Promise.all(followUps)
    revalidatePath(`/play/${save.id}`, 'layout')
    return { success: true }
  } catch (err: any) {
    console.error('respondOffer unexpected error:', err)
    return { error: err?.message || 'Não foi possível responder à proposta.' }
  }
}

export async function acquirePlayerDealAction(
  saveId: string,
  playerId: string,
  dealType: 'LOAN' | 'LOAN_WITH_OPTION' | 'PRE_CONTRACT'
) {
  try {
    const parsed = buyPlayerSchema.safeParse({ saveId, playerId })
    if (!parsed.success) return { error: 'Dados inválidos.' }
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, parsed.data.saveId, user.id)

    const { data: mgr } = await supabase
      .from('managers')
      .select('club_id, clubs(name, countries(code))')
      .eq('save_id', parsed.data.saveId)
      .maybeSingle()

    if (!mgr?.club_id) return { error: 'Clube do treinador não encontrado.' }

    const { data: sc } = await supabase
      .from('save_clubs')
      .select('finance_balance, transfer_ban_level')
      .eq('save_id', parsed.data.saveId)
      .eq('club_id', mgr.club_id)
      .maybeSingle()

    if (Number((sc as any)?.transfer_ban_level || 0) >= 1) {
      return {
        error: `TRANSFER BAN ATIVO (Nível ${(sc as any).transfer_ban_level}): proibido contratar ou emprestar jogadores até quitar a dívida com o Onze Capital Bank.`,
      }
    }

    // Valida janela aberta para empréstimos (Pré-contrato Lei Bosman é permitido o ano todo!)
    if (dealType !== 'PRE_CONTRACT') {
      const clubObj: any = Array.isArray((mgr as any).clubs) ? (mgr as any).clubs[0] : (mgr as any).clubs
      const countryObj: any = Array.isArray(clubObj?.countries) ? clubObj.countries[0] : clubObj?.countries
      const winStatus = getTransferWindowStatus(countryObj?.code, save.current_date || '2026-01-01')
      if (!winStatus.isOpen) {
        return {
          error: `Janela de transferência fechada (${winStatus.countryName}). Próxima abertura em ${winStatus.nextOpenDateFormatted}. Pré-contratos (Lei Bosman) continuam liberados!`,
        }
      }
    }

    if (dealType === 'LOAN' || dealType === 'LOAN_WITH_OPTION') {
      const { data: sp } = await supabase
        .from('save_players')
        .select('player_id, club_id, players(first_name, last_name, value), clubs!club_id(name)')
        .eq('save_id', save.id)
        .eq('player_id', parsed.data.playerId)
        .maybeSingle()

      if (!sp) return { error: 'Jogador não encontrado.' }
      if (sp.club_id === mgr.club_id) return { error: 'Este jogador já pertence ao seu elenco.' }

      const pInfo: any = Array.isArray(sp.players) ? sp.players[0] : sp.players
      const oldClub: any = Array.isArray(sp.clubs) ? sp.clubs[0] : sp.clubs
      const baseVal = Number(pInfo?.value || 1_000_000)
      const loanFee = Math.max(50_000, Math.round(baseVal * 0.12))
      const buyOptionEur = Math.max(250_000, Math.round(baseVal * 0.9))
      const balance = Number((sc as any)?.finance_balance || 0)

      if (balance < loanFee) {
        return { error: 'Saldo insuficiente para pagar a taxa de empréstimo.' }
      }

      const playerName = `${pInfo?.first_name || ''} ${pInfo?.last_name || ''}`.trim()
      const [cashRes, moveRes] = await Promise.all([
        supabase
          .from('save_clubs')
          .update({ finance_balance: balance - loanFee })
          .eq('save_id', save.id)
          .eq('club_id', mgr.club_id),
        supabase
          .from('save_players')
          .update({ club_id: mgr.club_id, squad_status: 'RESERVE', morale: 92 })
          .eq('save_id', save.id)
          .eq('player_id', parsed.data.playerId),
      ])

      if (cashRes.error || moveRes.error) {
        return {
          error: `Erro ao registrar empréstimo: ${(cashRes.error || moveRes.error)?.message || 'tente novamente.'}`,
        }
      }

      await Promise.all([
        supabase.from('save_finances_ledger').insert({
          save_id: save.id,
          club_id: mgr.club_id,
          entry_date: save.current_date,
          category: 'TRANSFERS',
          amount: -loanFee,
          description: `Empréstimo c/ Opção de Compra (€ ${(buyOptionEur / 1_000_000).toFixed(1)}M): ${playerName} (ex-${oldClub?.name || 'Clube'})`,
        }),
        supabase.from('save_news_events').insert({
          save_id: save.id,
          event_date: save.current_date,
          category: 'TRANSFER',
          title: `Empréstimo com Opção de Compra: ${playerName}`,
          body: `${playerName} chega por empréstimo vindo do ${oldClub?.name || 'clube anterior'} com cláusula de opção de compra fixada em € ${(buyOptionEur / 1_000_000).toFixed(1)} milhões.`,
        }),
      ])

      revalidatePath(`/play/${save.id}`, 'layout')
      return { success: true, playerName, fee: loanFee }
    }

    // LEI BOSMAN (FIFA): Pré-contrato GRATUITO (€ 0) direto com o jogador nos últimos 6 meses de contrato!
    // Ao receber a investida, o clube atual faz automaticamente uma contraproposta de renovação —
    // o jogador decide entre aceitar a renovação ou fechar com você (maioria das vezes fecha com você!).
    if (dealType === 'PRE_CONTRACT') {
      const [{ data: sp }, { data: myClubMeta }] = await Promise.all([
        supabase
          .from('save_players')
          .select('player_id, club_id, current_overall, players(first_name, last_name, overall, contract_until), clubs!club_id(name, reputation)')
          .eq('save_id', save.id)
          .eq('player_id', parsed.data.playerId)
          .maybeSingle(),
        supabase
          .from('clubs')
          .select('name, reputation')
          .eq('id', mgr.club_id)
          .maybeSingle(),
      ])

      if (!sp) return { error: 'Jogador não encontrado nesta carreira.' }
      if (sp.club_id === mgr.club_id) return { error: 'Este jogador já pertence ao seu elenco.' }

      const pInfo: any = Array.isArray(sp.players) ? sp.players[0] : sp.players
      const oldClub: any = Array.isArray(sp.clubs) ? sp.clubs[0] : sp.clubs
      const myClubName = myClubMeta?.name || 'seu clube'
      const oldClubName = oldClub?.name || 'clube atual'
      const contractUntil: string | null = pInfo?.contract_until || null
      const sixMonthsLimit = addDaysISO(save.current_date || '2026-01-01', 183)

      if (!contractUntil || contractUntil > sixMonthsLimit) {
        return {
          error: `Pela regra da FIFA (Lei Bosman), o pré-contrato gratuito só é permitido nos últimos 6 meses do vínculo${
            contractUntil ? ` (contrato atual vai até ${formatDateBR(contractUntil)})` : ''
          }. Negocie diretamente com o clube atual!`,
        }
      }

      const playerName = `${pInfo?.first_name || ''} ${pInfo?.last_name || ''}`.trim()
      const myRep = Number(myClubMeta?.reputation || 70)
      const oldRep = Number(oldClub?.reputation || 70)
      const ovr = Number(sp.current_overall || pInfo?.overall || 75)

      // Clube atual reage oferecendo renovação; na maioria das vezes (72%–92%) o jogador escolhe seu projeto!
      const repDelta = (myRep - oldRep) * 0.008
      const starPenalty = ovr >= 84 && oldRep >= myRep ? -0.1 : 0
      const userWinChance = Math.max(0.62, Math.min(0.92, 0.78 + repDelta + starPenalty))

      if (Math.random() > userWinChance) {
        const renewedUntilYear = (save.current_season || 2026) + 3
        await Promise.all([
          supabase
            .from('save_players')
            .update({ morale: 92 })
            .eq('save_id', save.id)
            .eq('player_id', parsed.data.playerId),
          supabase.from('save_news_events').insert({
            save_id: save.id,
            event_date: save.current_date,
            category: 'TRANSFER',
            title: `Renovação de última hora: ${oldClubName} segura ${playerName}!`,
            body: `Ao saber da investida de pré-contrato do ${myClubName} pela Lei Bosman, a diretoria do ${oldClubName} agiu rápido e apresentou uma proposta de renovação até ${renewedUntilYear}. ${playerName} decidiu permanecer no clube atual.`,
          }),
        ])
        revalidatePath(`/play/${save.id}`, 'layout')
        return {
          error: `Ao saber da sua proposta, o ${oldClubName} correu e ofereceu renovação de contrato! ${playerName} ponderou as duas ofertas e decidiu renovar com o ${oldClubName} até ${renewedUntilYear}.`,
        }
      }

      await Promise.all([
        supabase
          .from('save_players')
          .update({ club_id: mgr.club_id, squad_status: 'RESERVE', morale: 95 })
          .eq('save_id', save.id)
          .eq('player_id', parsed.data.playerId),
        supabase.from('save_finances_ledger').insert({
          save_id: save.id,
          club_id: mgr.club_id,
          entry_date: save.current_date,
          category: 'TRANSFERS',
          amount: 0,
          description: `Pré-contrato gratuito (Lei Bosman): ${playerName} (ex-${oldClubName}) — Taxa € 0`,
        }),
        supabase.from('save_news_events').insert({
          save_id: save.id,
          event_date: save.current_date,
          category: 'TRANSFER',
          title: `Lei Bosman: ${playerName} recusa renovação do ${oldClubName} e assina de graça com o ${myClubName}!`,
          body: `Mesmo após o ${oldClubName} apresentar uma proposta de renovação de última hora para segurá-lo, ${playerName} escolheu o projeto do ${myClubName} e assinou pré-contrato gratuito (€ 0)!`,
        }),
      ])

      revalidatePath(`/play/${save.id}`, 'layout')
      return {
        success: true,
        playerName,
        fee: 0,
        note: `O ${oldClubName} ainda tentou segurá-lo com uma oferta de renovação, mas ${playerName} recusou e escolheu assinar de graça (€ 0) com o ${myClubName}!`,
      }
    }

    return { error: 'Modalidade de acordo inválida.' }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao concluir acordo.' }
  }
}

export async function triggerReleaseClauseAction(saveId: string, playerId: string) {
  try {
    const parsed = buyPlayerSchema.safeParse({ saveId, playerId })
    if (!parsed.success) return { error: 'Dados inválidos.' }
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, parsed.data.saveId, user.id)

    const { data: mgr } = await supabase
      .from('managers')
      .select('club_id, clubs(countries(code))')
      .eq('save_id', parsed.data.saveId)
      .maybeSingle()

    if (!mgr?.club_id) return { error: 'Clube do treinador não encontrado.' }

    const clubObj: any = Array.isArray((mgr as any)?.clubs) ? (mgr as any).clubs[0] : (mgr as any)?.clubs
    const countryObj: any = Array.isArray(clubObj?.countries) ? clubObj.countries[0] : clubObj?.countries
    const winStatus = getTransferWindowStatus(countryObj?.code, save.current_date || '2026-01-01')
    if (!winStatus.isOpen) {
      return {
        error: `Janela de transferência fechada (${winStatus.countryName}). Multas rescisórias só podem ser ativadas a partir de ${winStatus.nextOpenDateFormatted}.`,
      }
    }

    const [{ data: buyerClub }, { data: sp }] = await Promise.all([
      supabase
        .from('save_clubs')
        .select('finance_balance, transfer_ban_level')
        .eq('save_id', save.id)
        .eq('club_id', mgr.club_id)
        .maybeSingle(),
      supabase
        .from('save_players')
        .select('player_id, club_id, release_clause_eur, players(first_name, last_name, value)')
        .eq('save_id', save.id)
        .eq('player_id', parsed.data.playerId)
        .maybeSingle(),
    ])

    if (!buyerClub || !sp) return { error: 'Atleta ou clube não encontrado.' }
    if (Number((buyerClub as any).transfer_ban_level || 0) >= 1) {
      return {
        error: 'TRANSFER BAN ATIVO: proibido pagar multa rescisória até quitar dívidas bancárias em Finanças.',
      }
    }
    if (sp.club_id === mgr.club_id) {
      return { error: 'Este jogador já pertence ao seu elenco.' }
    }

    const pInfo: any = Array.isArray(sp.players) ? sp.players[0] : sp.players
    const baseVal = Number(pInfo?.value || 1_000_000)
    const clause = Number((sp as any).release_clause_eur || Math.round(baseVal * 1.45))
    const balance = Number(buyerClub.finance_balance || 0)

    if (balance < clause) {
      return { error: 'Saldo insuficiente para pagar a multa rescisória integral.' }
    }

    const playerName = `${pInfo?.first_name || ''} ${pInfo?.last_name || ''}`.trim()
    const [cashRes, moveRes] = await Promise.all([
      supabase
        .from('save_clubs')
        .update({ finance_balance: balance - clause })
        .eq('save_id', save.id)
        .eq('club_id', mgr.club_id),
      supabase
        .from('save_players')
        .update({
          club_id: mgr.club_id,
          squad_status: 'RESERVE',
          morale: 95,
          release_clause_eur: Math.round(clause * 1.6),
        })
        .eq('save_id', save.id)
        .eq('player_id', parsed.data.playerId),
    ])

    if (cashRes.error || moveRes.error) {
      return {
        error: `Erro ao pagar multa rescisória: ${(cashRes.error || moveRes.error)?.message || 'tente novamente.'}`,
      }
    }

    const followUps: PromiseLike<unknown>[] = [
      supabase.from('save_finances_ledger').insert({
        save_id: save.id,
        club_id: mgr.club_id,
        entry_date: save.current_date,
        category: 'TRANSFERS',
        amount: -clause,
        description: `Multa rescisória paga: ${playerName}`,
      }),
      supabase.from('save_news_events').insert({
        save_id: save.id,
        event_date: save.current_date,
        category: 'TRANSFER',
        title: `MULTA PAGA: ${playerName} é reforço imediato!`,
        body: `O clube depositou integralmente a cláusula de rescisão e contratou ${playerName} sem negociação!`,
      }),
    ]

    if (sp.club_id) {
      const { data: sellerClub } = await supabase
        .from('save_clubs')
        .select('finance_balance')
        .eq('save_id', save.id)
        .eq('club_id', sp.club_id)
        .maybeSingle()
      if (sellerClub) {
        followUps.push(
          supabase
            .from('save_clubs')
            .update({ finance_balance: Number(sellerClub.finance_balance || 0) + clause })
            .eq('save_id', save.id)
            .eq('club_id', sp.club_id)
        )
      }
    }

    await Promise.all(followUps)
    revalidatePath(`/play/${save.id}`, 'layout')
    return { success: true, playerName, clause }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao pagar multa rescisória.' }
  }
}
