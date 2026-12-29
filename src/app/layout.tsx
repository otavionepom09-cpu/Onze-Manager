import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { FeedbackWidget } from "@/components/feedback/FeedbackWidget";
import { ToastProvider } from "@/components/ui/ToastProvider";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://onzemanager.vercel.app"),
  title: {
    default: "Onze Manager — Simulador Tático de Gestão de Futebol",
    template: "%s | Onze Manager",
  },
  description:
    "Onze Manager é o simulador tático de gestão de futebol direto no navegador: 16 países jogáveis, 756 clubes de 40 nações, 16.800+ jogadores reais, 283+ técnicos oficiais e Super Mundial da FIFA.",
  openGraph: {
    title: "Onze Manager — Simulador Tático de Gestão de Futebol",
    description:
      "Comande 704 clubes jogáveis em 16 países com 16.800+ jogadores reais, Campo 2D ao vivo, Olheiro 2 Dias, Lei Bosman (€ 0), Comissão Técnica 5★ e Super Mundial da FIFA. Gratuito no navegador.",
    url: "https://onzemanager.vercel.app",
    siteName: "Onze Manager",
    locale: "pt_BR",
    type: "website",
    images: [
      {
        url: "/logo.png",
        width: 512,
        height: 512,
        alt: "Onze Manager — Tactical Football Studio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Onze Manager — Simulador Tático de Gestão de Futebol",
    description:
      "16 países jogáveis, 756 clubes de 40 nações, 16.800+ jogadores reais e carreiras infinitas direto no navegador.",
    images: ["/logo.png"],
  },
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
          <ToastProvider>
            {children}
            <FeedbackWidget />
          </ToastProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
