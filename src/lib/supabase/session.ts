import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { SupabaseClient, User } from '@supabase/supabase-js'

/**
 * Cacheado por request (React cache): evita múltiplas chamadas remotas
 * a `supabase.auth.getUser()` entre `layout.tsx` e `page.tsx`.
 */
export const getCachedClientAndUser = cache(async (): Promise<{
  supabase: SupabaseClient
  user: User | null
}> => {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return { supabase, user: null }
  }

  return { supabase, user }
})

export async function getAuthenticatedUser(): Promise<User | null> {
  const { user } = await getCachedClientAndUser()
  return user
}

export async function requireAuthenticatedUser(): Promise<{
  supabase: SupabaseClient
  user: User
}> {
  const { supabase, user } = await getCachedClientAndUser()

  if (!user) {
    throw new Error('Sessão expirada ou não autenticada. Recarregue a página e tente novamente.')
  }

  return { supabase, user }
}

/**
 * Garante uma sessão autenticada sem exigir cadastro prévio (Supabase Anonymous Auth).
 * Deve ser chamado apenas em Server Actions ou Route Handlers.
 */
export async function ensureSessionUser(): Promise<{
  supabase: SupabaseClient
  user: User
}> {
  const { supabase, user } = await getCachedClientAndUser()

  if (user) {
    return { supabase, user }
  }

  const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously()
  if (anonError || !anonData.user) {
    throw new Error(
      'Não foi possível iniciar sua sessão de convidado. Verifique se "Anonymous Sign-Ins" está ativado no painel do Supabase (Authentication → Providers).'
    )
  }

  return { supabase, user: anonData.user }
}

/**
 * Defense-in-depth: verifica ownership explícito no servidor além do RLS no Postgres.
 */
export async function assertSaveOwnership(
  supabase: SupabaseClient,
  saveId: string,
  userId: string
) {
  const { data: save, error } = await supabase
    .from('saves')
    .select('id, user_id, name, current_date, current_season, difficulty, market_mode')
    .eq('id', saveId)
    .eq('user_id', userId)
    .single()

  if (error || !save) {
    throw new Error('Carreira não encontrada ou acesso negado.')
  }

  return save
}
