import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { pwa } from './src/pwa/integration.ts';

export default defineConfig({
  site: 'https://vini1307.github.io',
  base: '/shut-up-and-play',
  trailingSlash: 'always',
  integrations: [
    react(),
    mdx(),
    // fora do sitemap, as noindex: os alias das afinações (canonical no ID canônico) e a página sem internet
    sitemap({ filter: (page) => !/\/(afinacoes\/(mi-bemol|um-tom-abaixo|drop-d-bemol)|offline)\/$/.test(page) }),
    // por último: o service worker lista os arquivos do dist/ pronto
    pwa(),
  ],
});
