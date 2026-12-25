# Pip RC — separate TPBot firmware 2.72.6

**One HEX per project. Only one can be installed on the micro:bit at a time.** Use this project's `index.html` with `Pip_2726.hex`; the other project's page/HEX has a different telemetry identity and is rejected. To change RC ↔ Pet, STOP, save logs, power off the robot, flash the other HEX, then open its matching page. No runtime RC/Pet mode switching.

For **standard ELECFREAKS TPBot using the V1 protocol with micro:bit V2.21**. NOT TPBot Edu/Pro or universal TPBot revision support. No board revision autodetection. Physical operation is **UNVERIFIED**.

## RC-only behaviour

This HEX accepts controller/keyboard driving, not autonomous arming. Physical **A stops only**; it cannot start AUTO. Browser `P1,Q` requests are rejected. A motor-permission guard also denies autonomous state, even if a start flag is set elsewhere. Touchpad click stops/disarms; it never switches into Pet.

Pair the PS5 controller to the PC, connect Pip in this matching page, explicitly enable the controller, release inputs, tick the safe-area box and press X / Arm. A stationary five-second countdown and sampler check precede driving. R2 forward, L2 reverse; trigger + stick curves, stick alone pivots. Both triggers together stop and require release. WASD gives single-direction keyboard control. Full R2 at a selected 100% ceiling and centred stick ramps to a forward `[1,100,100,0]` motor request.

**The default ceiling is still 50% unless a saved speed overrides it.** Select 100% explicitly while stopped if wanted. This split did not silently increase power. Reverse remains capped at35%, stick-only pivot at25%; steering can reduce a wheel. Manual front-distance obstacle avoidance remains OFF as previously requested; the operator must stop for obstacles/edges. Fresh unknown echo is allowed only under the existing browser-manual rules; stale sampler protection remains.

## Common controls and retained functions

Circle, Escape, touchpad click and red STOP disarm. Physical A+B always stops. D-pad Left/Right toggles matrix direction arrows and shared amber headlights without steering; repeating turns it off, opposite direction switches sides. Both TPBot lamps blink together, not independently. Square cycles group headlights. Triangle, R1 and Space are unassigned. Power selections apply while stationary/released and are confirmed by telemetry, not optimistically displayed. Idle faces/Quiet mode never arm or move the robot; warnings retain priority. Logo short-release cycles expression styles while stopped; long-release toggles Quiet mode.

Logging, stored speed preferences, sonar sampling, automatic headlight dark20/bright25 relative thresholds, and previous connection cleanup fixes remain. No microphone interaction or new sounds were added. The old board's photo, firmware copies and unsupported decorative LED output remain absent.

These are separate **fixed-mode builds of the shared reviewed core**, not a claim that every unused opposite-mode helper or model table was removed from the source. Firmware input guards and the motor-permission gate enforce the separation, independently of browser visibility. Shared safety/navigation code is preserved rather than aggressively deleted to save space.

## Install safely

1. Save robot logs before flashing; flashing may affect stored data. Keep your previous release as rollback. Nothing here auto-flashes or auto-erases logs.
2. With TPBot power off, fit the micro:bit correctly. Copy `Pip_2726.hex` to MICROBIT over USB.
3. Extract this ZIP. Open `index.html` outside the Arena preview in desktop Chrome/Edge. Initial Bluetooth permission/pairing still needs you. A remembered-device connection attempt never arms or resumes; no automatic link-loss retries.
4. Securely raise wheels; start at low selected power. Verify boot stopped, direction polarity, release/STOP, A+B, link/controller/focus-loss behaviour and independent power-off. Never touch or push powered wheels.
5. Check stationary sonar against known targets and lamps/arrows. Only then use an enclosed, level, clear floor with no people, pets, edges or drops. Be ready to cut power. Movement timings and straight travel are physically uncalibrated.

### TPBot built-in mode warning

Stay in the TPBot's standby mode for micro:bit control. The manufacturer's guide describes one power-button press for standby, another for its built-in line-tracking/obstacle-avoidance mode, and double press for power-off. **Do not engage that separate built-in driving mode.** A browser/micro:bit STOP must not be assumed to govern it. Consult the exact unit's power controls.

## Hardware facts and limits

- Standard V1 I2C address0x10; motors `[1,abs(left),abs(right),reverse_bits]`, ±100 clamp/round, one locally buffered frame. No mixed V1/V2 commands, encoder/PID feedback or motor acknowledgment claims.
- Equal wheel command proportions100/100; not measured speed, voltage or straightness calibration.
- Group RGB headlights `[0x20,r,g,b]`; automatic thresholds use relative matrix light readings, not lux.
- Sonar P16 trigger / P15 echo INPUT. No P15 decorative LED code. No echo is UNKNOWN, not clear space. The browser schematic is not a camera, measured pose or 3D map.
- No rear/side/cliff sensing or measured-heading/stopping-distance guarantee. Bounded recovery and obstacle checks cannot make an unsafe test area safe.
- Existing software limits:450ms manual direction timeout,600ms browser session lease,800ms page stale telemetry. These are not physical stopping guarantees. Standalone Pet is intentionally not PC-leased.
- Saved speed-only rows remain `2:<level>`. No new preference reset or log erase was added. Check actual selected power after flashing.

## Validation for this project

Native and simulator builds PASS. Flash **464,960 bytes used / 6,080 bytes free**; RAM headroom unknown.

**27 profile-specific compiled-function cases** and **12 mocked-page cases** PASS, including rejected opposite-mode arming/motor state, matching explicit arming, physical buttons, interlocks, epoch/lease handling, STOP, indicators, focus/controller loss and fixed-mode touchpad. The full-power RC forward request is checked.

Profile-appropriate `npm test` PASS, including real headless Chromium layout with mocked Bluetooth, shared connection/GATT/gamepad/remembered-device/sonar tests and40,405 upstream V1 raw wheel-encoder vectors. Old mixed-mode switch tests are not counted as passing; they were replaced with fixed-mode assertions. Source-difference audit shows only the listed mode-boundary functions/release identity changed from2.71.1; navigation/safety algorithms, settings and model tables otherwise remain unchanged. This is not a claim that the entire previous mixed-mode compiled suite was rerun unchanged.

Separate/embedded HEX identity, HEX record checksums/EOF and ZIP integrity checked. See `evidence/` in Source_and_Tests. **No physical TPBot, radio, motor, controller or floor validation was performed.** No claim that previous intermittent Bluetooth/controller symptoms are physically solved.

## Source and reference

Source_and_Tests contains MakeCode Python/TypeScript project, generated target TypeScript, web source, profile tests and evidence. Compiler packages/caches are external and not bundled; compiler helper paths need configuring outside the original workspace. `npm test` needs jsdom/Playwright/Chromium. Build the firmware with MakeCode tooling, then `node tools/build.cjs` embeds the matching HEX into the page.

ELECFREAKS pxt-TPBot2.0.7 pinned commit `75272afaa765f26e5f29ff33480ddf56256f6642`; MIT license and protocol source/provenance included in `reference/tpbot-official/`. V2 is a reference only, not sent.

- https://github.com/elecfreaks/pxt-TPBot/blob/75272afaa765f26e5f29ff33480ddf56256f6642/V1.ts
- https://wiki.elecfreaks.com/en/microbit/microbit-smart-car/microbit-tpbot/TPBot_tianpeng/
