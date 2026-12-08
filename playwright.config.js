import { defineConfig, devices } from '@playwright/test';
const live = process.env.BASE_URL; // set to the GitHub Pages address for the post-deploy check
export default defineConfig({
  testDir: 'tests/e2e',
  reporter: [['list'], ['json', { outputFile: 'docs/proof/e2e-results.json' }]],
  use: { baseURL: live || 'http://localhost:8080/', ...devices['Pixel 7'], ...(process.env.CI ? {} : { channel: 'chrome' }) },
  webServer: live ? undefined : { command: 'npx http-server -p 8080 -c-1 -s', port: 8080, reuseExistingServer: true },
});
