/* Capture the UI a player sees with every star earned (60/60). */
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';

const outDir = 'visual-out/allstars';
mkdirSync(outDir, {recursive: true});

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const page = await browser.newPage({viewport: {width: 390, height: 844}, deviceScaleFactor: 2});
await page.goto('https://weedcommerce-kart.higgsfield.app/?unlock=1', {waitUntil: 'load', timeout: 150000});
await page.waitForFunction(() => !!document.querySelector('[data-track]'), null, {timeout: 150000});

/* Every circuit: all three objectives plus the gold star. */
await page.evaluate(() => {
  const stars = {};
  for (let i = 0; i < 15; i++) stars[i] = {place: true, time: true, goal: true, gold: true};
  localStorage.setItem('sd-career.v1', JSON.stringify({stars, seen: {}, shift: 0}));
});
await page.reload({waitUntil: 'load'});
await page.waitForFunction(() => !!document.querySelector('[data-driver]'), null, {timeout: 150000});
await page.waitForTimeout(5000);
await page.screenshot({path: `${outDir}/garage-60stars.png`});
console.log('garage captured');

/* The career board. */
await page.evaluate(() => { const b = document.getElementById('careerBtn'); if (b) b.click(); });
await page.waitForTimeout(2800);
await page.screenshot({path: `${outDir}/dispatch-60stars.png`});
console.log('dispatch captured');

await browser.close();
