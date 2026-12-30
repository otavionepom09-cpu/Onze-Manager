'use server'

import { revalidatePath } from 'next/cache'
import { ensureSessionUser } from '@/lib/supabase/session'
import { createSaveSchema } from '@/lib/validation/schemas'
import { ensureStateChampionshipDrawn } from '@/lib/game/autoDrawState'

export type CreateSaveResult =
  | { success: true; saveId: string }
  | { success: false; error: string }

export async function createSave(formData: FormData): Promise<CreateSaveResult> {
  try {
    const parsed = createSaveSchema.safeParse({
      managerName: formData.get('managerName'),
      nationalityCountryId: formData.get('nationalityCountryId'),
      age: formData.get('age'),
      experienceLevel: formData.get('experienceLevel'),
      avatarKey: formData.get('avatarKey') || 'tactical-1',
      clubId: formData.get('clubId'),
      difficulty: formData.get('difficulty') || 'NORMAL',
      marketMode: formData.get('marketMode') || 'REALISTIC',
    })

    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Dados inválidos.',
      }
    }

    const { supabase, user } = await ensureSessionUser()

    const { data: saveId, error: rpcError } = await supabase.rpc('create_new_save', {
      p_user_id: user.id,
      p_manager_name: parsed.data.managerName,
      p_club_id: parsed.data.clubId,
      p_nationality_country_id: parsed.data.nationalityCountryId,
      p_age: parsed.data.age,
      p_experience_level: parsed.data.experienceLevel,
      p_avatar_key: parsed.data.avatarKey,
      p_difficulty: parsed.data.difficulty,
      p_market_mode: parsed.data.marketMode,
    })

    if (rpcError || !saveId) {
      console.error('RPC Save Error:', rpcError)
      return {
        success: false,
        error: rpcError?.message || 'Erro ao criar o universo do jogo. Tente novamente.',
      }
    }

    // Persiste a configuração 3D estruturada (JSONB) se enviada — tolerante caso a migração opcional ainda não tenha sido executada
    const rawAppearance = formData.get('appearanceConfig')
    if (typeof rawAppearance === 'string' && rawAppearance.trim().startsWith('{')) {
      try {
        const appearanceObj = JSON.parse(rawAppearance)
        await supabase
          .from('managers')
          .update({ appearance_config: appearanceObj })
          .eq('save_id', String(saveId))
      } catch {
        // fallback silencioso — avatar_key compacto já garante a identidade completa
      }
    }

    // Aplica condições REAIS de Modo Desafio se o usuário iniciou um dos 4 desafios oficiais
    const challengeSlug = String(formData.get('challengeSlug') || '').trim()
    if (challengeSlug) {
      const saveIdStr = String(saveId)
      const clubIdStr = parsed.data.clubId
      if (challengeSlug === 'financial-crisis') {
        await Promise.all([
          supabase
            .from('save_clubs')
            .update({
              finance_balance: -1_800_000,
              transfer_ban_level: 1,
            })
            .eq('save_id', saveIdStr)
            .eq('club_id', clubIdStr),
          supabase.from('save_bank_loans').insert({
            save_id: saveIdStr,
            club_id: clubIdStr,
            principal_eur: 3_500_000,
            total_due_eur: 4_200_000,
            remaining_due_eur: 4_200_000,
            taken_date: '2026-01-01',
            due_date: '2026-09-30',
            status: 'ACTIVE',
          }),
          supabase.from('save_news_events').insert({
            save_id: saveIdStr,
            event_date: '2026-01-01',
            category: 'FINANCE',
            title: '🚨 DESAFIO SOBREVIVÊNCIA: Crise Financeira & Transfer Ban Ativo!',
            body: 'Você assumiu o clube em situação dramática: caixa negativo, Transfer Ban Nível 1 ativo e uma dívida de € 4,2 milhões no Onze Capital Bank! Equilibre a folha salarial, venda atletas ou faça campanhas lucrativas para quitar a dívida antes de sofrer perda de pontos.',
          }),
        ])
      } else if (challengeSlug === 'serie-d') {
        await Promise.all([
          supabase
            .from('save_clubs')
            .update({ finance_balance: 250_000 })
            .eq('save_id', saveIdStr)
            .eq('club_id', clubIdStr),
          supabase.from('save_news_events').insert({
            save_id: saveIdStr,
            event_date: '2026-01-01',
            category: 'COMPETITION',
            title: '🏆 DESAFIO LENDÁRIO: Milagre da Série D!',
            body: 'Com reputação amadora e orçamento enxuto na 4ª divisão brasileira, sua missão é histórica: conquistar os acessos consecutivos e levar este clube até a Copa Libertadores!',
          }),
        ])
      } else if (challengeSlug === 'youth-project') {
        await Promise.all([
          supabase
            .from('save_clubs')
            .update({ youth_level: 3 })
            .eq('save_id', saveIdStr)
            .eq('club_id', clubIdStr),
          supabase.from('save_news_events').insert({
            save_id: saveIdStr,
            event_date: '2026-01-01',
            category: 'CLUB',
            title: '🌟 DESAFIO VISÃO DE FUTURO: Projeto Base Sub-21!',
            body: 'A diretoria entregou uma Academia de Base Nível 3 e definiu a filosofia do clube: revelar e evoluir jogadores Sub-21 com uma Comissão Técnica 5★, vendê-los por valores milionários e transformar o clube em potência sustentável!',
          }),
        ])
      } else if (challengeSlug === 'world-dominance') {
        await supabase.from('save_news_events').insert({
          save_id: saveIdStr,
          event_date: '2026-01-01',
          category: 'COMPETITION',
          title: '👑 DESAFIO GLÓRIA SUPREMA: Rumo ao Super Mundial da FIFA!',
          body: 'A diretoria exige protagonismo absoluto: derrube os gigantes do planeta, conquiste a Liga Nacional, o título Continental e erga o Super Mundial de Clubes da FIFA valendo € 40 milhões!',
        })
      }
    }

    // Sorteia automaticamente o Campeonato Estadual logo no início da temporada (01/01/2026) para clubes brasileiros!
    await ensureStateChampionshipDrawn(
      supabase,
      String(saveId),
      parsed.data.clubId,
      2026,
      '2026-01-01'
    )

    revalidatePath('/saves')
    return { success: true, saveId: String(saveId) }
  } catch (err) {
    console.error('createSave unexpected error:', err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Erro inesperado ao criar carreira.',
    }
  }
}
