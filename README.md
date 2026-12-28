# KHOJ — work in progress

This is the existing local Three.js/React playground, with experimental Indian police and civilian garment surfaces. It is not a finished game. The original Quaternius archives remain in `assets/`.

## Run

With dependencies already installed, run `npm run dev -- --port 5174` and open http://127.0.0.1:5174/. For a production build run `npm run build`, then `npm run preview -- --host 127.0.0.1 --port 4173` and open http://127.0.0.1:4173/. These addresses bind to the local computer; another device cannot reach that computer through its own `127.0.0.1`.

## Game prototype

The default route opens the game menu. Open `/?mode=game` for the 3D station, `/?mode=investigation` for the existing case testing interface, or `/?mode=playground` for Character Studio. New Game asks before replacing existing case progress; Continue uses the same browser-local Task 05 save. Station position, doors and intro status are saved separately and linked to that investigation. Different browsers or origins (including the production preview port) use separate storage. Do not clear browser data if you want to keep progress.

In the station use WASD or arrows to move, Shift to run, drag (left, right, or touch) to rotate, wheel to zoom, E to interact, B for evidence / red-string corkboard / CCTV & photo lightbox, N for notebook, M for Dehradun travel map, and Escape to pause / settings (volume, graphics DPR, Hinglish/English objectives). On touch screens use the joystick, right-side run and interact buttons, and drag anywhere on the scene to look; the pause menu can show touch controls for desktop testing. The production build (`npm run build`) automatically prunes unused high-res raw textures and duplicate archives from `dist/` while keeping source files intact under `public/`. The introduction can be skipped. Character models still use experimental Quaternius bases; see `reports/character-model-contract.md` for replacing them with Blender-authored assets.

From Pause, choose benchmark instructions and start the foreground 5-second warm-up and 30-second measurement. Set up and perform the selected scenario yourself; the label does not automate it. Results include renderer and resolution and indicate an invalid sample when the tab is hidden or stalls. No hardware benchmark is claimed without a completed measurement.

## Character Studio and Play

Choose a character, visual model, hairstyle, animation and outfit in **Character Studio**. Select 1, 3 or 5 characters for the playground. Changes to each character's appearance are stored locally in this browser. The lower-body and footwear selectors currently change a generated surface palette, not independently modeled trousers or shoes. The fantasy category is for technical testing only.

Choose **Play** for the full viewport and **Exit play** to return to the studio. WASD or arrows move; Shift runs; drag on the scene rotates the camera; the wheel zooms; R or Reset returns to the starting position. E triggers the test interaction when an NPC is nearby. Jump is disabled. The touch joystick, run and interaction controls are available on touch screens; the studio toggle can show touch controls on desktop. Touch and collision behavior need device testing.

## Benchmark and diagnostics

In Performance, select a scenario, arrange the scene manually, and start the benchmark. Keep the browser foregrounded for the 5-second warm-up and 30-second measurement. Scenario labels do not set up or drive the scene. Hidden or stalled samples are invalid. Export JSON or CSV and separately record hardware, console and network errors. See `reports/task-03-04-performance.md` for actual results and limitations.

For loading problems use `/?diagnostics=1`; the separate direct Three.js test is `/?minimal-character=1`. A successful in-app browser test does not establish that standalone Chrome works.

## Extending characters and garments

Register stable identities and model metadata in `src/character-registry.ts`; the current registry falls back from high and medium to available low models. Read `reports/character-model-contract.md` before adding a model: different skeletons, rest poses and clothing require adaptation and validation. Garment generation and styles live in `src/garmentGeometry.ts` and `src/ProceduralOutfit.tsx`; generated surfaces are specific to the current body and cannot automatically fit arbitrary future models. Preserve source assets when preparing versions.

## Checks

Run `npm run build`, then the local structural checks:

```sh
node scripts/check-outfit-compatibility.mjs
node --experimental-strip-types scripts/check-animation-retargeting.mjs
node --experimental-strip-types scripts/check-procedural-clothing.mjs
node --experimental-strip-types scripts/check-character-contract.mjs
```

These do not replace browser interaction, animation, fit or device tests. No historical 37-test smoke suite was found in this checkout. See the reports in `reports/` and prior asset and skeleton notes in `docs/`.

## Investigation case

Open http://127.0.0.1:5174/?mode=investigation for **The Missing Phone**. This standalone React mode does not mount the 3D playground and is playable without WebGL. Select the case, read the complaint, interview people, inspect locations, compare evidence and submit a report using the evidence you choose. The playground is at http://127.0.0.1:5174/?mode=playground.

Progress saves automatically in this browser's local storage. Use **Continue investigation** after reloading; **Restart case** asks for confirmation and replaces the saved progress. If storage is unavailable or a save is incompatible, the app reports the problem and does not silently delete it. Local browser storage is device-specific and can be cleared by the browser.

Run `npm run test:investigation` for the local engine tests and `npm run test:game` for the station interaction and case integration checks. Case content and test coverage are still a POC; details and current limitations are in `reports/task-05-test-results.md`. A developer guide for adding a case is in `reports/task-05-case-authoring.md`.
