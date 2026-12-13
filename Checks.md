# Checking Fernfall Horizons · Vista

The local HTML passed the terrain, WebGL, controls, test flight, touch, editing and save checks. The Browser plugin was unavailable. The project’s Playwright tests used Chromium on Windows, opening Fernfall-Vista.html directly from disk. Desktop viewports were 1280 × 720 and 1920 × 1080. Simulated touch used 390 × 844 and 844 × 390.

## Compare two computers

Use the same file and the same graphics preset. Open Settings, check the render resolution and select Test flight. A brief warm-up is excluded from the eight timed seconds. The route covers 160 m along Pine valley, drifting sideways and climbing near the end. The average counts frames over real elapsed time. The second number is the 95th percentile of the frame intervals. A smaller time means the slower frames generally finished sooner.

The frame rate depends on background activity and display refresh rate. Compare runs at the same render resolution and preset. The GPU name identifies the WebGL renderer when the browser exposes one. A privacy setting can hide it.

## Verification

| Check | Result |
| --- | --- |
| Identity, first frame and console | Passed. The expected local URL and title loaded, the canvas rendered, controls appeared, and there were no error overlays, warnings, page errors or external HTTP requests in the browser tests. |
| Graphics controls | Passed. Switched presets, varied density at a fixed distance, moved each distance slider and checked the scene object counts. Switched lighting effects and returned to Performance. |
| Test flight | Passed. Read live FPS, finished the route and checked the results and restored camera. Also cancelled with Escape on PC and by tapping Cancel on touch. |
| Water | Passed the controlled depth test. The browser drew red ground 2 cm above and below blue water at 32 camera heights near 320 m. The former projection gave 27 incorrect results out of 64. The adjusted projection gave zero. The test reproduces the depth comparison with solid colours. The game’s real lagoon was also checked visually from sea level and above. |
| Terrain | Passed 14,784 shared-edge checks and 39,654 blend samples. Also checked tunnel geometry, travel, edits, undo and clearance around a thin elevated sculpture. |
| Tree fade | Passed. With camera and wind fixed, both pine models kept their own pixel outlines while their opacity changed. |
| Normal play | Passed walking, flight, sound controls, atlas travel, touch stick, swiping, digging, building, undo, saving and reloading a distant edit. |

The tests do not rule out every kind of shoreline shimmer or a hitch while generating a new area. A physical phone, the second computer, a forced second GPU, the optional LAN helper and long sessions were outside these checks.

## Reproduce

Use Node.js 22 or later. Run in a fresh copy. Tests create screenshots and saved HTML files in the current folder. Building replaces Fernfall-Vista.html. Keep personal builds elsewhere.

```sh
npm ci
npm run build
npx playwright install chromium
npm test
npm run test:flight
```

If you already have Chromium, set FERNFALL_BROWSER to its executable path and skip the browser install. The tests assume the shipped seed, labels and game rules. To include a mid-flight screenshot run `node vista-test.mjs capture`. Screen capture can affect performance measurements.

For the previous comparison script, supply the earlier Fernfall-Horizons-Forests.html alongside this build or set FERNFALL_PREVIOUS to its path. Run `node benchmark.mjs compare`. This replaces custom game logic with a scripted camera and writes JPEGs. Use an unmodified file for comparison.
