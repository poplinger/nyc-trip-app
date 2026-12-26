export const Q = (now = '2026-12-15T21:10', pos = 'uws') => {
  const P = { uws: [40.7781, -73.9817], midtown: [40.7595, -73.9880], village: [40.7348, -74.0012], far: [40.7010, -74.0120] }[pos];
  return `?data=sample&now=${now}&lat=${P[0]}&lng=${P[1]}`;
};
export async function go(page, hash, now, pos) {
  await page.goto(`${Q(now, pos)}${hash}`);
  await page.waitForSelector('main');
}
export async function nav(page, hash) {
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.waitForTimeout(250);
}
export async function swReady(page) {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}
