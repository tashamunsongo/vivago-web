export default function manifest() {
  return {
    name: 'VivaGo - Delivery for Kafue & beyond',
    short_name: 'VivaGo',
    description: 'Food, groceries, clothes, shoes and more, delivered by local riders.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#faf7f5',
    theme_color: '#fe332d',
    lang: 'en',
    categories: ['shopping', 'food'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Browse stores', url: '/restaurants' },
      { name: 'My orders', url: '/orders' },
    ],
  };
}
