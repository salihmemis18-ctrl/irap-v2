import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'İRAP Risk Yönetim Paneli · İstanbul',
    short_name: 'İRAP Paneli',
    description: 'İstanbul İl Afet Risk Azaltma Planı (2027–2031) izleme paneli.',
    lang: 'tr',
    dir: 'ltr',
    start_url: '/giris',
    scope: '/',
    display: 'standalone',
    background_color: '#0A2A55',
    theme_color: '#0A2A55',
    categories: ['government', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Eylemler', url: '/il/eylemler', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Değerlendirme', url: '/il/degerlendirme', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Genel Toplam', url: '/il/genel-toplam', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
