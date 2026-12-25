# Pip RC

A remote-control project for the standard ELECFREAKS TPBot V1 and micro:bit V2.

This repository contains the RC build: `Pip_2726.hex` firmware and a browser-based controller.

![Controller](evidence/desktop-dark.png)

## What you need

- An ELECFREAKS TPBot V1
- A micro:bit V2
- A micro:bit USB cable
- An old phone or PC to run the controller
- Chrome or Edge with Web Bluetooth support

## Getting started

1. Use an old PC or laptop to run the controller, or an old phone with a compatible browser and Bluetooth. A spare device is recommended.
2. Save any existing robot data, and keep the previous firmware as a backup.
3. Power off the TPBot and copy `firmware/Pip_2726.hex` onto the micro:bit.
4. Keep the TPBot in standby mode, not its built-in driving mode.
5. Open `index.html` in Chrome or Edge, pair a compatible controller, and connect Pip.
6. Release the controls and test with the wheels raised.
7. Only then test on a clear, enclosed floor away from people, pets, drops, and obstacles.

There is no automatic front-distance obstacle avoidance and no rear or cliff sensing. Stop manually for obstacles and edges.

## Controls

The page supports a compatible gamepad or keyboard. See [READ_ME.md](READ_ME.md) for the full control and safety notes.

## Running locally

Node.js 20 or newer is recommended.

```sh
npm install
npm run build
npm test
```

`npm run build` rebuilds the controller and adds the supplied HEX to the page. It does not compile the firmware.

## Project layout

- `firmware/` — flash-ready micro:bit firmware
- `project/` — MakeCode Python source
- `target-build/` — generated TypeScript for MakeCode
- `web/` — controller page source
- `tools/` — build and test scripts
- `evidence/` — test output and screenshots
- `reference/` — pinned ELECFREAKS TPBot reference sources

## Firmware development

The supplied firmware is already built. `project/main.py` is MakeCode Python, not MicroPython. You can import `target-build/main.ts` and `target-build/official_motors.ts` into MakeCode V2 using the dependencies in `target-build/pxt.json`.

## Notes

This project supports the standard V1 TPBot protocol and micro:bit V2. It does not auto-detect board revisions or support TPBot Edu/Pro configurations. The robot and controller have not been physically verified.

## Source and license

ELECFREAKS source, its MIT license, and pinned provenance are in `reference/tpbot-official/`.
