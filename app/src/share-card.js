/* Shareable result card (1200x630) — drawing + copy helpers.
 * The pure helpers (placeLabel, formatClock, buildCaption, cardFileName) are unit
 * tested; drawResultCard only needs a 2D canvas and optional pre-loaded images.
 */
export const CARD_W = 1200, CARD_H = 630;
export const SHARE_HOST = 'weedcommerce-kart.higgsfield.app';
export const SHARE_URL = 'https://' + SHARE_HOST + '/?daily=1';

export function placeLabel(n) {
  const v = Math.max(1, Math.floor(Number(n) || 1));
  const m = v % 100;
  const suf = (m >= 11 && m <= 13) ? 'TH' : ({1: 'ST', 2: 'ND', 3: 'RD'})[v % 10] || 'TH';
  return v + suf;
}

/* m:ss.cc — matches the in-game clock. */
export function formatClock(sec) {
  const s = Number(sec);
  if (!Number.isFinite(s) || s < 0) return '--:--.--';
  const total = Math.round(s * 100);
  const m = Math.floor(total / 6000), r = total % 6000;
  return m + ':' + String(Math.floor(r / 100)).padStart(2, '0') + '.' + String(r % 100).padStart(2, '0');
}

export function modeBadgeText(d) {
  return d.daily ? 'DAILY TRACK CHALLENGE \u00b7 ' + (d.dateLabel || '') : 'STREET DEALER';
}

export function buildCaption(d) {
  const place = placeLabel(d.place);
  const t = formatClock(d.time);
  if (d.daily) {
    return 'I got ' + place + ' on today\u2019s Street Dealer Daily Challenge \u2014 ' + d.track + ' in ' + t
      + (d.newBest ? ' (new daily best!)' : '') + '. Think you can beat it? \ud83c\udfc1';
  }
  return 'I took ' + place + ' at ' + d.track + ' on Street Dealer \u2014 ' + t + '. Think you can beat me? \ud83c\udfc1';
}

export function cardFileName(d) {
  const slug = String(d.track || 'race').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return 'street-dealer-' + (d.daily ? 'daily-' : '') + slug + '-' + placeLabel(d.place).toLowerCase() + '.png';
}

const DISPLAY = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
const BODY = '"DM Sans", Arial, sans-serif';
const GOLD = '#ffd166', EMERALD = '#3ee6a0';

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/* Letter-spaced text without relying on ctx.letterSpacing (missing in Safari). */
function spaced(g, text, x, y, sp, align) {
  const chars = Array.from(text);
  const widths = chars.map(c => g.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + sp * Math.max(0, chars.length - 1);
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  const prev = g.textAlign;
  g.textAlign = 'left';
  chars.forEach((c, i) => { g.fillText(c, cx, y); cx += widths[i] + sp; });
  g.textAlign = prev;
  return total;
}

function fitFont(g, text, weight, maxPx, minPx, maxW, family) {
  let px = maxPx;
  for (; px > minPx; px -= 2) { g.font = weight + ' ' + px + 'px ' + family; if (g.measureText(text).width <= maxW) break; }
  g.font = weight + ' ' + px + 'px ' + family;
  return px;
}

/* d: {daily, dateLabel, track, driver, driverNumber, place, time, bestLap, score, newBest, accent}
   imgs: {portrait?: CanvasImageSource, mark?: CanvasImageSource} */
export function drawResultCard(canvas, d, imgs = {}) {
  canvas.width = CARD_W; canvas.height = CARD_H;
  const g = canvas.getContext('2d');
  const W = CARD_W, H = CARD_H;
  g.textBaseline = 'alphabetic';

  /* ground: deep emerald with a gold glow top-right and an emerald glow bottom-left */
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#031109'); bg.addColorStop(0.55, '#07271b'); bg.addColorStop(1, '#0a1a14');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  let rg = g.createRadialGradient(1060, 60, 10, 1060, 60, 520);
  rg.addColorStop(0, 'rgba(255,209,102,.20)'); rg.addColorStop(1, 'rgba(255,209,102,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  rg = g.createRadialGradient(120, 600, 10, 120, 600, 560);
  rg.addColorStop(0, 'rgba(62,230,160,.20)'); rg.addColorStop(1, 'rgba(62,230,160,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);

  /* arcade speed-stripes */
  g.save();
  g.beginPath(); g.rect(0, 0, W, H); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.028)'; g.lineWidth = 16;
  for (let x = -H; x < W + H; x += 56) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H * 0.62, 0); g.stroke(); }
  g.restore();

  /* chequered ribbon along the top edge */
  const sq = 12;
  for (let i = 0; i * sq < W; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,209,102,.85)' : 'rgba(255,255,255,.08)';
    g.fillRect(i * sq, 0, sq, sq / 2);
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.08)' : 'rgba(255,209,102,.85)';
    g.fillRect(i * sq, sq / 2, sq, sq / 2);
  }

  /* frame */
  roundRect(g, 18, 26, W - 36, H - 44, 26);
  g.strokeStyle = 'rgba(255,209,102,.55)'; g.lineWidth = 3; g.stroke();
  roundRect(g, 26, 34, W - 52, H - 60, 20);
  g.strokeStyle = 'rgba(62,230,160,.18)'; g.lineWidth = 1.5; g.stroke();

  /* mode badge */
  g.font = '700 25px ' + DISPLAY;
  const badge = modeBadgeText(d);
  let bw = 0; Array.from(badge).forEach(c => { bw += g.measureText(c).width + 3; });
  bw += 44;
  roundRect(g, 60, 58, bw, 46, 23);
  g.fillStyle = 'rgba(255,209,102,.14)'; g.fill();
  g.strokeStyle = 'rgba(255,209,102,.75)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = GOLD;
  spaced(g, badge, 82, 90, 3);

  /* wordmark top-right */
  if (imgs.mark) {
    const mh = 78, mw = mh * ((imgs.mark.width || 307) / (imgs.mark.height || 200));
    try { g.drawImage(imgs.mark, W - 56 - mw, 46, mw, mh); } catch (err) {}
  }

  /* track + driver */
  g.fillStyle = EMERALD; g.font = '700 22px ' + DISPLAY;
  spaced(g, 'TRACK', 62, 156, 5);
  g.fillStyle = '#ffffff';
  fitFont(g, String(d.track).toUpperCase(), '800', 104, 56, 720, DISPLAY);
  g.fillText(String(d.track).toUpperCase(), 60, 238);

  g.fillStyle = EMERALD; g.font = '700 22px ' + DISPLAY;
  spaced(g, 'DRIVER', 62, 292, 5);
  g.fillStyle = d.accent || '#ffffff';
  fitFont(g, String(d.driver).toUpperCase(), '800', 60, 36, 520, DISPLAY);
  const dn = String(d.driver).toUpperCase();
  g.fillText(dn, 60, 346);
  if (d.driverNumber) {
    const w = g.measureText(dn).width;
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '700 34px ' + DISPLAY;
    g.fillText('#' + d.driverNumber, 60 + w + 16, 346);
  }

  /* driver portrait */
  const px = 840, py = 118, pw = 300, ph = 236;
  g.save();
  roundRect(g, px, py, pw, ph, 22); g.clip();
  const pg = g.createLinearGradient(px, py, px + pw, py + ph);
  pg.addColorStop(0, 'rgba(255,255,255,.10)'); pg.addColorStop(1, 'rgba(62,230,160,.14)');
  g.fillStyle = pg; g.fillRect(px, py, pw, ph);
  g.fillStyle = 'rgba(255,255,255,.07)'; g.font = '800 200px ' + DISPLAY; g.textAlign = 'center';
  g.fillText(String(d.driverNumber || ''), px + pw / 2, py + ph - 26);
  g.textAlign = 'left';
  if (imgs.portrait) {
    const iw = imgs.portrait.width || pw, ih = imgs.portrait.height || ph;
    const s = Math.max(pw / iw, ph / ih);
    try { g.drawImage(imgs.portrait, px + (pw - iw * s) / 2, py + (ph - ih * s) / 2, iw * s, ih * s); } catch (err) {}
  }
  g.restore();
  roundRect(g, px, py, pw, ph, 22);
  g.strokeStyle = d.accent || 'rgba(62,230,160,.7)'; g.lineWidth = 3; g.stroke();

  /* position */
  const place = placeLabel(d.place);
  g.save();
  g.shadowColor = 'rgba(255,209,102,.55)'; g.shadowBlur = 36;
  g.fillStyle = d.place === 1 ? GOLD : d.place === 2 ? '#e7f1f6' : d.place === 3 ? '#f0a878' : '#b9ccd5';
  fitFont(g, place, '900', 200, 120, 330, DISPLAY);
  g.fillText(place, 56, 556);
  g.restore();
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '700 22px ' + DISPLAY;
  spaced(g, 'FINAL POSITION', 62, 394, 4);

  /* stats */
  const stats = [['FINISH TIME', formatClock(d.time)], ['BEST LAP', d.bestLap ? formatClock(d.bestLap) : '--'], ['SCORE', Number(d.score || 0).toLocaleString('en-US')]];
  stats.forEach(([k, v], i) => {
    const sx = 420 + i * 245;
    roundRect(g, sx, 440, 225, 118, 16);
    g.fillStyle = 'rgba(8,24,18,.62)'; g.fill();
    g.strokeStyle = 'rgba(62,230,160,.28)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = EMERALD; g.font = '700 20px ' + DISPLAY;
    spaced(g, k, sx + 20, 476, 4);
    g.fillStyle = '#ffffff';
    fitFont(g, v, '800', 58, 34, 190, DISPLAY);
    g.fillText(v, sx + 20, 536);
  });

  /* new daily best */
  if (d.newBest) {
    g.font = '800 28px ' + DISPLAY;
    const t = 'NEW DAILY BEST!';
    let tw = 0; Array.from(t).forEach(c => { tw += g.measureText(c).width + 2; });
    tw += 40;
    roundRect(g, 420, 380, tw, 44, 22);
    const gg = g.createLinearGradient(420, 380, 420 + tw, 424);
    gg.addColorStop(0, '#ffe08a'); gg.addColorStop(1, '#f2b134');
    g.fillStyle = gg; g.fill();
    g.fillStyle = '#1a1200';
    spaced(g, t, 440, 412, 2);
  }

  /* footer */
  g.fillStyle = 'rgba(255,209,102,.35)'; g.fillRect(60, 578, W - 120, 2);
  g.font = '600 25px ' + BODY;
  g.fillStyle = 'rgba(255,255,255,.85)';
  const lead = 'Play today\u2019s track \u2192 ';
  g.fillText(lead, 60, 608);
  const lw = g.measureText(lead).width;
  g.fillStyle = GOLD; g.font = '700 25px ' + BODY;
  g.fillText(SHARE_HOST, 60 + lw, 608);
  g.fillStyle = 'rgba(62,230,160,.9)'; g.font = '600 22px ' + BODY; g.textAlign = 'right';
  g.fillText('Powered by Weedcommerce', W - 60, 608);
  g.textAlign = 'left';
  return canvas;
}
