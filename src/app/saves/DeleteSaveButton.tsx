'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Trash2 } from 'lucide-react'
import { deleteSaveAction } from './actions'
import { useToast } from '@/components/ui/ToastProvider'

export function DeleteSaveButton({ saveId, saveName }: { saveId: string; saveName: string }) {
  const router = useRouter()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const handleDelete = async () => {
    if (!confirm(`Tem certeza que deseja excluir permanentemente "${saveName}"? Essa ação não pode ser desfeita.`)) {
      return
    }
    setBusy(true)
    const res = await deleteSaveAction(saveId)
    setBusy(false)
    if (res?.error) toast.error(res.error, 'Erro ao excluir carreira')
    else {
      toast.success(`Carreira "${saveName}" excluída.`, 'Carreira removida')
      router.refresh()
    }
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
