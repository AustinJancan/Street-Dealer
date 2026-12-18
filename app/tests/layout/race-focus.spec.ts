import { test, expect } from '@playwright/test';

type RaceBrowser = typeof globalThis & { dispatchEvent(event: Event): void; __qa: {snap(): {tick: number}} };

test('visible focus changes do not pause a solo race and manual pause still works', async ({page}) => {
  test.setTimeout(150000);
  await page.route('**/api/laps/submit', route => route.fulfill({json: {}}));
  await page.goto('/', {waitUntil:'domcontentloaded'});
  await expect(page.locator('#onlineBtn')).toBeVisible({timeout:60000});
  await expect(page.locator('#tourNav button')).toHaveCount(1);
  await page.locator('#onlineBtn').click();
  for(const id of ['netQuick','clubRank','netCreate','netJoin']) await expect(page.locator('#'+id)).toBeVisible();
  await page.locator('#netClose').click();
  await expect(page.locator('#sdShow')).toHaveCount(0);
  await expect(page.locator('#driverCanvas')).toHaveCount(1);
  await page.locator('#start').click();
  await page.waitForFunction("window.__qa?.snap().tick > 30 && document.querySelector('#countdown').hidden");
  const tick = await page.evaluate(() => {
    const before = (globalThis as RaceBrowser).__qa.snap().tick;
    for(let i = 0; i < 4; i++) (globalThis as RaceBrowser).dispatchEvent(new Event('blur'));
    return before;
  });
  await expect(page.locator('#modal')).toBeHidden();
  await page.waitForFunction(t => (globalThis as RaceBrowser).__qa.snap().tick > t, tick);
  await page.locator('#pause').click();
  await expect(page.locator('#modal')).toBeVisible();
  await page.locator('#resume').click();
  await expect(page.locator('#modal')).toBeHidden();
});
