import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusCircle, Play, Calendar as CalendarIcon, Trophy } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function SavesPage() {
  const supabase = await createClient();
  
  // Try to get user
  const { data: { user } } = await supabase.auth.getUser();
  
  // If not logged in, we should redirect to login, but for testing the UI if DB is not setup, 
  // we might want to bypass or show a warning. For now, let's assume auth is required.
  // if (!user) {
  //   redirect("/login");
  // }

  // Fetch saves
  let saves: any[] = [];
  if (user) {
    const { data } = await supabase.from("saves").select("*").eq("user_id", user.id).order("updated_at", { ascending: false });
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
                  <p>Treinador: Manager Name</p>
                  <p>Clube: Clube Name</p>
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
