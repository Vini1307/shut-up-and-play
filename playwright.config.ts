import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PW_PORT ?? 4321);

// os testes não tocam nas caixas de quem roda; no WebKit, que não tem a opção, quem cala é `tests/e2e/muted.ts`
const launchOptions = { args: ['--mute-audio'] };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/shut-up-and-play/`,
    trace: 'on-first-retry',
    // um service worker entre a página e `page.route` esconderia os pedidos; só o pwa.spec.ts libera
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions } },
    { name: 'iPhone 15', use: { ...devices['iPhone 15'] } },
    { name: 'Pixel 8', use: { ...devices['Pixel 8'], launchOptions } },
  ],
  webServer: {
    // --ignore-lock: o `astro preview` do Astro 7 recusa subir se houver outro preview em segundo
    // plano (arquivo de trava); os testes sempre querem um servidor próprio nesta porta.
    command: `npm run build && npm run preview -- --port ${PORT} --ignore-lock`,
    url: `http://localhost:${PORT}/shut-up-and-play/`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
