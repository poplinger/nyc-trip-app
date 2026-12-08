const { defineConfig, devices } = require('@playwright/test');
module.exports = defineConfig({
  testDir: 'tests/e2e',
  reporter: [['list'], ['json', { outputFile: 'docs/proof/e2e-results.json' }]],
  use: { baseURL: 'http://localhost:8080', ...devices['Pixel 7'], ...(process.env.CI ? {} : { channel: 'chrome' }) },
  webServer: { command: 'python3 -m http.server 8080', port: 8080, reuseExistingServer: true },
});
