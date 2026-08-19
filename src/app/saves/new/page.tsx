import { createClient } from '@/lib/supabase/server'
import { NewSaveForm } from './NewSaveForm'
import { redirect } from 'next/navigation'

export default async function NewSavePage() {
  const supabase = await createClient()

  // Ensure user is logged in
  const { data: { user } } = await supabase.auth.getUser()
  // if (!user) {
  //   redirect('/login')
  // }

  // Fetch reference data
  const { data: countries } = await supabase
    .from('countries')
    .select('id, name')
    .order('name')

  const { data: clubs } = await supabase
    .from('clubs')
    .select('id, country_id, name, reputation, finance_balance')
    .order('name')

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20 p-4 pt-12">
      <div className="container mx-auto">
        <NewSaveForm 
          countries={countries || []} 
          clubs={clubs || []} 
        />
      </div>
    </div>
  )
}
