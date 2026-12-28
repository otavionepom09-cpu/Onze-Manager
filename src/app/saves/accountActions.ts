'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const credentialsSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
  password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.'),
})

export async function linkCloudAccount(
  email: string,
  password: string
): Promise<{ success: true; message: string } | { success: false; error: string }> {
  const parsed = credentialsSchema.safeParse({ email, password })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Dados inválidos.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
    })
    if (error) return { success: false, error: error.message }
    revalidatePath('/saves')
    return {
      success: true,
      message: 'Conta criada! Verifique seu e-mail se a confirmação estiver ativa.',
    }
  }

  // Upgrade nativo de usuário anônimo: mantém 100% das carreiras existentes!
  const { error } = await supabase.auth.updateUser({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath('/saves')
  return {
    success: true,
    message: 'Conta vinculada com sucesso! Suas carreiras agora estão salvas na nuvem.',
  }
}

export async function signInCloudAccount(
  email: string,
  password: string
): Promise<{ success: true } | { success: false; error: string }> {
  const parsed = credentialsSchema.safeParse({ email, password })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Dados inválidos.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return { success: false, error: 'E-mail ou senha incorretos.' }
  }

  revalidatePath('/saves')
  return { success: true }
}

export async function signOutCloudAccount() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/saves')
}
