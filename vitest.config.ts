import { defineConfig } from 'vitest/config';

const env = { BASE_URL: '/shut-up-and-play/' };

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], env } },
      // componentes React (.tsx) rodam com DOM
      {
        test: {
          name: 'components',
          include: ['tests/unit/**/*.test.tsx'],
          environment: 'happy-dom',
          env,
        },
      },
    ],
  },
});
