import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // TODO: trocar "usuario" pelo usuário real do GitHub quando o repositório existir.
  site: 'https://usuario.github.io',
  base: '/shut-up-and-play',
  trailingSlash: 'always',
  integrations: [react(), mdx(), sitemap()],
});
