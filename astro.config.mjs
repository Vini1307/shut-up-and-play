import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://vini1307.github.io',
  base: '/shut-up-and-play',
  trailingSlash: 'always',
  integrations: [
    react(),
    mdx(),
    // as páginas de alias das afinações são noindex (canonical no ID canônico): fora do sitemap
    sitemap({ filter: (page) => !/\/afinacoes\/(mi-bemol|um-tom-abaixo|drop-d-bemol)\/$/.test(page) }),
  ],
});
