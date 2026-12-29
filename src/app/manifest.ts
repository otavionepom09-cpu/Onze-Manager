import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Onze Manager — Tactical Football Studio',
    short_name: 'Onze Manager',
    description:
      'Simulador tático de gestão de futebol com 16 países jogáveis, 756 clubes de 40 nações, 16.800+ jogadores reais, Super Mundial de Clubes e carreiras infinitas.',
    start_url: '/saves',
    display: 'standalone',
    background_color: '#090D16',
    theme_color: '#10B981',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}
