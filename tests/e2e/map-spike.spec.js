const { test, expect } = require('@playwright/test');
test('offline map file renders tiles with no network', async ({ page, context }) => {
  await page.goto('/spike/map.html');
  await expect(page.locator('#status')).toHaveText(/tiles:[1-9]/);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#status')).toHaveText(/tiles:[1-9]/);
  await page.screenshot({ path: 'docs/proof/A0.6-offline-map-spike.png' });
});
