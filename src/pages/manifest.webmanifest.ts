import type { APIRoute } from 'astro';
import { THEMES } from '../design/themes';
import { url } from '../lib/url';

const { bg } = THEMES['sg-cherry'];
const icon = (file: string, size: number, purpose: string) => ({
  src: url(`icones/${file}`),
  sizes: `${size}x${size}`,
  type: 'image/png',
  purpose,
});

const manifest = {
  id: url('/'),
  name: 'Shut Up & Play',
  short_name: 'Shut Up&Play', // 12 caracteres: cabe embaixo do ícone
  description: 'Estudo de guitarra para iniciantes: trilha, treino, acordes, afinador e metrônomo.',
  lang: 'pt-BR',
  dir: 'ltr',
  start_url: url('/'),
  scope: url('/'),
  display: 'standalone',
  background_color: bg,
  theme_color: bg,
  categories: ['education', 'music'],
  icons: [
    icon('icone-192.png', 192, 'any'),
    icon('icone-512.png', 512, 'any'),
    icon('icone-maskable-512.png', 512, 'maskable'),
  ],
};

export const GET: APIRoute = () =>
  new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/manifest+json' } });
