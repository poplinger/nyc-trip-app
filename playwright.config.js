import { defineConfig, devices } from '@playwright/test';
const live = process.env.BASE_URL; // set to the GitHub Pages address for the post-deploy check
export default defineConfig({
  testIgnore: live ? ['**/app.spec.js'] : [],
  testDir: 'tests/e2e',
  timeout: 45000,
  workers: 1, // tests share one local server and one data file
  reporter: [['list'], ['json', { outputFile: 'docs/proof/e2e-results.json' }]],
  use: { baseURL: live || 'http://localhost:8080/', ...devices['Pixel 7'], ...(process.env.CI ? {} : { channel: 'chrome' }) },
  webServer: live ? undefined : [
    { command: 'npx http-server -p 8080 -c-1 -s', port: 8080, reuseExistingServer: true },
    { command: 'mkdir -p .subpath && ln -sfn .. .subpath/nyc-trip-app && npx http-server .subpath -p 8081 -c-1 -s', port: 8081, reuseExistingServer: true },
  ],
});
