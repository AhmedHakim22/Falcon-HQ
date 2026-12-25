import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: 'Falcon HQ', short_name: 'Falcon HQ', description: 'أفكار وسكريبتات ومبيعات فالكون',
    lang: 'ar', dir: 'rtl', start_url: '/', scope: '/', display: 'standalone', background_color: '#D4331C', theme_color: '#D4331C',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Long press on the app icon.
    shortcuts: [
      { name: 'فكرة جديدة', url: '/?open=idea' }, { name: 'المهام', url: '/?open=tasks' }, { name: 'الشات', url: '/?open=scratchpad' },
    ],
    // Android: "Share" from TikTok / Instagram / YouTube lands in the new-idea form.
    share_target: { action: '/', method: 'get', enctype: 'application/x-www-form-urlencoded', params: { title: 'title', text: 'text', url: 'url' } },
  };
}
