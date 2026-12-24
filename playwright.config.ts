import { defineConfig } from '@playwright/test'

const deployment = process.env.CHESSLENS_PAGES_URL
const baseURL = deployment
  ? deployment.replace(/\/?$/, '/')
  : `http://127.0.0.1:${process.env.CHESSLENS_TEST_PORT ?? '4183'}/ChessLens/`

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    locale: 'en-US',
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHESSLENS_TEST_BROWSER },
  },
  webServer: deployment ? undefined : {
    command: 'node scripts/serve-pages.mjs',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
})
