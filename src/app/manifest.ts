import { MetadataRoute } from 'next'
 
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Onze Manager',
    short_name: 'Onze Manager',
    description: 'O melhor simulador de futebol para a web',
    start_url: '/',
    display: 'standalone',
    background_color: '#09090b', // hsl(240 10% 3.9%) - shadcn dark background
    theme_color: '#16a34a', // green-600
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
