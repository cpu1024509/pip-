(function (root) {
  "use strict";
  const SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
  // Reject mismatched firmware and malformed telemetry before it reaches the UI.
  function parse(line) {
    const p = line.trim().split(",");
    if (
      p.length !== 9 ||
      p[0] !== "T" ||
      p[1] !== "2726" ||
      !["S", "C", "G", "R", "L", "M", "A"].includes(p[3])
    )
      return null;
    for (const i of [2, 4, 5, 6, 7, 8]) if (!/^-?\d+$/.test(p[i])) return null;
    const [epoch, cm, left, right, speed] = [2, 4, 5, 6, 7].map((i) =>
      Number(p[i]),
    );
    if (
      !Number.isSafeInteger(epoch) ||
      epoch < 0 ||
      epoch > 2147483647 ||
      cm < 0 ||
      cm > 1000 ||
      Math.abs(left) > 100 ||
      Math.abs(right) > 100 ||
      ![20, 35, 50, 75, 100].includes(speed)
    )
      return null;
    const packed = Number(p[8]);
    if (!Number.isSafeInteger(packed) || packed < 0 || packed > 8) return null;
    return {
      epoch,
      mode: p[3],
      cm,
      left,
      right,
      speed,
      headlights: Math.floor(packed / 3),
    };
  }

  function direction(keys) {
    const a = [...keys].filter((k) => "wasd".includes(k) && k.length === 1);
    if (a.length !== 1) return "";
    return { w: "F", a: "L", s: "B", d: "R" }[a[0]];
  }
  /** Serializes BLE writes. Only one replaceable movement request is retained.
   * STOP clears queued commands and runs immediately after any in-flight write.
   * A completed write is transport completion, not physical motor feedback. */
  class Writer {
    constructor(write, onError) {
      this.write = write;
      this.onError = onError;
      this.urgent = [];
      this.control = [];
      this.motion = null;
      this.busy = false;
      this.closed = false;
    }
    send(line, kind = "motion") {
      if (this.closed) return;
      if (
        (!/^[A-Z0-9,]+$/.test(line) &&
          !/^P1,[FB],\d{1,10},\d{1,3},-\d{1,2}$/.test(line)) ||
        line.length > 32
      )
        throw Error("Invalid control frame");
      if (kind === "stop") {
        this.control = [];
        this.motion = null;
        this.urgent = [line];
      } else if (kind === "control") {
        if (this.control.length < 3) this.control.push(line);
      } else this.motion = line;
      this.pump();
    }
    clearMotion() {
      this.motion = null;
    }
    async pump() {
      if (this.busy || this.closed) return;
      const line = this.urgent.shift() || this.control.shift() || this.motion;
      if (!line) return;
      if (line === this.motion) this.motion = null;
      this.busy = true;
      try {
        await this.write(new TextEncoder().encode(line + "\n"));
      } catch (e) {
        this.closed = true;
        this.urgent = [];
        this.control = [];
        this.motion = null;
        this.onError(e);
      } finally {
        this.busy = false;
        if (!this.closed) this.pump();
      }
    }
    close() {
      this.closed = true;
      this.control = [];
      this.urgent = [];
      this.motion = null;
    }
  }
  function pressureCommand(epoch, direction, power, steering = 0) {
    if (
      !Number.isInteger(epoch) ||
      epoch < 0 ||
      epoch > 2147483647 ||
      !["F", "B", "L", "R"].includes(direction) ||
      !Number.isInteger(power) ||
      power < 1 ||
      power > 100 ||
      !Number.isInteger(steering) ||
      Math.abs(steering) > 90 ||
      (steering !== 0 && direction !== "F" && direction !== "B")
    )
      throw Error("Invalid pressure command");
    return (
      "P1," +
      direction +
      "," +
      epoch +
      "," +
      power +
      (steering ? "," + steering : "")
    );
  }
  const api = { SERVICE, parse, direction, pressureCommand, Writer };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PipWeb = api;
})(typeof window !== "undefined" ? window : globalThis);
