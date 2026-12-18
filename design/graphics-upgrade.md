# Graphics and course UI upgrade
Preserve latest three-track game, weapons, soundtrack, controls and race rules. Upgrade only presentation.

Observed defects: road ignores the supplied asphalt texture (ribbon function lacks map and UV handling); oversized sun washes sky; course cards have no unique artwork; driver text cramped; HUD speed/fire compete for space.

Changes: UV-mapped asphalt, night wet-surface roughness, darker rich palettes, restrained sky disc/glow, separate night facade emissive windows, sandstone strata texture, patterned sea. No new meshes generated or new gameplay systems.

Course picker: three bespoke vector course illustrations, large selected-course hero with accurate track outline and theme metadata, larger cards and four driver portraits. Responsive scrolling menu and persistent launch controls. HUD: high-contrast instrument panels, course accent, progress strip, separated fire control.

Verification: existing logic tests unchanged, build, browser DOM/interaction checks for each course, visual view of race, responsive dimensions and overflow checks. Hosted browser uses software rendering; record measured FPS without claiming physical-device performance.
