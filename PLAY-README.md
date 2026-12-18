# Street Dealer — Sunset Dispatch

Three-lap 3D arcade delivery race against three AI karts, across three distinct circuits, with crate weapons.

## Play online
https://weedcommerce-kart.higgsfield.app
The hosted game is not listed in the community feed. Account access may be required.

## Play the download
Extract this archive. Serve the `game` folder with a local web server, for example:

    python3 -m http.server 8080 --directory game

Then open http://localhost:8080 in a modern browser with WebGL enabled. Double-clicking index.html is not supported because the game loads models and configuration with fetch.

## Controls
- Automatic cruise — the kart always rolls forward
- Touch: press anywhere and drag. Slide left / right to steer, slide up to surge, slide down to brake. Hard steering charges turbo automatically.
- Desktop: arrows or A / D to steer · Up / W to surge · Down / S to brake · Shift to drift · Space for turbo · P or Esc to pause

Drive through cyan gates for deliveries. Green crystals add turbo. Orange cones and road edges slow you down. Finish all three laps; best time is saved in your browser.

## Included
- Complete static browser game and two textured kart GLBs
- Source game rules and renderer entry for further development
- Four selectable drivers (Vex, Trip, Braidz, Static), plus three rival liveries so no two karts look alike
- Drag-to-drive pad, adaptive resolution and instanced scenery for mobile play
- Three circuits: Sunset Coast, Neon Harbor and Canyon Run
- Weapon crates (leaf canister, red shell, banana) with a FIRE button and homing rival hits
- N64-style soundtrack: a menu loop and a race loop (sound toggle on the menu and in the HUD)

This is a first playable single-player version. It does not include audio, real delivery dispatch or online multiplayer. Automated tests cover the speed model, lap completion and the room protocol.
