import { createClient } from '@/lib/supabase/server'
import { AdminTicketsClient, type Ticket } from './AdminTicketsClient'

export default async function AdminPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let isAdmin = false
  let tickets: Ticket[] = []

  if (user && !user.is_anonymous && user.email) {
    const { data, error } = await supabase.rpc('admin_list_feedback_tickets')
    if (!error && Array.isArray(data)) {
      isAdmin = true
      tickets = data as Ticket[]
    }
  }

  return (
    <AdminTicketsClient
      initialAuthenticated={isAdmin}
      initialEmail={isAdmin ? user?.email || null : null}
      initialTickets={tickets}
    />
  )
}
