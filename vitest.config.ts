import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    env: { BASE_URL: '/shut-up-and-play/' },
  },
});
