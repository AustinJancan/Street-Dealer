/* Frame-budget audit for the themed prop passes.
   Starts a race on each circuit and reads the renderer's own draw-call and
   instance counters, so the numbers are what the GPU is asked for. */
import {chromium} from 'playwright';

const TRACKS = [
  {i: 0, name: 'Frostbite Pass (snow props)'},
  {i: 2, name: 'Neon Heights (skyline)'},
  {i: 5, name: 'Midnight Grid (skyline)'},
  {i: 12, name: 'Neon Tokyo (torii)'},
  {i: 1, name: 'Coral Cay (control: no new props)'}
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const rows = [];

for (const t of TRACKS) {
  const page = await browser.newPage({viewport: {width: 900, height: 700}});
  await page.goto('https://weedcommerce-kart.higgsfield.app/?unlock=1', {waitUntil: 'load', timeout: 150000});
  await page.waitForFunction(() => !!window.__dv && document.querySelectorAll('[data-track]').length > 0, null, {timeout: 150000});
  await page.waitForTimeout(2000);
  await page.click(`[data-track="${t.i}"]`);
  await page.waitForTimeout(1200);
  const start = await page.$('text=START AS');
  if (start) await start.click();
  await page.waitForTimeout(9000);
  const stats = await page.evaluate(() => (typeof window.__renderStats === 'function' ? window.__renderStats() : null));
  rows.push({track: t.i, name: t.name, ...(stats || {})});
  console.log(t.name, JSON.stringify(stats));
  await page.close();
}

console.log('SUMMARY ' + JSON.stringify(rows, null, 1));
await browser.close();
