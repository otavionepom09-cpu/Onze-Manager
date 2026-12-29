'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, Award, Briefcase, Calendar, Crown, Dumbbell, Euro, GraduationCap, History, Home, Landmark, Newspaper, Shield, Trophy, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AutoSaveGuard } from '@/components/layout/AutoSaveGuard'

interface GameShellProps {
  saveId: string
  saveName: string
  clubName: string
  managerName: string
  currentDateFormatted: string
  children: React.ReactNode
}

export function GameShell({
  saveId,
  saveName,
  clubName,
  managerName,
  currentDateFormatted,
  children,
}: GameShellProps) {
  const pathname = usePathname()

  const navItems = [
    {
      href: `/play/${saveId}`,
      label: 'Visão Geral',
      icon: Activity,
      active: pathname === `/play/${saveId}`,
    },
    {
      href: `/play/${saveId}/squad`,
      label: 'Elenco',
      icon: Users,
      active: pathname.startsWith(`/play/${saveId}/squad`),
    },
    {
      href: `/play/${saveId}/tactics`,
      label: 'Táticas',
      icon: Shield,
      active: pathname.startsWith(`/play/${saveId}/tactics`),
    },
    {
      href: `/play/${saveId}/training`,
      label: 'Treinamento',
      icon: Dumbbell,
      active: pathname.startsWith(`/play/${saveId}/training`),
    },
    {
      href: `/play/${saveId}/youth`,
      label: 'Base (Sub-20)',
      icon: GraduationCap,
      active: pathname.startsWith(`/play/${saveId}/youth`),
    },
    {
      href: `/play/${saveId}/calendar`,
      label: 'Calendário',
      icon: Calendar,
      active: pathname.startsWith(`/play/${saveId}/calendar`),
    },
    {
      href: `/play/${saveId}/competitions`,
      label: 'Competições',
      icon: Trophy,
      active: pathname.startsWith(`/play/${saveId}/competitions`),
    },
    {
      href: `/play/${saveId}/market`,
      label: 'Mercado',
      icon: Euro,
      active: pathname.startsWith(`/play/${saveId}/market`),
    },
    {
      href: `/play/${saveId}/finances`,
      label: 'Finanças',
      icon: Landmark,
      active: pathname.startsWith(`/play/${saveId}/finances`),
    },
    {
      href: `/play/${saveId}/news`,
      label: 'Notícias',
      icon: Newspaper,
      active: pathname.startsWith(`/play/${saveId}/news`),
    },
    {
      href: `/play/${saveId}/trophies`,
      label: 'Troféus',
      icon: Award,
      active: pathname.startsWith(`/play/${saveId}/trophies`),
    },
    {
      href: `/play/${saveId}/ranking`,
      label: 'Ranking Técnicos',
      icon: Crown,
      active: pathname.startsWith(`/play/${saveId}/ranking`),
    },
    {
      href: `/play/${saveId}/jobs`,
      label: 'Empregos',
      icon: Briefcase,
      active: pathname.startsWith(`/play/${saveId}/jobs`),
    },
    {
      href: `/play/${saveId}/history`,
      label: 'Histórico',
      icon: History,
      active: pathname.startsWith(`/play/${saveId}/history`),
    },
    {
      href: '/saves',
      label: 'Trocar Carreira',
      icon: Home,
      active: false,
    },
  ]

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="w-64 border-r border-border bg-sidebar hidden md:flex flex-col shrink-0">
        <div className="p-4 border-b border-border flex items-center gap-2.5">
          <Trophy className="h-6 w-6 text-primary shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-base leading-tight truncate">Onze Manager</div>
            <div className="text-[11px] text-muted-foreground truncate">{clubName}</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <Link key={item.href} href={item.href} className="block">
                <Button
                  variant={item.active ? 'secondary' : 'ghost'}
                  className="w-full justify-start gap-2"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Button>
              </Link>
            )
          })}
        </nav>

        <div className="p-4 border-t border-border text-xs text-muted-foreground space-y-1">
          <div className="font-medium text-foreground truncate">{managerName}</div>
          <div className="truncate">{saveName}</div>
          <div className="text-primary font-semibold">{currentDateFormatted}</div>
          <AutoSaveGuard saveId={saveId} />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Nav */}
        <header className="md:hidden border-b border-border bg-sidebar px-3 py-2 flex items-center justify-between gap-2 sticky top-0 z-40">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="h-5 w-5 text-primary shrink-0" />
            <span className="font-bold text-sm truncate">{clubName}</span>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <Link key={item.href} href={item.href}>
                  <Button
                    variant={item.active ? 'secondary' : 'ghost'}
                    size="icon"
                    title={item.label}
                    aria-label={item.label}
                  >
                    <Icon className="h-4 w-4" />
                  </Button>
                </Link>
              )
            })}
          </div>
        </header>

        <div className="flex-1 overflow-auto flex flex-col">{children}</div>
      </div>
    </div>
  )
}
