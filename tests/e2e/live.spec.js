import { test, expect } from '@playwright/test';
// Smoke test for the deployed site (runs after each deploy with BASE_URL set). Works with real or sample data.
test('live: app loads, service worker takes control, app works offline after reload', async ({ page, context }) => {
  test.skip(!process.env.BASE_URL, 'live check only');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('?lat=40.7781&lng=-73.9817#/restrooms');
  await page.waitForSelector('main');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.topbar h1')).toHaveText('Restrooms');
  await expect(page.locator('.banner')).toContainText('Offline');
  await page.screenshot({ path: 'docs/proof/live-offline.png' });
  expect(errors).toEqual([]);
});
