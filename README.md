# Pip RC · Material edition 2.72.6

Remote control for the **standard ELECFREAKS TPBot V1 protocol and micro:bit V2.21**. RC only; Pet is a separate project and is not included. Not TPBot Edu/Pro. No board detection or physical verification.

![Dark desktop interface](evidence/desktop-dark.png)

## Use the release

1. Use an old PC or laptop to host the controller, or an old phone that supports a compatible browser and Bluetooth. A spare device is recommended so it is not needed for other tasks.
2. Save any existing robot logs before flashing. Keep your previous working HEX as rollback.
3. Power the robot off and copy `firmware/Pip_2726.hex` onto the micro:bit. No automatic flashing.
4. Open the downloaded `index.html` in desktop Chrome/Edge with Web Bluetooth enabled. Alternatively serve the repository from HTTPS (including GitHub Pages). Embedded previews do not provide Bluetooth.
5. Use TPBot standby, not its built-in driving mode. Pair your controller to your PC, find Pip, release all inputs, confirm a safe area and explicitly arm. Arming has a stationary five-second countdown.
6. First test with wheels securely raised; then a supervised enclosed clear floor, away from edges, people and pets. Never push powered wheels. Escape, Circle or STOP disarms; physical A+B is the fallback if the link fails.

**Manual front-distance obstacle avoidance is OFF. No rear or cliff sensing. You must stop for obstacles and edges.**

## Changes

- Material-inspired rounded surfaces, dark default, persistent light/dark toggle, responsive layouts, keyboard focus indicators. No Google affiliation, remote fonts or analytics.
- New vector TPBot reference and clearer single-distance display. This is a **static 3D-style schematic**, not measured pose, a 3D scan, camera feed or room map. Decorative perspective is not physical scale; distances beyond 200 cm clamp the marker and retain the actual numeric reading. Unknown/stale readings hide the marker.
- Final firmware motor-write permission now also checks the existing live manual-control gate: direction timeout, browser lease, link, release state, epoch and sampler freshness. This is a code-level hardening change, not a claim of repaired physical dropouts.
- Browser STOP stays latched until stopped telemetry; old driving telemetry cannot immediately re-enable inputs. Unexpected autonomous telemetry is rejected. Existing no-auto-arm/link-loss protections remain.
- Default power 50%; selectable ceilings through 100%. Full forward at 100% still requests equal 100/100. Reverse/pivot caps retained. See [full operating notes](READ_ME.md).

## Build and test

Node 20+ recommended. Browser bundle and regression suite:

```sh
npm install
npm run build
npm test
```

The prebuilt `index.html`, HEX and MakeCode emitted test artifact are included. `npm run build` only rebuilds the self-contained page and embeds the existing HEX; **it does not compile firmware**. Tests use mocked peripherals, jsdom and an emitted-code runner, not a real robot.

### Firmware development

`project/main.py` is **MakeCode Python, not MicroPython**. `target-build/main.ts` is the generated release TypeScript and `official_motors.ts` includes the pinned ELECFREAKS driver. You can import these two TypeScript files with the dependencies from `target-build/pxt.json` into micro:bit MakeCode (V2). For CLI development, install MakeCode's `makecode` package and use its `mkc` command in `target-build`:

```sh
cd target-build
mkc build -n
mkc build -j
```

The release used the micro:bit **beta** target, cached MakeCode services and dependencies. A fresh installation or changing target may produce a different binary; **clean-machine firmware reproducibility is not verified**. Preserve the supplied release HEX for known build identity.

`tools/compiler.js` converts MakeCode Python to TypeScript using the cached target worker. After warming the MakeCode cache/dependencies, run `node tools/compiler.js`, inspect `evidence/py2ts.json`, and copy `evidence/generated-main.ts` to `target-build/main.ts` before the native build. Optional environment variables: `PIP_MAKECODE_SERVICE` (languageService module path), `PIP_MKC_CACHE` (cache directory), `PIP_PXT_MODULES` (target dependencies). Then copy native `binary.hex` to `firmware/Pip_2726.hex`, simulator `binary.js` to `evidence/after_emitted.js`, rebuild the page and rerun the suite. Review all firmware changes before flashing.

## Validation for this release

- Full `npm test`: PASS, including 34 emitted RC cases (7 new final-write cases), 16 RC page cases (4 new STOP/theme cases), and 40,405 driver encoder equivalence vectors.
- Chromium screenshots: 1440 px desktop and 390 px mobile, both themes; no horizontal overflow at those widths. Bluetooth is unavailable in that browser test.
- Native flash: 464,988 bytes used, 6,052 free; RAM not measured.
- No physical TPBot, radio, controller, motor, sonar or floor testing. Commands are not measured movement; driver returns are not acknowledgements.

## Hosting

For a hosted controller, enable GitHub Pages for the `main` branch and repository root. No backend is needed. Bluetooth permission and a compatible desktop browser are still required.

## Attribution and licensing

ELECFREAKS source, its upstream MIT license and pinned provenance are in `reference/tpbot-official/`. Do not remove that attribution. No blanket license for the rest of the user project is assigned here; the owner should select one before inviting reuse. GitHub hosting alone does not grant an open-source license.
