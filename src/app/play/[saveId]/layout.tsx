import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { GameShell } from '@/components/layout/GameShell'
import { formatDateBR } from '@/lib/formatters'
import { uuidSchema } from '@/lib/validation/schemas'

export default async function PlayLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ saveId: string }>
}) {
  const { saveId } = await params
  if (!uuidSchema.safeParse(saveId).success) {
    redirect('/saves')
  }

  const { supabase, user } = await getCachedClientAndUser()
  if (!user) {
    redirect('/saves')
  }

  const { data: save } = await supabase
    .from('saves')
    .select(`
      id,
      name,
      current_date,
      managers (
        name,
        avatar_key,
        clubs (name)
      )
    `)
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save) {
    redirect('/saves')
  }

  const manager = (save.managers as any)?.[0]
  if (!manager) {
    redirect('/saves')
  }

  const clubName = manager.clubs?.name || save.name.replace('Carreira: ', '')

  return (
    <GameShell
      saveId={save.id}
      saveName={save.name}
      clubName={clubName}
      managerName={manager.name}
      managerAvatarKey={manager.avatar_key || null}
      currentDateFormatted={formatDateBR(save.current_date)}
    >
      {children}
    </GameShell>
  )
}
