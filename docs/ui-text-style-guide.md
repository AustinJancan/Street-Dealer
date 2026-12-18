# Street Dealer — UI text style guide

The rule behind every entry here: **a first-time player should never need a second
sentence to understand a label.** If a word only makes sense to someone who has
played kart racers for years, or to someone who has read the code, it is the
wrong word on screen.

Two constraints that shape the copy:

1. **Read at arm's length on a phone.** Labels live in 8–9 px type. Short plain
   words beat precise jargon every time.
2. **Never rename an identifier to fix a label.** Player-facing strings are
   separate from internal names (`LIVERIES`, `career.livery`, `liveryUnlocked`
   stay as they are). A blanket find-and-replace across source once turned
   `career.livery` into `career.paint job` and broke the build — edit display
   strings, not identifiers.

## Forbidden terms and their approved replacements

| Don't write | Write instead | Why |
|---|---|---|
| Liveries / livery | **PAINT JOBS**, or "paint job" | Nobody outside racing sims knows the word. |
| CP | **CHECKPOINT** | Two letters with no meaning on first sight. |
| NO CRATE | **NO ITEM** | "No crate" reads like an error or a missing object. |
| NITRO TANK | **BOOST** | Describes the effect, not the hardware. |
| Crate (as a UI noun for drops) | **ITEM** | Keep "crate" only in flavour text. |
| Loot | **PRIZES** / **ITEMS** | Genre slang; also age-rating noise. |
| Spec / stats sheet | **TUNE** (verb) or name the number | "Spec" is engineering shorthand. |
| Career shift | **NEW SEASON** in player copy | "Shift" is our internal word. |
| Seen (state) | **UNLOCKED** | Internal state name; never show it. |
| Rubber-banding / catch-up | **RIVALS PUSH BACK** | Describes what the player feels. |
| Chassis | **KART BODY** | Plain description of what you see. |
| RNG | **LUCK** | Never expose implementation terms. |
| Asset, render, GLB, mesh | omit entirely | Internal. |

## Words that are allowed

These read clearly to a new player and should not be replaced:

- **KART, DRIVER, CIRCUIT, LAP, STAR, TURBO, DRIFT, TUNE, PIT STOP** — genre
  vocabulary that the game itself teaches within one race.
- **PAINT JOBS** — chosen over "liveries" specifically for this game.
- **THE DISPATCH** — proper noun; the career's name. Not jargon because it is
  always paired with a star count.

## House style for new copy

- **Sentence case in prose, caps for controls.** Buttons and HUD labels are
  uppercase (`RACE THIS CIRCUIT`); explanations are sentence case.
- **Name the consequence, not the mechanism.** "Earn ★ to unlock more paint
  schemes" beats "Livery tiers are gated by career stars".
- **Explain a counter on the same line it appears.** `PAINT JOBS 4/6` carries a
  one-line caption; a bare `4/6` is a puzzle.
- **One idea per caption, under about 45 characters** so it fits one line at the
  8 px caption size.
- **No abbreviations unless the expanded word appears nearby on the same
  screen.** `★` is fine — the star is taught on the first stage card.
- **Say what a button does, not what it is.** `BACK TO THE GARAGE`, not `CANCEL`.

## Review checklist before shipping UI copy

- [ ] Read every new label aloud as if you had never played the game.
- [ ] Any word that needs explaining gets replaced or gets a caption.
- [ ] Counters (stars, paint jobs, tune points) state their own meaning.
- [ ] Changed display strings only — no identifier renames.
- [ ] Build, tests and a version bump for the stylesheet if CSS changed, then
      confirm the strings in the deployed bundle, not just in the source.
