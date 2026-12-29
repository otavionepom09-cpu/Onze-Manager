import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { FeedbackWidget } from "@/components/feedback/FeedbackWidget";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: {
    default: "Onze Manager — Simulador Tático de Gestão de Futebol",
    template: "%s | Onze Manager",
  },
  description:
    "Onze Manager é o estúdio independente de simulação tática de futebol direto no navegador: 404 clubes de 16 países, 10.000+ jogadores reais com 42 atributos, mercado global multi-moeda e carreiras infinitas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`dark ${outfit.variable} font-sans antialiased`}>
      <body className="min-h-screen bg-background text-foreground flex flex-col">
        <LocaleProvider>
          {children}
          <FeedbackWidget />
        </LocaleProvider>
      </body>
    </html>
  );
}
