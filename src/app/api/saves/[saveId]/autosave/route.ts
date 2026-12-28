import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { uuidSchema } from '@/lib/validation/schemas'

export async function POST(
  request: Request,
  context: { params: Promise<{ saveId: string }> }
) {
  const { saveId } = await context.params
  if (!uuidSchema.safeParse(saveId).success) {
    return NextResponse.json({ error: 'Invalid saveId' }, { status: 400 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: save, error } = await supabase
    .from('saves')
    .select('id, current_date, current_season')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (error || !save) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const now = new Date().toISOString()
  let reason = 'autosave'
  try {
    const body = await request.json()
    if (body?.reason && typeof body.reason === 'string') {
      reason = body.reason.slice(0, 32)
    }
  } catch {
    // sendBeacon pode enviar corpo vazio ou text/plain
  }

  await supabase
    .from('saves')
    .update({ updated_at: now, last_event_at: now })
    .eq('id', save.id)
    .eq('user_id', user.id)

  if (reason === 'exit') {
    await supabase.from('save_snapshots').insert({
      save_id: save.id,
      label: 'Autosave ao sair',
      game_date: save.current_date,
      season_year: save.current_season || 2026,
      snapshot_meta: { trigger: 'exit' },
    })
  }

  return NextResponse.json({ ok: true, savedAt: now })
}
