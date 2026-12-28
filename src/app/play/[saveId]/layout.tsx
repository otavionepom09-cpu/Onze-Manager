import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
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

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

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
      currentDateFormatted={formatDateBR(save.current_date)}
    >
      {children}
    </GameShell>
  )
}
