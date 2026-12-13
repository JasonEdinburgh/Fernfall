# Fernfall Horizons · Vista

Fly between pine valleys, mangroves and snowy peaks. Carve a tunnel, build a hillside or turn the world into your own game. Fernfall runs offline in a WebGL 2 browser.

**[Download the player ZIP](https://github.com/JasonEdinburgh/Fernfall/releases/download/v0.4.0/Fernfall-Vista-Player.zip)** · [All releases](https://github.com/JasonEdinburgh/Fernfall/releases) · [Edit the game rules](src/island.js)

- **To play**, extract the player ZIP and open **Fernfall-Vista.html** in a browser with hardware acceleration. No installation or server is needed.
- **To develop**, clone the repository or download the source ZIP, then [build the HTML file](#rebuild-from-source). Start with [AGENTS.md](AGENTS.md) and [src/island.js](src/island.js). A game agent can change the sample game rules without rewriting the renderer.
- **To save a world**, choose **Settings → Save a playable copy**. Keep the downloaded file. Changes belong to that copy and stay on your device.

To explore the new view, click the gear and select **High**. Open the map with **M** and visit **Glacier peaks**. Look across the river to see the distant forest, then try **Pine valley** and skim the treetops. The number in the top right shows frames per second (FPS). A higher number means more frames were drawn in the same time. It refreshes roughly every 0.6 seconds during play. A browser or monitor can limit the result.

## Compare graphics on two computers

1. Open the gear and choose **High**. Check the GPU name and render resolution above **Test flight**. Some browsers hide the GPU name. When comparing two screens, reopen Settings on the other screen to check the renderer again.
2. Select **Test flight**. There is a short warm-up, followed by eight seconds through Pine valley. The game returns to your starting view and shows the average FPS and how long 95% of frames took. Lower frame times are better. Press Escape or Cancel to stop early.
3. For a fair comparison, use the same file, browser, preset and render resolution on both computers. Leave the tab visible and close other demanding games if practical. Repeat with **Ultra**. The result is most useful when you can compare the same run under similar conditions.
4. To keep the horizon and add plants near your feet, start on High, change **Ground cover** to **Dense** and slide **Grass & shrubs** to about **120 m**. The preset changes to Custom. Releasing a slider applies it. Choose a preset to restore its values.

**View distance** controls the landscape and grouped canopy. **Individual trees** adjusts the range at which you can pick out separate trees. **Detailed branches** controls how far the most detailed tree models reach. **Grass & shrubs** controls the range of smaller plants and rocks. **Ground cover** changes their abundance. Lush and Dense add clusters of flowers, grass, reeds, ferns and stones where the habitat suits them. **Reflections & fine shading** also affects the render resolution. Turn it off to save GPU work.

These settings apply to the open copy. Each launch starts on Automatic. A saved game carries your land edits and game rules. GPU names, scores and graphics settings stay out of the downloaded game.

## Try a flight through the arch

Press **F** and hold **Space** briefly to get above the palms. Drag to turn a little to the right, aim through the rock arch and hold **W**. Once you reach open water, climb to see the mountains beyond the lagoon.

| Action | PC controls |
| --- | --- |
| Walk or fly | W A S D or arrow keys. Hold Shift to speed up. |
| Look | Drag, or double-click for continuous mouse control. Escape releases the mouse. |
| Take off or land | F |
| Show or hide FPS | F3 or Settings → Show frame rate |
| Jump or climb | Space |
| Fly down | C |
| Travel | M or the folded map button |
| Change the land | E or Sculpt |
| Undo a change | Ctrl+Z, Command+Z or the curved arrow |
| Sound | The speaker toggles waves, footsteps and bird calls. |
| Adjust graphics or save | Gear button. Performance reduces resolution and skips reflections and some lighting effects. |

## Where to go

The atlas draws the actual terrain around you. The yellow arrow shows your position and heading. Choose a number or a name to arrive in flight. Try **Glacier peaks** for a view across the rivers, **Mangrove maze** to see roots in the shallows, or **Flower meadow** for a place to build. **Home lagoon** takes you back to the original overlook and leaves your changes in place.

Click or tap any unmarked point to fly there. Zoom out with the minus button for a longer trip. Reopening the atlas centres it on your new position, so you can keep travelling well beyond the eleven named lookouts.

## Make a tunnel and keep it

1. Visit **Red mesas**. Fly down to a cliff and face it from a few metres away.
2. Press **E**, choose **Dig** and try a 2 or 3 metre radius. Click the wall, then keep digging into the hollow. Leave some rock overhead. Stay above the waterline to keep it dry.
3. Choose **Build** to grow a ledge or raise a hill. Smaller brushes work well around doorways. Fly while editing, or choose **Done** to explore. Use Undo to take back a stroke.
4. Choose **Settings → Save a playable copy** before closing. A new HTML file downloads with the terrain changes inside it. Open that copy to keep going. It starts at the overlook. Choose **Settings → Fly to last edit** to get back to your project.

There is no automatic save or cloud account. The file grows with each edit. The camera, sound and graphics preferences reset when a file opens. Keep earlier copies under different names if you want to go back to them.

## Play on a phone

Landscape gives the widest view. Use the left stick to move and swipe anywhere on the scenery to look. Tap **Fly** and use the arrows to change altitude. Tap the terrain in Sculpt mode. Some phone file preview apps do not run WebGL or JavaScript. You can use the phone's browser over your home network instead.

1. Build the game from source on your PC or put the downloaded HTML beside the two phone helper files from this repository. Connect both devices to the same trusted private network. The optional helper uses Node.js on the PC and needs no npm install.
2. On Windows double-click **Play on phone.cmd**. On macOS or Linux run `node phone.mjs --lan` from that folder. Choose the number of your home network interface. If unsure, press Enter to cancel.
3. Open the full address shown in the window on the phone, including the letters after the slash. It changes each time. If Windows asks, allow private networks only. A guest Wi-Fi network may block communication between devices.
4. Close the window or press Ctrl+C when finished. While it runs, anyone on that network with the link can open Fernfall-Vista.html. The helper serves that single file and accepts no uploads. It does not publish to the internet. To host one of your saved versions, put a copy in its own folder with the two helper files and name the copy Fernfall-Vista.html.

## Make a game of your own

**Start with `src/island.js`.** Give that small file to an agent for a simple game change. The opening script of the playable HTML contains the same settings and `myGame` function in plain text. You can edit that section in a copy and refresh the browser without installing anything.

> Help me add a treasure hunt to Fernfall Horizons. Change only myGame. Put three floating golden eggs along the beach near the starting lagoon. Pick them up when I get close, show the count using notify and tell me when I have them all. Use the THREE, scene, camera and terrain objects already passed to the function. Return the complete island.js file.

- Try changing the title or flightSpeed. To start a new world, change seed from 7321 to another integer in a clean copy. This changes the surrounding geography, planting and atlas lookouts. A seed is a number that lets the game recreate the same world each time.
- The example in myGame adds a bobbing ball. Use `camera.position` to find the player. Add meshes to `scene`. Return a function to animate them. It receives game time and frame duration in seconds.
- Coordinates are in metres. X points right from the desktop start, Y points up and the opening view faces negative Z. Sea level is 0. Start is at X 0, Z 43. The waterfall is near X −19, Z −23. The rock arch is at X 17, Z −30.
- `terrain.height(x,z)` gives the highest ground. `terrain.ground(x,z,ceiling)` searches down from inside a cave. `terrain.density(x,y,z)` is positive inside solid ground. `terrain.sample(x,z)` describes the original height and climate before brush strokes.
- Use the in-game sculpt tool to keep water, plants, undo and the saved list in sync. Raw terrain.edit calls alone will not update all of them.

### Rebuild from source

Use Node.js 22 or later. Building overwrites Fernfall-Vista.html. Preserve a hand-edited or saved copy under its own name. To work on a saved Horizons landscape, bring its seed, edits and any custom game rules into src/island.js before rebuilding.

```sh
npm ci
npm run build
```

See [Checks.md](Checks.md) for tests and a repeatable flight, [Forest-notes.md](Forest-notes.md) for the renderer and video research, and [Field-notes.md](Field-notes.md) for the biome inventory and design influences.

| File | What it does |
| --- | --- |
| src/island.js | World settings and custom game rules |
| src/climate.js | Land, sea, ridges, valleys, temperature, rain and habitat weights |
| src/field.js | Home lagoon, base height, sculpting history, caves and collision queries |
| src/surface.js | Terrain tiles, transitions between triangle sizes and ground materials |
| src/volume.js | Editable 3D surfaces, tunnel roofs and overhangs |
| src/flora.js | Tree placement, full-size opacity fades, bushes, grass, rocks, flowers and wind |
| src/bark.js and src/crowns.js | Trunk detail and simplified individual tree models |
| src/canopy.js | Groups of distant treetops tied to the ground |
| src/quality.js and src/graphics.js | Presets, custom distances, frame counter and WebGL renderer name |
| src/flight.js | Repeatable eight-second flight and frame timing |
| src/depth.js | Extra depth precision when flying high |
| src/atlas.js | Relief map, zoom and lookouts |
| src/fauna.js | Original dinosaurs and flight paths near home |
| src/world.js and src/lens.js | Sunlight, water, sky, reflections and final shading |
| src/audio.js | Synthesized sound |
| src/game.js | Movement, controls, edit history and export |
| src/index.html and src/style.css | On-screen controls and layout |
| build.mjs | Combines source, dependencies, fonts and sky into one file |

### What changes with distance

The world grows as you move. Distances below are horizontal and measured from the player. Each column gives the far end of a fade. Terrain and grouped treetops blend into haze near the horizon.

| Device and setting | Detailed trees | Individual trees | Horizon |
| --- | ---: | ---: | ---: |
| PC Ultra | 244 m | 800 m | 3,712 m |
| PC High | 174 m | 656 m | 3,200 m |
| PC Automatic | 134 m | 560 m | 2,368 m |
| PC Performance | 96 m | 432 m | 1,472 m |
| Touch Ultra | 156 m | 576 m | 2,496 m |
| Touch High | 104 m | 488 m | 2,048 m |
| Touch Automatic | 68 m | 368 m | 1,248 m |
| Touch Performance | 58 m | 320 m | 1,024 m |

Custom ranges extend to 4,096 m on desktop and 2,816 m on touch. On PC, Automatic can drop to Performance after sustained slow frames. Settings shows the active horizon distance. The touch profile keeps a shorter view to reduce the load.

Nearby ground has a sample every 50 cm, up from every 80 cm in the original. As a point gets farther away it moves gradually toward the simpler surface. Neighbouring points can be partway through the change at different times. The engine then swaps the underlying triangles. Edits and the natural arch keep their small 3D cells so their openings survive.

The game has no built-in island boundary. Very long journeys will eventually run into computer coordinate precision limits. Fast travel can briefly pause while the new area grows. Small plants fade nearby. Individual trees retain their size while their two models crossfade. In the distance the forest becomes groups of crowns. Their outlines can still change as you approach. Many widely separated sculptures in view can slow a device down.

Water stays at sea level. The camera adjusts its depth precision when it has plenty of clear space underneath. Distant ripples blend away as they become smaller than a pixel. The waterfall has a fixed source, so major changes at its lip can interrupt it. Terrain stops the camera. Plants, dinosaurs and decorative rocks allow you to walk through them. The original animals stay near home. There is no sketch importer or weather simulation in this version.

The code, models and landscape were made for Fernfall. The sky was generated for the original game. The HTML includes the Three.js MIT notice and licences for Cormorant Garamond and DM Sans. No Afterlight, Minecraft or Path of Titans code, models or textures are bundled.
