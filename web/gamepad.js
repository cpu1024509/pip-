(function (root) {
  "use strict";
  const pressed = (pad, i) =>
    Boolean(
      pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.5),
    );
  const trigger = (pad, i) => pad.buttons[i] && pad.buttons[i].value;
  function supported(pad) {
    if (
      !pad ||
      pad.connected === false ||
      pad.mapping !== "standard" ||
      !pad.axes ||
      pad.axes.length < 2 ||
      !pad.buttons ||
      pad.buttons.length < 16
    )
      return false;
    return (
      [pad.axes[0], pad.axes[1]].every(
        (x) => Number.isFinite(x) && Math.abs(x) <= 1,
      ) &&
      [trigger(pad, 6), trigger(pad, 7)].every(
        (x) => Number.isFinite(x) && x >= 0 && x <= 1,
      )
    );
  }
  function command(x, r2, l2, previous = "", activeTrigger = "") {
    if (r2 > 0.05 && l2 > 0.05)
      return { direction: "", power: 0, conflict: true, activeTrigger: "" };
    const source =
      r2 > (activeTrigger === "F" ? 0.05 : 0.08)
        ? "F"
        : l2 > (activeTrigger === "B" ? 0.05 : 0.08)
          ? "B"
          : "";
    const steering =
      Math.abs(x) >= (previous === "L" || previous === "R" ? 0.25 : 0.35);
    if (!source && !steering)
      return { direction: "", power: 0, conflict: false, activeTrigger: "" };
    const power = Math.max(
      5,
      Math.min(
        100,
        Math.round((source ? (source === "F" ? r2 : l2) : Math.abs(x)) * 20) *
          5,
      ),
    );
    return {
      direction: source || (x < 0 ? "L" : "R"),
      ...(source && Math.abs(x) > 0.15
        ? {
            steering: Math.round(
              Math.sign(x) *
                65 *
                (0.5 * ((Math.abs(x) - 0.15) / 0.85) +
                  0.5 * Math.pow((Math.abs(x) - 0.15) / 0.85, 3)),
            ),
          }
        : {}),
      power,
      conflict: false,
      activeTrigger: source,
    };
  }
  class Controller {
    constructor() {
      this.enabled = false;
      this.index = -1;
      this.id = "";
      this.previous = [];
      this.reset();
    }
    reset() {
      this.requireNeutral = true;
      this.wasReady = false;
      this.lastDirection = "";
      this.activeTrigger = "";
      this.releaseReported = false;
    }
    enable(pad) {
      if (!supported(pad)) return false;
      this.enabled = true;
      this.index = pad.index;
      this.id = pad.id;
      this.previous = pad.buttons.map((_, i) => pressed(pad, i));
      this.reset();
      return true;
    }
    disable() {
      this.enabled = false;
      this.reset();
    }
    update(pads, context) {
      if (!this.enabled) return [];
      const pad = Array.from(pads || []).find(
        (p) => p && p.index === this.index && p.id === this.id,
      );
      if (!supported(pad)) {
        this.disable();
        return [
          {
            type: "stop",
            reason:
              "Controller disconnected or invalid trigger input. Re-enable explicitly.",
          },
        ];
      }
      const current = pad.buttons.map((_, i) => pressed(pad, i)),
        before = this.previous,
        edge = (i) => current[i] && !before[i];
      this.previous = current;
      const r2 = trigger(pad, 7),
        l2 = trigger(pad, 6),
        released = r2 <= 0.05 && l2 <= 0.05,
        neutral = Math.max(Math.abs(pad.axes[0]), Math.abs(pad.axes[1])) <= 0.2;
      if (!context.focused) {
        this.reset();
        return [{ type: "stop", reason: "Controller window lost focus" }];
      }
      if (edge(1)) {
        this.reset();
        return [{ type: "stop", reason: "Controller STOP · Circle" }];
      }
      if (edge(17)) {
        this.reset();
        return [{ type: "mode" }];
      }
      const actions = [];
      // D-pad indicators are independent of stick/trigger driving.
      if (current[14] !== current[15]) {
        if (edge(14)) actions.push({ type: "indicator", side: 1 });
        if (edge(15)) actions.push({ type: "indicator", side: 2 });
      }
      if (edge(0) && neutral && released) actions.push({ type: "arm" });
      if (neutral && released && current[12] !== current[13]) {
        if (edge(12)) actions.push({ type: "speed", delta: 1 });
        if (edge(13)) actions.push({ type: "speed", delta: -1 });
      }
      if (neutral && released) {
        if (edge(2)) actions.push({ type: "light", control: "headlights" });
      }
      if (!context.ready) {
        this.requireNeutral = true;
        this.lastDirection = "";
        this.activeTrigger = "";
        this.wasReady = false;
        if (
          context.releaseHold &&
          neutral &&
          released &&
          !this.releaseReported
        ) {
          actions.push({ type: "release" });
          this.releaseReported = true;
        }
        actions.push({ type: "direction", direction: "", power: 0 });
        return actions;
      }
      this.releaseReported = false;
      if (!this.wasReady) this.requireNeutral = true;
      this.wasReady = true;
      if (this.requireNeutral) {
        if (neutral && released) this.requireNeutral = false;
        this.lastDirection = "";
        this.activeTrigger = "";
        actions.push({ type: "direction", direction: "", power: 0 });
        return actions;
      }
      const next = command(
        pad.axes[0],
        r2,
        l2,
        this.lastDirection,
        this.activeTrigger,
      );
      if (next.conflict) {
        this.requireNeutral = true;
        this.lastDirection = "";
        this.activeTrigger = "";
        actions.push({ type: "direction", direction: "", power: 0 });
        return actions;
      }
      this.lastDirection = next.direction;
      this.activeTrigger = next.activeTrigger;
      actions.push({
        type: "direction",
        direction: next.direction,
        power: next.power,
        ...(next.steering ? { steering: next.steering } : {}),
      });
      return actions;
    }
  }
  const api = { supported, command, Controller };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PipGamepad = api;
})(typeof window !== "undefined" ? window : globalThis);
