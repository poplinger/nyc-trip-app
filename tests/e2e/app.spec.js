import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { go, nav, swReady, Q } from './helpers.js';

test.describe.configure({ mode: 'serial' });

test('home is the map with three buttons at least 48 px, no console errors, CSP present', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await go(page, '#/');
  await expect(page.locator('.door')).toHaveCount(4);
  for (const box of await page.locator('.door').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()))) expect(box.height).toBeGreaterThanOrEqual(48);
  await expect(page.locator('.home-map.leaflet-container')).toBeVisible();
  await expect(page.locator('.pin').first()).toBeVisible({ timeout: 10000 });
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').count()).toBe(1);
  await page.screenshot({ path: 'docs/proof/e2e-home.png' });
  expect(errors).toEqual([]);
});

test('restrooms: nearest open full-privacy first; filter changes the list', async ({ page }) => {
  await go(page, '#/restrooms');
  await expect(page.locator('.row .name').first()).toHaveText('Sample Hotel Lobby W 72nd');
  const full = await page.locator('.row').count();
  await page.getByRole('button', { name: /Full privacy only/ }).click();
  await expect.poll(() => page.locator('.row').count()).toBeGreaterThan(full);
});

test('jazz: picks link loads picks and priority; sections in order; links are https', async ({ page }) => {
  await page.goto(`${Q()}#picks=yes:s-020;maybe:s-022;p1:s-022;junk:s-1`);
  await expect(page.locator('.banner')).toContainText('Picks loaded: 2');
  expect(page.url()).toMatch(/#\/jazz$/);
  await expect(page.locator('.section-title')).toHaveText(['Your picks', 'Maybe', 'Also tonight, nearby']);
  await expect(page.locator('.prio.p1')).toHaveText('Must see');
  for (const href of await page.locator('a.btn[target=_blank]').evaluateAll((as) => as.map((a) => a.href))) expect(href).toMatch(/^https:\/\//);
});

test('around me at three spots; Map, Both and List views; fallback when nothing is near', async ({ page }) => {
  for (const pos of ['uws', 'midtown', 'village']) {
    await go(page, '#/around', '2026-12-15T21:10', pos);
    await expect(page.locator('.row').first()).toBeVisible();
    for (const w of await page.locator('.row .walk').allInnerTexts()) expect(parseInt(w, 10)).toBeLessThanOrEqual(10);
  }
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(page.locator('.row')).toHaveCount(0);
  await expect(page.locator('.around-map')).toBeVisible();
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(page.locator('.around-map')).toHaveCount(0);
  await page.getByRole('button', { name: 'Both', exact: true }).click();
  await go(page, '#/around', '2026-12-15T21:10', 'far');
  await expect(page.getByText('Nothing within 10 min. Nearest options:')).toBeVisible();
});

test('place card: Go link has destination only; rating survives a reload', async ({ page }) => {
  await go(page, '#/place/restroom/r-001');
  const href = await page.locator('.big-go').getAttribute('href');
  expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=40\.777900%2C-73\.981000&travelmode=walking$/);
  await page.getByRole('button', { name: '4 stars' }).click();
  await page.reload(); await page.waitForSelector('main');
  await expect(page.getByRole('button', { name: '4 stars' })).toHaveAttribute('aria-pressed', 'true');
});

test('location denied: the spot picker opens and works', async ({ browser }) => {
  const ctx = await browser.newContext({ permissions: [] });
  const page = await ctx.newPage();
  await page.goto('?data=sample&now=2026-12-15T21:10#/around');
  await page.waitForSelector('main');
  await expect(page.getByText('Where are you?').first()).toBeVisible();
  await page.locator('.empty .btn, .sheet').first().click().catch(() => {});
  if (!(await page.locator('.sheet').isVisible())) await page.locator('.where').click();
  await page.locator('.sheet').getByRole('button', { name: 'Lincoln Center' }).click();
  await expect(page.locator('.where')).toContainText('Lincoln Center');
  await expect(page.locator('.row').first()).toBeVisible();
  await ctx.close();
});

test('clock: late night, after 2 AM, Christmas Day and New Year', async ({ page }) => {
  await go(page, '#/restrooms', '2026-12-18T23:30');
  await expect(page.locator('.row', { hasText: 'Sample Diner Late Night' })).toBeVisible(); // Fri 11:00-02:00
  await go(page, '#/restrooms', '2026-12-19T02:05', 'midtown');
  await expect(page.locator('.row', { hasText: 'Sample Diner Late Night' })).toHaveCount(0);
  await go(page, '#/restrooms', '2026-12-25T12:00');
  await expect(page.locator('.row', { hasText: 'Sample Cafe Amsterdam Ave' })).toHaveCount(0); // Dec 25 override
  await go(page, '#/jazz', '2026-12-31T21:00');
  await expect(page.locator('.show').first()).toBeVisible();
});

test('back button returns to the previous screen inside the app', async ({ page }) => {
  await go(page, '#/');
  await nav(page, '#/restrooms');
  await page.locator('.row').first().click();
  await expect(page.locator('.place h2')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.topbar h1')).toHaveText('Restrooms');
  await page.locator('.back').click();
  await expect(page.locator('.door')).toHaveCount(4);
});

test('accessibility scan: no serious or critical issues on each screen', async ({ page }) => {
  for (const hash of ['#/', '#/restrooms', '#/jazz', '#/around', '#/todo', '#/place/restroom/r-001', '#/place/todo/p-001', '#/settings']) {
    await go(page, hash);
    await page.waitForTimeout(500);
    const r = await new AxeBuilder({ page }).exclude('.leaflet-container').analyze();
    const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    expect(bad.map((v) => `${hash} ${v.id}: ${v.help}`)).toEqual([]);
  }
});

test('offline: every screen and the saved map work with no network; Go opens the in-app map', async ({ page, context }) => {
  await go(page, '#/');
  await swReady(page);
  await page.getByRole('button', { name: /Save map for offline use/ }).click();
  await expect(page.locator('.banner')).toContainText('Offline map saved', { timeout: 30000 });
  await context.setOffline(true);
  await page.reload(); await page.waitForSelector('main');
  await expect(page.locator('.pin').first()).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.leaflet-tile-container canvas').first()).toBeVisible();
  for (const hash of ['#/restrooms', '#/jazz', '#/around', '#/settings']) { await nav(page, hash); await expect(page.locator('main')).not.toBeEmpty(); }
  await nav(page, '#/place/restroom/r-001');
  await expect(page.locator('.big-go')).toHaveAttribute('href', '#/place/restroom/r-001/map');
  await page.locator('.big-go').click();
  await expect(page.locator('.full-map')).toBeVisible();
  await page.screenshot({ path: 'docs/proof/e2e-offline-go-map.png' });
  await context.setOffline(false);
});

test('offline without the saved map: Go falls back to the Google Maps link', async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await go(page, '#/place/restroom/r-001');
  await swReady(page);
  await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector('main');
  await expect(page.locator('.big-go')).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/dir\//);
  await ctx.close();
});

test('data update: new version offered by a banner; broken data is ignored', async ({ page }) => {
  const file = 'data/sample.json';
  const original = readFileSync(file, 'utf8');
  try {
    await go(page, '#/');
    await swReady(page);
    const d = JSON.parse(original); d.dataVersion = 'sample-2'; d.restrooms[0].name = 'Updated Hotel Lobby';
    writeFileSync(file, JSON.stringify(d));
    await page.reload(); await page.waitForSelector('main');
    await expect(page.locator('.banner')).toContainText('New data available', { timeout: 10000 });
    await page.getByRole('button', { name: 'Refresh' }).click();
    await nav(page, '#/restrooms');
    await expect(page.locator('.row .name').first()).toHaveText('Updated Hotel Lobby');
    writeFileSync(file, '<html>Wi-Fi login</html>');
    await page.reload(); await page.waitForSelector('main');
    await nav(page, '#/restrooms');
    await expect(page.locator('.row .name').first()).toHaveText('Updated Hotel Lobby'); // last good copy kept
  } finally {
    writeFileSync(file, original);
  }
});

test('service worker registers and validates data under the /nyc-trip-app/ path', async ({ page }) => {
  test.skip(!!process.env.BASE_URL, 'local only; the live check covers the real path');
  await page.goto(`http://localhost:8081/nyc-trip-app/${Q()}#/restrooms`);
  await page.waitForSelector('.row');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).scope);
  expect(scope).toBe('http://localhost:8081/nyc-trip-app/');
  await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const cached = await page.evaluate(async () => !!(await (await caches.open('data')).match('http://localhost:8081/nyc-trip-app/data/sample.json')));
  expect(cached).toBe(true);
});

test('installable: manifest with icons, standalone display, service worker in control', async ({ page }) => {
  await go(page, '#/');
  const m = await (await page.request.get('manifest.json')).json();
  expect(m.display).toBe('standalone');
  expect(m.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  await swReady(page);
});

test('things to do and Coinstar: grouped list, place card with address, pins on the map', async ({ page }) => {
  await go(page, '#/todo');
  await expect(page.locator('.topbar h1')).toHaveText('Things to do');
  await expect(page.locator('.row', { hasText: 'Sample Deco Lobby' })).toBeVisible();
  await page.getByRole('button', { name: 'Coinstar', exact: true }).click();
  await expect(page.locator('.row', { hasText: 'Coinstar: Sample Market' })).toBeVisible();
  await page.locator('.row').first().click();
  await expect(page.locator('.facts')).toContainText('3 Sample St');
  await go(page, '#/');
  await expect(page.locator('.pin-todo').first()).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.pin-coin').first()).toBeVisible();
});

test('published data loads without the sample switch', async ({ page }) => {
  await page.goto('?now=2026-12-26T14:00&lat=40.7850&lng=-73.9510#/todo');
  await expect(page.locator('.row', { hasText: 'Chrysler Building' })).toBeVisible();
  await expect(page.locator('.row', { hasText: 'Sample' })).toHaveCount(0);
});
