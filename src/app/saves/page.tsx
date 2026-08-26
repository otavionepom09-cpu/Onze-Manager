import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusCircle, Play, Calendar as CalendarIcon, Trophy } from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { v4 as uuidv4 } from "uuid";

export default async function SavesPage() {
  const supabase = await createClient();
  
  // GUEST MODE: Get or create guest_id from cookies
  const cookieStore = await cookies();
  let guestId = cookieStore.get('guest_id')?.value;
  
  if (!guestId) {
    // If we were doing this in middleware, we could set the cookie.
    // In Server Components, we cannot SET cookies easily without Server Actions or Middleware.
    // However, we will just use a generic fetch if guestId is empty, but realistically we should set it in middleware or new save.
    // Since we can't set it here during render, we'll just show an empty list if no guest_id exists.
  }

  // Fetch saves for this guest (or just fetch all if you want an arcade machine feel)
  // Since we dropped the FK, user_id can be the guest_id (UUID string).
  let saves: any[] = [];
  if (guestId) {
    const { data } = await supabase
      .from("saves")
      .select(`
        *,
        managers (
          name,
          clubs (name)
        )
      `)
      .eq("user_id", guestId)
      .order("updated_at", { ascending: false });
    if (data) saves = data;
  } else {
    // Optional: Just fetch all saves if no guest_id (arcade style)
    const { data } = await supabase.from("saves").select("*").order("updated_at", { ascending: false }).limit(10);
    if (data) saves = data;
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Seus Jogos</h1>
          <p className="text-muted-foreground mt-1">Selecione uma carreira para continuar ou crie uma nova.</p>
        </div>
        <Link href="/saves/new">
          <Button className="gap-2">
            <PlusCircle className="h-4 w-4" />
            Novo Jogo
          </Button>
        </Link>
      </div>

      {saves.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border rounded-xl bg-card/50 border-dashed">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Trophy className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Nenhum save encontrado</h2>
          <p className="text-muted-foreground mb-6 max-w-sm">
            Você ainda não começou sua carreira de treinador. Crie um novo jogo para começar.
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
              <CardHeader>
                <CardTitle>{save.name}</CardTitle>
                <CardDescription className="flex items-center gap-1 mt-1">
                  <CalendarIcon className="h-3 w-3" />
                  {new Date(save.current_date).toLocaleDateString('pt-BR')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>Treinador: {save.managers?.[0]?.name || 'N/A'}</p>
                  <p>Clube: {save.managers?.[0]?.clubs?.name || 'N/A'}</p>
                </div>
              </CardContent>
              <CardFooter>
                <Link href={`/play/${save.id}`} className="w-full">
                  <Button variant="secondary" className="w-full gap-2">
                    <Play className="h-4 w-4" />
                    Continuar
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
