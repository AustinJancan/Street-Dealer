/* Render both share-card variants for every character, and check that the
   avatar circle actually contains artwork. Outputs 30 PNGs plus a JSON report. */
import {chromium} from 'playwright';
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const outDir = 'visual-out/sharecards';
mkdirSync(outDir, {recursive: true});

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const page = await browser.newPage({viewport: {width: 900, height: 700}, deviceScaleFactor: 1});
await page.goto('https://weedcommerce-kart.higgsfield.app/?unlock=1', {waitUntil: 'load', timeout: 120000});
await page.waitForFunction(() => !!window.__dv && document.querySelectorAll('[data-driver]').length > 0, null, {timeout: 120000});
await page.waitForTimeout(2500);

await page.evaluate(() => {
  window.__identity.setNick('CLOUD CHASER');
  window.__lapShareData = {
    track: 0,
    rows: [{nick: 'CLOUD CHASER', time: 41.23}, {nick: 'MOSSBACK', time: 42.11}, {nick: 'NIGHTOWL', time: 43.05}],
    mine: {rank: 1, time: 41.23}
  };
});

const names = await page.$$eval('[data-driver] .name', els => els.map(e => e.textContent.trim()));
const report = [];

for (let i = 0; i < names.length; i++) {
  await page.click(`[data-driver="${i}"]`);
  await page.waitForTimeout(500);
  for (const tall of [true, false]) {
    const shot = await page.evaluate(async (t) => {
      const dataUrl = await window.__lapCard(t);
      const check = await window.__lapAvatarCheck(t);
      return {dataUrl, check};
    }, tall);
    const tag = tall ? 'story' : 'feed';
    const file = join(outDir, `${String(i).padStart(2, '0')}-${tag}.png`);
    const b64 = (shot.dataUrl || '').split(',')[1] || '';
    writeFileSync(file, Buffer.from(b64, 'base64'));
    report.push({i, name: names[i], variant: tag, avatarLoaded: shot.check ? shot.check.loaded : false,
                 avatarSpread: shot.check ? shot.check.spread : null, bytes: b64.length});
  }
  console.log('rendered', i, names[i]);
}

writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 1));
const bad = report.filter(r => !r.avatarLoaded || (r.avatarSpread ?? 0) < 12);
console.log('cards:', report.length, 'avatars missing or flat:', bad.length, JSON.stringify(bad.slice(0, 3)));
await browser.close();
