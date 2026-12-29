'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'

export interface ClubOfferProposal {
  clubId: string
  clubName: string
  monthlySalaryEur: number
  titleBonusEur: number
  transferBudgetEur: number
  projectPitch: string
  objective: string
}

function buildOfferTerms(
  clubName: string,
  clubRep: number,
  clubBalance: number,
  leagueName: string
): ClubOfferProposal {
  // Salário mensal em EUR proporcional à reputação do clube
  const monthlySalaryEur = Math.max(8_000, Math.round(Math.pow(clubRep / 10, 2.15) * 1_100))
  const isLowerTier =
    leagueName.includes('Série B') ||
    leagueName.includes('Série C') ||
    leagueName.includes('Série D') ||
    leagueName.includes('Segunda') ||
    leagueName.includes('Championship') ||
    leagueName.includes('League One') ||
    leagueName.includes('League Two')

  // Clubes de divisão inferior compensam salário menor com bônus agressivos por acesso e autonomia!
  const titleBonusEur = isLowerTier
    ? Math.max(250_000, Math.round(monthlySalaryEur * 16))
    : Math.max(400_000, Math.round(monthlySalaryEur * 10))

  const transferBudgetEur = Math.max(500_000, Math.round(clubBalance * 0.45))

  const objective = isLowerTier
    ? `Acesso imediato na ${leagueName}`
    : clubRep >= 82
    ? `Título nacional e briga continental`
    : `Vaga em competições continentais`

  const projectPitch = isLowerTier
    ? `Salário base mais enxuto, porém com bônus milionário pelo acesso e carta branca total no departamento de futebol.`
    : clubRep >= 82
    ? `Projeto de elite com estrutura 5★, orçamento robusto e cobrança imediata por taças.`
    : `Clube em ascensão buscando estabilidade na elite, investimento na base e bônus por classificação.`

  return {
    clubId: '',
    clubName,
    monthlySalaryEur,
    titleBonusEur,
    transferBudgetEur,
    projectPitch,
    objective,
  }
}

/**
 * Envia candidatura/proposta do treinador para um clube.
 * A diretoria avalia reputação + confiança e pode RECUSAR ou APROVAR com termos oficiais.
 */
export async function applyForClubJob(
  saveId: string,
  targetClubId: string
): Promise<
  | { accepted: true; offer: ClubOfferProposal }
  | { accepted: false; reason: string }
> {
  const parsedSave = uuidSchema.safeParse(saveId)
  const parsedClub = uuidSchema.safeParse(targetClubId)
  if (!parsedSave.success || !parsedClub.success) {
    return { accepted: false, reason: 'Dados da candidatura inválidos.' }
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsedSave.data, user.id)

  const [{ data: manager }, { data: targetRow }, { data: historyRows }] = await Promise.all([
    supabase
      .from('managers')
      .select('id, club_id, name, reputation')
      .eq('save_id', save.id)
      .single(),
    supabase
      .from('save_clubs')
      .select('club_id, finance_balance, clubs!inner(id, name, reputation, competitions:default_competition_id(name))')
      .eq('save_id', save.id)
      .eq('club_id', parsedClub.data)
      .maybeSingle(),
    supabase
      .from('manager_career_history')
      .select('club_name, final_position')
      .eq('save_id', save.id),
  ])

  const clubObj: any = Array.isArray(targetRow?.clubs) ? targetRow?.clubs[0] : targetRow?.clubs
  if (!manager || !clubObj) {
    return { accepted: false, reason: 'Clube não encontrado nesta carreira.' }
  }

  if (manager.club_id === clubObj.id) {
    return { accepted: false, reason: 'Você já comanda este clube.' }
  }

  const managerRep = Number(manager.reputation || 20)
  const clubRep = Number(clubObj.reputation || 50)
  const leagueObj: any = Array.isArray(clubObj.competitions) ? clubObj.competitions[0] : clubObj.competitions
  const leagueName = leagueObj?.name || 'Liga Nacional'
  const titlesWon = (historyRows || []).filter((h: any) => Number(h.final_position) === 1).length
  const clubsManaged = new Set((historyRows || []).map((h: any) => h.club_name).filter(Boolean)).size + 1

  // Regra realista baseada em Reputação + Títulos + Experiência em clubes:
  // - Gigantes (Rep >= 86, ex: Real Madrid, Barcelona, Man City) exigem Rep >= 76 e pelo menos 1 título!
  // - Clubes grandes (Rep >= 78) exigem Rep >= clubRep - 18
  // - Demais clubes exigem Rep >= clubRep - 20
  const isSuperGiant = clubRep >= 86
  const requiredRep = isSuperGiant ? Math.max(76, clubRep - 14) : Math.max(10, clubRep - 18)

  if (managerRep < requiredRep || (isSuperGiant && titlesWon < 1)) {
    const reason = isSuperGiant
      ? `A diretoria do ${clubObj.name} recusou sua proposta: você possui reputação ${managerRep}, ${titlesWon} título(s) e comandou apenas ${clubsManaged} clube(s). Um gigante desse porte exige reputação ${requiredRep}+ e conquistas comprovadas.`
      : `A diretoria do ${clubObj.name} recusou sua candidatura no momento: sua reputação (${managerRep}) ainda está abaixo do perfil buscado pelo clube (mínimo Rep. ${requiredRep}${titlesWon === 0 ? ' e histórico vencedor' : ''}).`

    await supabase.from('save_news_events').insert({
      save_id: save.id,
      event_date: save.current_date,
      category: 'CAREER',
      title: `Resposta do ${clubObj.name} à sua candidatura`,
      body: reason,
    })

    return { accepted: false, reason }
  }

  const terms = buildOfferTerms(
    clubObj.name,
    clubRep,
    Number(targetRow?.finance_balance || 2_000_000),
    leagueName
  )
  terms.clubId = clubObj.id

  return { accepted: true, offer: terms }
}

/**
 * Permite ao treinador aceitar uma proposta e assumir outro clube
 * dentro da mesma carreira isolada (inclusive em outro país!).
 */
export async function acceptJobOffer(
  saveId: string,
  newClubId: string
): Promise<{ success: true; clubName: string } | { success: false; error: string }> {
  const parsedSave = uuidSchema.safeParse(saveId)
  const parsedClub = uuidSchema.safeParse(newClubId)
  if (!parsedSave.success || !parsedClub.success) {
    return { success: false, error: 'Dados da proposta inválidos.' }
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsedSave.data, user.id)

  const [{ data: manager }, { data: targetClub }] = await Promise.all([
    supabase
      .from('managers')
      .select('id, club_id, name, reputation, clubs(name)')
      .eq('save_id', save.id)
      .single(),
    supabase
      .from('clubs')
      .select('id, name, reputation')
      .eq('id', parsedClub.data)
      .single(),
  ])

  if (!manager || !targetClub) {
    return { success: false, error: 'Treinador ou clube não encontrado.' }
  }

  if (manager.club_id === targetClub.id) {
    return { success: false, error: 'Você já comanda este clube.' }
  }

  const oldClubObj: any = Array.isArray(manager.clubs) ? manager.clubs[0] : manager.clubs
  const oldClubName = oldClubObj?.name || 'Clube Anterior'

  await Promise.all([
    supabase
      .from('managers')
      .update({ club_id: targetClub.id })
      .eq('id', manager.id)
      .eq('save_id', save.id),
    supabase
      .from('saves')
      .update({
        name: `Carreira: ${targetClub.name}`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', save.id),
    supabase.from('save_tactics').upsert(
      { save_id: save.id, club_id: targetClub.id },
      { onConflict: 'save_id,club_id' }
    ),
    supabase.from('save_training_plans').upsert(
      { save_id: save.id, club_id: targetClub.id },
      { onConflict: 'save_id,club_id' }
    ),
    supabase.from('manager_career_history').insert({
      save_id: save.id,
      club_id: manager.club_id,
      club_name: oldClubName,
      season_year: save.current_season || 2026,
      competition_name: 'Transferência de Clube',
      summary: `Deixou o ${oldClubName} para assumir o comando do ${targetClub.name}.`,
    }),
    supabase.from('save_news_events').insert({
      save_id: save.id,
      event_date: save.current_date,
      category: 'CAREER',
      title: `Novo desafio: ${manager.name} assume o ${targetClub.name}`,
      body: `Após deixar o ${oldClubName}, você assinou contrato para liderar o projeto esportivo do ${targetClub.name}.`,
    }),
  ])

  revalidatePath(`/play/${save.id}`, 'layout')
  revalidatePath('/saves')
  return { success: true, clubName: targetClub.name }
}
