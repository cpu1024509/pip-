(function (root) {
  "use strict";
  // Presentation only. No device access, commands, animation loop or timers.
  let previous = "";
  function render(live, frame) {
    const scene = document.getElementById("radar");
    const marker = document.getElementById("rangeMarker");
    const label = document.getElementById("sonarVisualState");
    const description = document.getElementById("sceneDesc");
    if (!scene || !marker || !label || !description) return;
    const cm = frame && frame.cm;
    const known = Boolean(live && Number.isInteger(cm) && cm > 0 && cm <= 1000);
    const state = !live ? "offline" : known ? "echo" : "unknown";
    const key = state + ":" + (known ? cm : "");
    if (key === previous) return;
    previous = key;
    scene.dataset.state = state;
    marker.setAttribute("visibility", known ? "visible" : "hidden");
    if (known) {
      marker.setAttribute(
        "transform",
        "translate(320 " + (304 - Math.min(cm, 200) * 1.12).toFixed(2) + ")",
      );
      label.textContent = cm > 200 ? "ECHO · BEYOND VIEW SCALE" : "FRONT ECHO";
      description.textContent =
        "Live front distance: " +
        cm +
        " centimetres. " +
        (cm > 200
          ? "Marker is clamped at the 200 centimetre view limit. "
          : "") +
        "Illustrative display scale. Single distance only; no obstacle position, shape, width or room map is measured. TPBot schematic is a static reference, not a live camera or measured pose.";
    } else {
      label.textContent = live ? "NO RETURN · RANGE UNKNOWN" : "NO LIVE DATA";
      description.textContent =
        (live
          ? "No positive front sonar return. Range is unknown, not clear space. "
          : "Offline or stale telemetry. No live front distance. ") +
        "TPBot schematic is static, not a live camera. No detected objects or room map are shown.";
    }
  }
  root.PipSonar = { render };
})(window);
