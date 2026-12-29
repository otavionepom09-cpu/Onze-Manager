'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Trash2 } from 'lucide-react'
import { deleteSaveAction } from './actions'

export function DeleteSaveButton({ saveId, saveName }: { saveId: string; saveName: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const handleDelete = async () => {
    if (!confirm(`Tem certeza que deseja excluir permanentemente "${saveName}"? Essa ação não pode ser desfeita.`)) {
      return
    }
    setBusy(true)
    const res = await deleteSaveAction(saveId)
    setBusy(false)
    if (res?.error) alert(res.error)
    else router.refresh()
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={busy}
      onClick={handleDelete}
      title="Excluir carreira"
      className="text-muted-foreground hover:text-destructive shrink-0"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  )
}
