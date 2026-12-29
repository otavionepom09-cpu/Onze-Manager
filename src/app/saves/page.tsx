import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { PlusCircle, Play, Calendar as CalendarIcon, Trophy } from 'lucide-react'
import Link from 'next/link'
import { formatDateBR } from '@/lib/formatters'
import { CloudAccountCard } from './CloudAccountCard'
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher'
import { DeleteSaveButton } from './DeleteSaveButton'
import { ManagerAvatar } from '@/components/domain/ManagerAvatar'

export default async function SavesPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Isolamento estrito: nunca exibe carreiras de outros usuários.
  let saves: any[] = []
  if (user) {
    const { data } = await supabase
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
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
    if (data) saves = data
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-6 h-16 flex items-center border-b border-white/10 bg-card/50 backdrop-blur-md">
        <div className="container mx-auto max-w-5xl flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img src="/logo.png" alt="Onze Manager" className="h-9 w-auto" />
            <div className="leading-none">
              <span className="font-black tracking-tight text-sm block">ONZE MANAGER</span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-primary font-semibold">
                Tactical Football Studio
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <Link href="/saves/new">
              <Button size="sm" className="gap-1.5 font-bold">
                <PlusCircle className="h-4 w-4" />
                Nova Carreira
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 max-w-5xl flex-1">
        <div className="flex justify-between items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Central de Carreiras</h1>
            <p className="text-muted-foreground mt-1">
              Selecione um universo isolado para continuar ou assuma um novo clube entre 404 equipes.
            </p>
          </div>
          <Link href="/saves/new" className="hidden sm:block">
            <Button className="gap-2 font-bold">
              <PlusCircle className="h-4 w-4" />
              Novo Jogo
            </Button>
          </Link>
        </div>

      <CloudAccountCard
        email={user?.email || null}
        isAnonymous={Boolean(user?.is_anonymous)}
      />

      {saves.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border rounded-xl bg-card/50 border-dashed px-4">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Trophy className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Nenhuma carreira encontrada</h2>
          <p className="text-muted-foreground mb-6 max-w-sm">
            Você ainda não começou sua carreira de treinador. Crie um novo jogo para iniciar seu universo isolado.
          </p>
          <Link href="/saves/new">
            <Button size="lg" className="gap-2">
              <PlusCircle className="h-5 w-5" />
              Iniciar Carreira
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {saves.map((save) => (
            <Card key={save.id} className="hover:border-primary/50 transition-colors">
              <CardHeader className="flex flex-row items-center gap-3 space-y-0">
                <ManagerAvatar
                  avatarKey={save.managers?.[0]?.avatar_key}
                  size={48}
                  className="ring-1 ring-emerald-500/30"
                />
                <div className="min-w-0">
                  <CardTitle className="truncate">{save.name}</CardTitle>
                  <CardDescription className="flex items-center gap-1 mt-1">
                    <CalendarIcon className="h-3 w-3" />
                    {formatDateBR(save.current_date)}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>Treinador: {save.managers?.[0]?.name || 'N/A'}</p>
                  <p>Clube: {save.managers?.[0]?.clubs?.name || 'N/A'}</p>
                </div>
              </CardContent>
              <CardFooter className="flex items-center gap-2">
                <Link href={`/play/${save.id}`} className="flex-1">
                  <Button variant="secondary" className="w-full gap-2">
                    <Play className="h-4 w-4" />
                    Continuar
                  </Button>
                </Link>
                <DeleteSaveButton saveId={save.id} saveName={save.name} />
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
      </div>
    </div>
  )
}
