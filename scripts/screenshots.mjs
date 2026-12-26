// Takes design screenshots with sample data at a fixed New York time and position.
import { chromium, devices } from '@playwright/test';
const base = process.env.BASE || 'http://localhost:8080/';
const q = '?data=sample&now=2026-12-15T21:10&lat=40.7781&lng=-73.9817';
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
for (const [devName, dev] of [['412', devices['Pixel 7']], ['360', { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } }]]) {
  const ctx = await browser.newContext(dev);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${devName}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${devName}: ${e.message}`));
  await page.goto(`${base}${q}#picks=yes:s-020,s-021;maybe:s-022;p1:s-022;p2:s-021`);
  await page.waitForSelector('main');
  await page.waitForSelector('.banner button');
  await page.click('.banner button');
  const shots = [['todo', '#/todo'], ['home', '#/'], ['restrooms', '#/restrooms'], ['jazz', '#/jazz'], ['around', '#/around'], ['place', '#/place/restroom/r-001']];
  await page.waitForTimeout(500);
  for (const [name, hash] of shots) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForTimeout(hash === '#/' || hash === '#/around' ? 3500 : 300);
    await page.screenshot({ path: `docs/proof/design/${name}-${devName}.png`, fullPage: !['home', 'around'].includes(name) });
  }
  await page.evaluate(() => { location.hash = '#/around'; }); await page.waitForTimeout(1500);
  await page.click('.seg:nth-child(1)'); await page.waitForTimeout(1500);
  await page.screenshot({ path: `docs/proof/design/around-map-${devName}.png` });
  await page.click('.seg:nth-child(3)'); await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/proof/design/around-list-${devName}.png` });
  await page.click('.seg:nth-child(2)'); await page.waitForTimeout(300);
  await ctx.close();
}
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
