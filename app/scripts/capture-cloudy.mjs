/* Capture Cloudy in the garage from four angles, for a visual check. */
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';

const outDir = 'visual-out/cloudy';
mkdirSync(outDir, {recursive: true});

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
         '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage']
});
const page = await browser.newPage({viewport: {width: 720, height: 620}, deviceScaleFactor: 1});
await page.goto('https://weedcommerce-kart.higgsfield.app/?unlock=1', {waitUntil: 'load'});
await page.waitForFunction(() => !!window.__dv && !!document.querySelector('[data-driver="14"]'), null, {timeout: 90000});
await page.click('[data-driver="14"]');
await page.waitForTimeout(700);

const el = await page.$('#driverCanvas');
for (const deg of [0, 90, 180, 270, 45, 135]) {
  await page.evaluate((d) => {
    const dv = window.__dv;
    dv.pivot.rotation.y = d * Math.PI / 180;
    dv.pivot.updateMatrixWorld(true);
  }, deg);
  await page.waitForTimeout(260);
  await el.screenshot({path: join(outDir, `cloudy-${String(deg).padStart(3, '0')}.png`)});
  console.log('captured', deg);
}
await browser.close();
