// Takes design screenshots with sample data at a fixed New York time and position.
import { chromium, devices } from '@playwright/test';
const base = process.env.BASE || 'http://localhost:8080/';
const q = '?now=2026-12-15T21:10&lat=40.7781&lng=-73.9817';
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
for (const [devName, dev] of [['412', devices['Pixel 7']], ['360', { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } }]]) {
  const ctx = await browser.newContext(dev);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${devName}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${devName}: ${e.message}`));
  await page.goto(`${base}${q}#picks=yes:s-020,s-021;maybe:s-022`);
  await page.waitForSelector('main');
  await page.waitForSelector('.banner button');
  await page.click('.banner button');
  const shots = [['home', '#/'], ['restrooms', '#/restrooms'], ['jazz', '#/jazz'], ['around', '#/around'], ['place', '#/place/restroom/r-001']];
  for (const [name, hash] of shots) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `docs/proof/design/${name}-${devName}.png`, fullPage: name !== 'home' });
  }
  await ctx.close();
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
