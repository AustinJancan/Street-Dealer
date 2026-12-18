# Kart card capture — reliable workflow

How to re-render kart cards without wasting a batch on empty frames.

## The failure this replaces

`cardShot` returns `null` until the turntable renderer exists. That renderer is
created lazily in `initDriverView`, after ~60 MB of GLB models load, so a fixed
sleep is a coin flip: 5 s worked once and produced four `empty` captures the next
time. Never gate a batch on `setTimeout`.

## 1. Wait for readiness, do not guess

```js
await new Promise(r => setTimeout(r, 4000));            // boot the page at all
while (!window.__game.cardReady()) {                    // renderer AND rig exist
  await new Promise(r => setTimeout(r, 400));
}
```

`cardReady()` is true only when both the renderer and the turntable rig are up.
If it never becomes true, call `cardInit(driverIndex)` once and re-check — it
builds both on demand and returns the same boolean.

## 2. Capture

```js
const url = window.__game.cardShot(i, 0, 720, 405, 'image/jpeg', 0.86, 'kart');
```

- `i` — kart index 0–11
- `0` — driver index, irrelevant for kart-only but required positionally
- `720, 405` — exact output size (the capture pins pixel ratio 1; without that the
  export comes back 900×506)
- `'image/jpeg', 0.86` — the compression the deployed cards use
- `'kart'` — hides the driver; **omit it and you get the full rig with a head in
  the kart**, which is exactly the bug this argument exists to prevent

## 3. Treat null as retry, never as a result

```js
let url = null;
for (let attempt = 0; attempt < 3 && !url; attempt++) {
  if (!window.__game.cardReady()) window.__game.cardInit(0);
  await new Promise(r => setTimeout(r, 600));
  url = window.__game.cardShot(i, 0, 720, 405, 'image/jpeg', 0.86, 'kart');
}
if (!url) { failures.push(i); continue; }        // never write a blank card
```

A null is "rig not ready", not "this kart has no art". Retrying costs a second; a
blank card costs a re-render of the whole row.

## 4. Validate before uploading

- decoded size **720×405**
- base64 length implying **≥ 9 KB** of JPEG; below that the frame is flat
- for kart-only, spot-check that no head is visible — the tell is a file close in
  size to the previous kart's, which means the selection didn't take

## 5. Batch size

Four cards per call. Twelve in one call exceeds the capture window; that is what
produced the timed-out runs. Batches: `0–3`, `4–7`, `8–11`.

## 6. Upload and pull

`POST /api/cards/put?k=<IDENTITY_SECRET>` with `{key: 'kartonly_' + i, b64}` while
the batch runs; then pull each key into `app/public/assets/cards/`. The relay is
temporary and is deleted once the row is written. See `docs/card-render-spec.md`
for the size bands and naming.
