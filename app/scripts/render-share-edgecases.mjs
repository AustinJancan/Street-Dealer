/* Rank-badge and hostile-username renders for the share cards. */
import {chromium} from 'playwright';
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const outDir = 'visual-out/sharecards2';
mkdirSync(outDir, {recursive: true});

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const page = await browser.newPage({viewport: {width: 900, height: 700}});
await page.goto('https://weedcommerce-kart.higgsfield.app/?unlock=1', {waitUntil: 'load', timeout: 120000});
await page.waitForFunction(() => !!window.__dv && document.querySelectorAll('[data-driver]').length > 0, null, {timeout: 120000});
await page.waitForTimeout(2500);

const cases = [
  {tag: 'rank1', nick: 'CLOUD CHASER', rank: 1, time: 41.23},
  {tag: 'rank2', nick: 'CLOUD CHASER', rank: 2, time: 41.88},
  {tag: 'rank3', nick: 'CLOUD CHASER', rank: 3, time: 42.05},
  {tag: 'long20', nick: 'MAXIMILIANTHUNDERPAW', rank: 1, time: 41.23},
  {tag: 'emoji', nick: '🌩️ CLOUDY 🌿', rank: 2, time: 41.88},
  {tag: 'special', nick: 'C$oudy_#42!!', rank: 3, time: 42.05}
];

await page.click('[data-driver="14"]');
await page.waitForTimeout(400);

const report = [];
for (const c of cases) {
  await page.evaluate((k) => {
    window.__identity.setNick(k.nick);
    window.__lapShareData = {
      track: 0,
      rows: [{nick: k.nick, time: k.time}, {nick: 'MOSSBACK', time: 42.31}, {nick: 'NIGHTOWL', time: 43.02}],
      mine: {rank: k.rank, time: k.time}
    };
  }, c);
  for (const tall of [true, false]) {
    const shot = await page.evaluate(async (t) => {
      const dataUrl = await window.__lapCard(t);
      const check = await window.__lapAvatarCheck(t);
      return {dataUrl, check};
    }, tall);
    const tag = tall ? 'story' : 'feed';
    const file = join(outDir, `${c.tag}-${tag}.png`);
    const b64 = (shot.dataUrl || '').split(',')[1] || '';
    writeFileSync(file, Buffer.from(b64, 'base64'));
    report.push({case: c.tag, variant: tag, nick: c.nick, rank: c.rank, avatarSpread: shot.check ? shot.check.spread : null, bytes: b64.length});
  }
  console.log('rendered', c.tag);
}
writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 1));
console.log('cards', report.length, 'avatars flat:', report.filter(r => (r.avatarSpread ?? 0) < 12).length);
await browser.close();
