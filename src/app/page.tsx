import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Activity,
  ChevronRight,
  Globe2,
  Landmark,
  Layers,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";

const METRICS = [
  { value: "404", label: "Clubes no Universo Global" },
  { value: "16", label: "Países no Mercado Internacional" },
  { value: "10.170+", label: "Jogadores Reais Verificados" },
  { value: "42", label: "Atributos Individuais (1–20)" },
];

const PILLARS = [
  {
    icon: Users,
    title: "Base Real Verificada",
    desc: "Elencos reais com 42 atributos técnicos, mentais, físicos e de goleiro, além de cálculo determinístico de Overall por posição.",
  },
  {
    icon: Shield,
    title: "Prancheta Tática Interativa",
    desc: "Monte sua formação no campo, ajuste mentalidade, pressão, linha defensiva e veja o entrosamento real dos 11 titulares.",
  },
  {
    icon: Landmark,
    title: "Mercado Global Multi-Moeda",
    desc: "Negocie com clubes do mundo inteiro em Real (R$), Euro (€) ou Libra (£) com conversão automática e inteligência artificial ativa.",
  },
  {
    icon: Activity,
    title: "Motor de Partidas Vivo",
    desc: "Resultados decididos por atributos, tática, moral, condicionamento físico e clima — com narração minuto a minuto e estatísticas.",
  },
  {
    icon: Trophy,
    title: "Carreiras Infinitas & Base",
    desc: "Avance dezenas de temporadas a partir de 2026 com promoções, rebaixamentos, copas mata-mata, galeria de troféus e fornadas Sub-20.",
  },
  {
    icon: Layers,
    title: "Universo 100% Isolado",
    desc: "Jogue gratuitamente sem barreira de login, com salvamento automático a cada partida e opção de vincular conta na nuvem quando quiser.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground selection:bg-primary/30">
      {/* Header Institucional */}
      <header className="px-6 h-20 flex items-center border-b border-white/10 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto max-w-6xl flex items-center justify-between gap-4">
          <Link className="flex items-center gap-3 group" href="/">
            <img
              src="/logo.png"
              alt="Onze Manager"
              className="h-12 w-auto transition-transform group-hover:scale-105"
            />
            <div className="hidden sm:flex flex-col leading-none">
              <span className="font-black tracking-tight text-lg text-foreground">
                ONZE MANAGER
              </span>
              <span className="text-[10px] uppercase tracking-[0.22em] text-primary font-semibold mt-0.5">
                Tactical Football Studio
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a href="#engenharia" className="hover:text-foreground transition-colors">
              O Simulador
            </a>
            <a href="#universo" className="hover:text-foreground transition-colors">
              Universo Global
            </a>
            <a href="#sobre" className="hover:text-foreground transition-colors">
              Sobre a Onze
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/saves">
              <Button variant="ghost" className="hidden sm:inline-flex text-sm">
                Minhas Carreiras
              </Button>
            </Link>
            <Link href="/saves/new">
              <Button
                size="default"
                className="font-bold shadow-lg shadow-primary/25 gap-1.5"
              >
                Jogar Agora
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden py-20 md:py-28 lg:py-32 border-b border-white/5">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.22), transparent 58%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
              backgroundSize: "100% 100%, 48px 48px, 48px 48px",
            }}
          />
          <div className="container relative mx-auto max-w-6xl px-6">
            <div className="flex flex-col items-center text-center space-y-8 max-w-4xl mx-auto">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Temporada 2026 • Edição Base Real Verificada
              </div>

              <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.06]">
                Comande a história.{" "}
                <span className="bg-gradient-to-r from-emerald-400 via-primary to-teal-300 bg-clip-text text-transparent">
                  Domine cada detalhe
                </span>{" "}
                do futebol mundial.
              </h1>

              <p className="max-w-2xl text-base sm:text-xl text-muted-foreground leading-relaxed">
                Desenvolvido pela <strong className="text-foreground">Onze Manager</strong>,
                um simulador profundo de gestão esportiva direto no navegador — sem
                pay-to-win, sem cadastro obrigatório e com mais de dez mil atletas reais.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                <Link href="/saves/new">
                  <Button
                    size="lg"
                    className="h-13 px-9 text-base font-bold shadow-xl shadow-primary/30 group"
                  >
                    Iniciar Carreira Gratuita
                    <ChevronRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Button>
                </Link>
                <Link href="/saves">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-13 px-8 text-base border-white/15 bg-card/40 hover:bg-card"
                  >
                    Continuar Carreira
                  </Button>
                </Link>
              </div>
            </div>

            {/* Faixa de Métricas Reais */}
            <div
              id="universo"
              className="mt-16 grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto"
            >
              {METRICS.map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-white/10 bg-card/50 backdrop-blur-md p-6 text-center shadow-lg"
                >
                  <div className="text-3xl sm:text-4xl font-black text-primary tracking-tight">
                    {m.value}
                  </div>
                  <div className="text-xs sm:text-sm text-muted-foreground mt-1.5 font-medium">
                    {m.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pilares de Engenharia */}
        <section id="engenharia" className="py-20 md:py-28 bg-card/30 border-b border-white/5">
          <div className="container mx-auto max-w-6xl px-6">
            <div className="max-w-2xl mb-14">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">
                Engenharia de Simulação
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                Construído para quem pensa futebol como um treinador de verdade
              </h2>
              <p className="text-muted-foreground mt-3 text-base">
                Cada sistema foi projetado para trabalhar em conjunto — do scout de
                base ao último minuto da final.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-white/10 bg-card/60 p-6 space-y-3 hover:border-primary/40 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold tracking-tight">{item.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Manifesto da Empresa Onze Manager */}
        <section id="sobre" className="py-20 md:py-24">
          <div className="container mx-auto max-w-5xl px-6">
            <div className="rounded-3xl border border-primary/20 bg-gradient-to-br from-card via-card/80 to-primary/10 p-8 sm:p-12 shadow-2xl">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
                <div className="space-y-4 max-w-2xl">
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">
                    <Globe2 className="h-4 w-4" />
                    Onze Manager — Identidade & Propósito
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                    Um estúdio independente dedicado à gestão esportiva acessível e realista
                  </h2>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    A <strong className="text-foreground">Onze Manager</strong> nasceu
                    com uma missão clara: entregar profundidade tática de simulador
                    profissional sem barreiras de hardware, sem pay-to-win e com respeito
                    total à estrutura real do futebol brasileiro, europeu e mundial.
                  </p>
                </div>
                <div className="shrink-0">
                  <Link href="/saves/new">
                    <Button size="lg" className="h-12 px-8 font-bold shadow-lg shadow-primary/25">
                      Assumir um Clube
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer Institucional */}
      <footer className="border-t border-white/10 bg-card/40 py-10">
        <div className="container mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Onze Manager" className="h-9 w-auto" />
            <div>
              <div className="text-sm font-bold tracking-tight">Onze Manager</div>
              <div className="text-xs text-muted-foreground">
                © 2026 Onze Manager Studios. Todos os direitos reservados.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6 text-xs text-muted-foreground">
            <Link href="/saves" className="hover:text-foreground transition-colors">
              Carreiras
            </Link>
            <Link href="/saves/new" className="hover:text-foreground transition-colors">
              Novo Jogo
            </Link>
            <a href="#engenharia" className="hover:text-foreground transition-colors">
              O Simulador
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
