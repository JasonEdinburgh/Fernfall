# Working on Fernfall Horizons · Vista

Start with README.md and src/island.js. You can usually add a game by changing only myGame. Keep the existing arguments and return a per-frame callback for animation. Use the existing renderer and loop. Preserve offline play, keyboard, touch, free flight, sculpting, undo and save unless the player asks to change them.

The generated Fernfall-Vista.html is a complete game distributed through GitHub Releases. It is ignored by Git. Check its first script for direct edits before rebuilding. Preserve the player's saved seed, custom code and edits. The exporter replaces the edits property on one line. Keep that property on its own line at the end of the island object.

## World generation

- Define geography in world coordinates in src/climate.js or src/field.js. Return the same result at a given seed and position regardless of the camera or the order in which the player travels. Both the atlas and the game call terrain.sample.
- The initial lagoon has a designed coastline. Other regions blend several continuous values. Tree placement uses independent random streams per location. Keep unrelated plants stable when making an edit.
- A future drawn map could supply height and moisture guides in the sampling code, before the independent edit layer. Store coordinates in metres and respect sea level at Y = 0. If the guide changes a large mountain, recompute altitude-dependent climate weights. There is no importer yet.
- Ordinary land uses a height per horizontal point. Solid 3D tiles support the arch and player edits. If you change the morph calculation in src/surface.js, update its shadow version, the matching root placement in src/flora.js and the checks in terrain-test.mjs. Run the tests and look at the result during flight.
- Match both tree models at the same origin, scale and orientation. Keep the paired opacity fades in src/flora.js aligned. Update the terrain displacement in src/canopy.js too if changing ground transitions. Check the settings in src/quality.js and run forest-test.mjs.
- The in-game stamp, refresh and undo handlers in src/game.js keep the ground, vegetation, water, animals and exported history in sync.

For graphics changes, keep the desktop and touch presets within the ranges in src/graphics.js. Use the same camera projection for the main render and the lens depth reconstruction. Preserve the player's camera, brush state, edits and custom game rules around test flights.

Use npm ci, npm run build and the checks described in Checks.md. Adapt the assertions when intentionally changing the world. The optional LAN helper should run only at the player's request.
