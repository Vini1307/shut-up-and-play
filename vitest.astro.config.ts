// Projeto de testes que precisa do pipeline do Astro (componentes .astro via Container API, imports de imagem).
// Fica separado porque getViteConfig carrega o astro.config.mjs inteiro (integrações, PWA).
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    name: 'astro',
    include: ['tests/unit/**/*.test.astro.ts'],
    env: { BASE_URL: '/shut-up-and-play/' },
    testTimeout: 30_000,
  },
});
