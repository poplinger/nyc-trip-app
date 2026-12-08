const { test, expect } = require('@playwright/test');
test('spike works offline after first visit', async ({ page, context }) => {
  await page.goto('/spike/index.html');
  await expect(page.locator('#data')).toHaveText('data version spike-1');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // now controlled by the service worker
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#msg')).toHaveText('NYC Trip App: offline spike');
  await expect(page.locator('#data')).toHaveText('data version spike-1');
  await page.screenshot({ path: 'docs/proof/A0.5-offline-spike.png' });
});
