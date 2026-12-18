import { defineConfig } from 'vitest/config';

const env = { BASE_URL: '/shut-up-and-play/' };
// vários testes varrem centenas de combinações: com a máquina ocupada, passam dos 5 s padrão
const testTimeout = 30_000;

export default defineConfig({
  test: {
    projects: [
      // `*.test.astro.ts` precisa do Astro: roda no projeto de vitest.astro.config.ts
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          exclude: ['tests/unit/**/*.test.astro.ts', '**/node_modules/**'],
          env,
          testTimeout,
        },
      },
      'vitest.astro.config.ts',
      // componentes React (.tsx) rodam com DOM
      {
        test: {
          name: 'components',
          include: ['tests/unit/**/*.test.tsx'],
          environment: 'happy-dom',
          env,
          testTimeout,
        },
      },
    ],
  },
});
