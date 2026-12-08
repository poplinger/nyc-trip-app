const { test, expect } = require('@playwright/test');
test('vector offline map renders with protomaps-leaflet + pmtiles 3.2.1 FileSource, offline', async ({ page, context }) => {
  await page.goto('spike/vector.html');
  await expect(page.locator('#status')).toHaveText(/painted:[1-9]/, { timeout: 10000 });
  await expect(page.locator('#mem')).toContainText('blobSizeMB', { timeout: 20000 });
  console.log('MEMORY PROBE', await page.locator('#mem').textContent());
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#status')).toHaveText(/painted:[1-9]/, { timeout: 10000 });
  await page.screenshot({ path: 'docs/proof/AR9-vector-map-offline.png' });
});
