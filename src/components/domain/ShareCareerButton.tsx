'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Check, Share2 } from 'lucide-react'
import { useToast } from '@/components/ui/ToastProvider'

interface ShareCareerProps {
  clubName: string
  managerName: string
  seasonYear: number
  position?: number | null
  titlesCount?: number
  customHeadline?: string
  variant?: 'default' | 'outline' | 'secondary'
  size?: 'sm' | 'default'
}

export function ShareCareerButton({
  clubName,
  managerName,
  seasonYear,
  position,
  titlesCount = 0,
  customHeadline,
  variant = 'outline',
  size = 'sm',
}: ShareCareerProps) {
  const [copied, setCopied] = useState(false)
  const toast = useToast()

  const handleShare = async () => {
    const headline =
      customHeadline ||
      `⚽ Minha carreira no ONZE MANAGER (${seasonYear})!`
    const lines = [
      headline,
      `👔 Treinador: ${managerName}`,
      `🏟️ Clube: ${clubName}`,
      position ? `📊 Posição atual: ${position}º colocado` : null,
      titlesCount > 0 ? `🏆 Títulos conquistados: ${titlesCount}` : null,
      ``,
      `Jogue grátis direto no navegador (16 países, 756 clubes, 16.800+ jogadores reais):`,
      `👉 https://onzemanager.vercel.app`,
    ]
      .filter((l) => l !== null)
      .join('\n')

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Onze Manager — Minha Carreira',
          text: lines,
          url: 'https://onzemanager.vercel.app',
        })
        return
      }
      await navigator.clipboard.writeText(lines)
      setCopied(true)
      toast.success('Resumo copiado! Cole no WhatsApp, X ou Discord para desafiar a galera.', 'Pronto para compartilhar')
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.info('Copie o link: https://onzemanager.vercel.app', 'Compartilhar')
    }
  }

  return (
    <Button type="button" variant={variant} size={size} onClick={handleShare} className="gap-1.5 font-bold">
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
      {copied ? 'Copiado!' : 'Compartilhar Carreira'}
    </Button>
  )
}
