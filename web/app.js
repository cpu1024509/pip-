// Pip Desktop 2.9 — opt-in remembered-device connection on page open.
// No automatic arming or link-loss retry; requires matching firmware v2.72.6.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id),
    P = PipWeb;
  let device = null,
    notify = null,
    writer = null,
    frame = null,
    lastRx = 0,
    connected = false,
    connecting = false,
    rx = "",
    keys = new Set(),
    lastDirection = "",
    armPending = false,
    stopPending = false,
    connectionId = 0,
    awaitingHello = false,
    connectionDeadline = null,
    disconnectListener = null,
    notificationListener = null,
    pendingSpeed = null,
    speedPendingAt = 0,
    controllerPower = 0,
    controllerSteering = 0,
    selectedDriveMode = "manual";
  function applyTheme(theme) {
    const dark = theme !== "light";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $("theme").setAttribute("aria-pressed", String(dark));
    $("theme").setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    $("theme").title = dark ? "Light mode" : "Dark mode";
  }
  let theme = "dark";
  try { theme = localStorage.getItem("pip.rc.theme.v1") || "dark"; } catch (_) {}
  applyTheme(theme);
  $("theme").onclick = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem("pip.rc.theme.v1", next); } catch (_) {}
  };
  const gattOwners = new Map();
  const MEMORY_KEY = "pip.rememberedBle.v1";
  function readMemory() {
    try {
      const m = JSON.parse(localStorage.getItem(MEMORY_KEY));
      if (m && typeof m.enabled === "boolean")
        return {
          enabled: m.enabled,
          id:
            typeof m.id === "string" && m.id.length > 0 && m.id.length <= 512
              ? m.id
              : null,
          name: typeof m.name === "string" ? m.name.slice(0, 160) : "Pip",
        };
    } catch (_) {}
    return { enabled: true, id: null, name: "Pip" };
  }
  let rememberedPip = readMemory(),
    savedLookingUp = false,
    memoryGeneration = 0,
    connectionAutomatic = false;
  function memoryStatus(text) {
    $("rememberStatus").textContent = text;
  }
  function writeMemory(value) {
    try {
      localStorage.setItem(MEMORY_KEY, JSON.stringify(value));
      rememberedPip = value;
      return true;
    } catch (_) {
      rememberedPip = { enabled: false, id: null };
      $("rememberPip").checked = false;
      memoryStatus(
        "Browser storage unavailable. Use Find Pip; nothing was saved.",
      );
      return false;
    }
  }
  function rememberConnectedPip() {
    if (
      !$("rememberPip").checked ||
      !device ||
      typeof device.id !== "string" ||
      !device.id ||
      !fresh() ||
      frame.mode !== "S" ||
      frame.left !== 0 ||
      frame.right !== 0
    )
      return;
    if (
      writeMemory({ enabled: true, id: device.id, name: device.name || "Pip" })
    )
      memoryStatus(
        typeof navigator.bluetooth.getDevices === "function"
          ? "Pip saved. One stopped-only connection attempt when this page opens; no link-loss retries."
          : "Pip saved locally, but this browser cannot reuse device permission here. Use Find Pip; PC settings are not normally needed.",
      );
  }
  async function connectRemembered(automatic = false) {
    if (
      connected ||
      connecting ||
      savedLookingUp ||
      !rememberedPip.enabled ||
      !rememberedPip.id
    )
      return;
    if (
      !navigator.bluetooth ||
      !window.isSecureContext ||
      typeof navigator.bluetooth.getDevices !== "function"
    ) {
      memoryStatus(
        "This browser cannot reuse saved device permission here. Click Find Pip; PC Bluetooth settings are not normally needed.",
      );
      return;
    }
    const rememberedId = rememberedPip.id,
      generation = ++memoryGeneration;
    savedLookingUp = true;
    paint();
    memoryStatus("Checking permission for saved Pip…");
    let timer;
    try {
      const devices = await Promise.race([
        navigator.bluetooth.getDevices(),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(Error("Saved-device lookup timed out")),
            5000,
          );
        }),
      ]);
      if (generation !== memoryGeneration) return;
      const selected = devices.find((d) => d && d.id === rememberedId);
      if (!selected) {
        memoryStatus(
          "Saved Pip is not authorised here. Use Find Pip once to choose it again. No other device was selected.",
        );
        return;
      }
      savedLookingUp = false;
      await connect(selected, automatic);
    } catch (e) {
      if (generation === memoryGeneration)
        memoryStatus(
          (e.message || String(e)) +
            ". Use Find Pip or retry saved Pip; no automatic retry.",
        );
    } finally {
      clearTimeout(timer);
      if (generation === memoryGeneration) savedLookingUp = false;
      paint();
    }
  }
  const controller = new PipGamepad.Controller();
  const decoder = new TextDecoder();
  const modes = {
    S: "Stopped",
    C: "Countdown",
    G: "Scanning",
    R: "Manual ready",
    L: "Release controls",
    M: "Manual driving",
    A: "Autonomous",
  };
  function note(text, error = false) {
    $("notice").textContent = text;
    $("notice").className = error ? "notice error" : "notice";
  }
  function event(text) {
    const li = document.createElement("li");
    li.textContent =
      new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }) +
      "  " +
      text;
    $("events").prepend(li);
    while ($("events").children.length > 8) $("events").lastChild.remove();
  }
  let lightPending = null;
  function setLighting(control, value) {
    if (control !== "headlights") return;
    if (!speedReady() || lightPending || ![0, 1, 2].includes(value)) return;
    lightPending = { control, value, at: Date.now() };
    send(
      "P1," +
        "J" +
        "," +
        frame.epoch +
        "," +
        value,
      "control",
    );
    event("Lighting change requested · " + control);
    paint();
  }
  function paintLighting() {
    if (
      lightPending &&
      (!fresh() ||
        frame[lightPending.control] === lightPending.value ||
        Date.now() - lightPending.at > 2000)
    ) {
      if (fresh() && frame[lightPending.control] !== lightPending.value)
        event("Lighting change not confirmed. No automatic retry.");
      lightPending = null;
    }
    for (const control of ["headlights"]) {
      document
        .querySelectorAll('[data-light="' + control + '"]')
        .forEach((button) => {
          button.disabled =
            !speedReady() || !!lightPending;
          button.setAttribute(
            "aria-pressed",
            String(
              
                fresh() &&
                frame[control] === Number(button.dataset.value),
            ),
          );
        });
    }
    $("lightingNote").textContent = lightPending
      ? "Waiting for Pip to confirm…"
      : fresh()
        ? "TPBot group headlights"
        : "Connect Pip to change lighting.";
  }

  function fresh() {
    return connected && frame && Date.now() - lastRx < 800;
  }
  function manual() {
    return fresh() && ["R", "M", "L"].includes(frame.mode) && !armPending && !stopPending;
  }
  function activeSession() {
    return fresh() && !stopPending && ["C", "G", "R", "M", "L", "A"].includes(frame.mode);
  }
  function accessoriesReady() {
    return fresh() && ["S", "R", "M", "L"].includes(frame.mode) && !armPending && !stopPending;
  }
  function speedReady() {
    return (
      accessoriesReady() &&
      frame.mode !== "M" &&
      keys.size === 0 &&
      frame.left === 0 &&
      frame.right === 0
    );
  }
  function chooseSpeed(value) {
    if (
      !speedReady() ||
      ![20, 35, 50, 75, 100].includes(value) ||
      value === frame.speed
    )
      return;
    pendingSpeed = value;
    speedPendingAt = Date.now();
    send("P1,V," + frame.epoch + "," + value, "control");
    event("Speed requested: " + value + "% · waiting for Pip");
    paint();
  }
  function paint() {
    $("retrySaved").disabled =
      connected ||
      connecting ||
      savedLookingUp ||
      !rememberedPip.enabled ||
      !rememberedPip.id ||
      !navigator.bluetooth ||
      typeof navigator.bluetooth.getDevices !== "function";
    $("forgetSaved").disabled = !rememberedPip.id && !savedLookingUp;
    paintLighting();
    $("driveSelection").textContent =
      "RC only · X arms · touchpad STOP";
    const live = fresh(),
      m = live ? frame.mode : "S";
    $("connection").textContent = connected
      ? live
        ? "LIVE LINK"
        : "AWAITING DATA"
      : "OFFLINE";
    $("connection").className = "connection " + (live ? "live" : "");
    $("mode").textContent = live
      ? frame.cm === 0 && m === "R"
        ? "Manual ready · distance unknown"
        : frame.cm === 0 && m === "M"
          ? "Manual drive · distance unknown"
          : modes[m]
      : "Not connected";
    $("cm").textContent = live && frame.cm > 0 ? String(frame.cm) : "—";
    $("sonarNote").textContent = !live
      ? "Waiting for a live sonar reading"
      : frame.cm === 0
        ? "Unknown distance — hold W to continue at the selected power. No echo is not proof of clearance; a stale sampler still stops control."
        : m === "A"
          ? "AUTO retains front-distance checks"
          : "Manual mode: front-distance avoidance OFF · operator must stop";
    $("radar").className =
      "radar " +
      (live && frame.cm > 0
        ? frame.cm <= 10
          ? "danger"
          : frame.cm <= 30
            ? "caution"
            : "clear"
        : "");
    if (window.PipSonar) window.PipSonar.render(live, frame);
    $("leftPower").textContent = live ? frame.left + "%" : "—";
    $("rightPower").textContent = live ? frame.right + "%" : "—";
    $("dataAge").textContent =
      lastRx && connected ? Math.max(0, Date.now() - lastRx) + " ms" : "—";
    $("firmware").textContent = live
      ? "2.72.6 · browser BLE"
      : "Matching HEX required";
    $("connect").disabled = connecting || connected;
    $("connect").textContent = connecting
      ? "Finding Pip…"
      : connected
        ? "Connected"
        : "Find Pip";
    $("disconnect").disabled = !connected && !connecting && !savedLookingUp;
    $("disconnect").textContent =
      connecting || savedLookingUp ? "Cancel" : "Disconnect";
    $("arm").disabled = !live || m !== "S" || !$("safe").checked || armPending || stopPending;
    $("arm").textContent = armPending ? "Arming…" : "Arm controls";
    $("stop").disabled = !connected;
    $("speedValue").textContent = live ? frame.speed + "%" : "—";
    $("speedNote").textContent =
      pendingSpeed !== null
        ? "Waiting for Pip to confirm " + pendingSpeed + "%…"
        : !live
          ? "Connect to choose a speed."
          : !speedReady()
            ? "Release movement controls before changing speed."
            : "Selected forward ceiling · reverse and turn limits still apply.";
    for (const b of document.querySelectorAll("[data-speed]")) {
      b.disabled = !speedReady();
      b.setAttribute(
        "aria-pressed",
        String(live && Number(b.dataset.speed) === frame.speed),
      );
    }
    $("release").disabled = !manual();
    for (const b of document.querySelectorAll("[data-key]")) {
      b.disabled = !manual() || m === "L" || controller.enabled;
      b.classList.toggle("held", keys.has(b.dataset.key));
    }
    $("direction").textContent = lastDirection
      ? { F: "FORWARD", B: "REVERSE", L: "LEFT", R: "RIGHT" }[lastDirection] +
        (controllerSteering && (lastDirection === "F" || lastDirection === "B")
          ? controllerSteering < 0
            ? " · LEFT CURVE"
            : " · RIGHT CURVE"
          : "")
      : "DRIVE REQUEST RELEASED";
  }
  function send(text, kind = "motion") {
    if (writer) writer.send(text, kind);
  }
  function clearKeys() {
    controllerPower = 0;
    controllerSteering = 0;
    keys.clear();
    lastDirection = "";
    paint();
  }
  function stop(reason = "STOP pressed") {
    controller.reset();
    stopPending = true;
    pendingSpeed = null;
    clearKeys();
    armPending = false;
    if (writer) send("P1,X", "stop");
    note("Stop requested. Use physical A+B if the link is unavailable.");
    event(reason);
  }
  function release() {
    clearKeys();
    if (manual()) send("P1,S," + frame.epoch, "stop");
  }
  function updateInput() {
    const d = P.direction(keys);
    if (!manual()) {
      clearKeys();
      return;
    }
    if (frame.mode === "L") {
      if (!keys.size) send("P1,S," + frame.epoch, "stop");
      lastDirection = "";
      paint();
      return;
    }
    if (d) {
      lastDirection = d;
      send(
        P.pressureCommand(
          frame.epoch,
          d,
          controller.enabled ? controllerPower : 100,
          controller.enabled ? controllerSteering : 0,
        ),
      );
    } else {
      lastDirection = "";
      send("P1,S," + frame.epoch, "stop");
    }
    paint();
  }
  function input(key, down) {
    if (!"wasd".includes(key) || key.length !== 1) return;
    if (down) {
      if (!manual() || frame.mode === "L") return;
      keys.add(key);
    } else keys.delete(key);
    updateInput();
  }
  function lost(message) {
    controller.reset();
    const ownerKey = device && (device.id || device);
    if (gattOwners.get(ownerKey) === connectionId) gattOwners.delete(ownerKey);
    connectionId++;
    connectionAutomatic = false;
    clearTimeout(connectionDeadline);
    connectionDeadline = null;
    try {
      if (device && disconnectListener && device.removeEventListener)
        device.removeEventListener(
          "gattserverdisconnected",
          disconnectListener,
        );
    } catch (_) {}
    try {
      if (notify && notificationListener && notify.removeEventListener)
        notify.removeEventListener(
          "characteristicvaluechanged",
          notificationListener,
        );
    } catch (_) {}
    disconnectListener = null;
    notificationListener = null;
    notify = null;
    connected = false;
    connecting = false;
    awaitingHello = false;
    pendingSpeed = null;
    armPending = false;
    stopPending = false;
    lightPending = null;
    frame = null;
    lastRx = 0;
    rx = "";
    keys.clear();
    lastDirection = "";
    if (writer) writer.close();
    writer = null;
    note(message, true);
    event(message);
    paint();
  }
  function failLink(message) {
    if (writer) send("P1,X", "stop");
    abortConnection(message);
  }
  function receive(e) {
    const value = e.target.value;
    rx += decoder.decode(
      new Uint8Array(value.buffer, value.byteOffset, value.byteLength),
      { stream: true },
    );
    if (rx.length > 512) {
      failLink("Invalid telemetry stream. Reconnect before arming.");
      return;
    }
    let at;
    while ((at = rx.indexOf("\n")) !== -1) {
      const line = rx.slice(0, at).replace(/\r$/, "");
      rx = rx.slice(at + 1);
      const next = P.parse(line);
      if (!next) continue;
      if (next.mode === "A") {
        failLink("Unexpected autonomous state in RC firmware. STOP requested; reconnect and re-arm.");
        return;
      }
      if (
        awaitingHello &&
        connectionAutomatic &&
        (next.mode !== "S" || next.left !== 0 || next.right !== 0)
      ) {
        send("P1,X", "stop");
        memoryStatus(
          "Waiting for stopped telemetry. Auto-connection never resumes a drive session.",
        );
        continue;
      }
      const previous = frame;
      frame = next;
      lastRx = Date.now();
      if (pendingSpeed !== null && next.speed === pendingSpeed) {
        event("Speed confirmed: " + next.speed + "%");
        pendingSpeed = null;
      }
      if (awaitingHello) {
        awaitingHello = false;
        note(
          "Pip found. Confirm a clear test area, then arm. Arming is stationary: a five-second countdown and sampler-freshness check.",
        );
        event("Matching Pip 2.72.6 handshake received");
        rememberConnectedPip();
      }
      if (armPending && ["C", "G"].includes(next.mode)) armPending = false;
      if (previous && next.epoch !== previous.epoch) {
        clearKeys();
        lastDirection = "";
      }
      if (next.mode === "L") {
        clearKeys();
        note(
          "Movement held. Release all keys, then use Release controls before another press.",
        );
      }
      if (next.mode === "S") {
        stopPending = false;
        armPending = false;
        clearKeys();
      }
      if (previous && previous.mode !== next.mode) {
        event(modes[next.mode]);
        if (next.mode === "R")
          note(
            "Ready. Hold W for forward drive at the selected power, including when distance is unknown. Release to stop. Reverse continues while held; held turns continue while control is fresh. Front-distance avoidance is OFF in manual mode.",
          );
        else if (next.mode === "C")
          note(
            "Arming. Keep this window focused through the stationary five-second countdown.",
          );
        else if (next.mode === "S" && previous.mode === "C")
          note(
            "Arming cancelled. A live sampler and control lease are required; front distance does not block manual arming. Nothing is armed.",
          );
        else if (next.mode === "S")
          note(
            "Pip is disarmed. Confirm a safe area and arm again when ready.",
          );
      }
      paint();
    }
  }
  // Browser GATT promises can stall. Each stage and the overall post-chooser
  // attempt is bounded; stale continuations are never allowed to arm/control.
  async function connectionStage(id, label, operation) {
    if (id !== connectionId) throw new Error("Connection attempt cancelled");
    note(label + "… You can Cancel. Keep Pip stopped.");
    event(label);
    let timer;
    try {
      const result = await Promise.race([
        Promise.resolve().then(() => {
          if (id !== connectionId)
            throw new Error("Connection attempt cancelled");
          return operation();
        }),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(label + " timed out after 12 seconds")),
            12000,
          );
        }),
      ]);
      if (id !== connectionId) throw new Error("Connection attempt cancelled");
      return result;
    } finally {
      clearTimeout(timer);
    }
  }
  function abortConnection(message) {
    const selected = device;
    // Invalidate the attempt BEFORE disconnecting, so a generic disconnect event
    // cannot replace the actual error, or restart a cancelled continuation.
    lost(message);
    try {
      if (selected && selected.gatt) selected.gatt.disconnect();
    } catch (_) {}
  }
  async function connect(preselected = null, automatic = false) {
    if (connecting || connected) return;
    memoryGeneration++;
    savedLookingUp = false;
    connectionAutomatic = Boolean(preselected);
    const id = ++connectionId;
    if (!navigator.bluetooth || !window.isSecureContext) {
      note(
        "Web Bluetooth is unavailable. Open the downloaded HTML in desktop Chrome/Edge over a supported local file, HTTPS or localhost.",
        true,
      );
      return;
    }
    connecting = true;
    paint();
    note(
      preselected
        ? "Connecting to saved Pip. Control stays stopped; explicit arming is required."
        : "Choose Pip in the browser chooser. PC Bluetooth settings are not normally needed. Selecting a device does not arm Pip.",
    );
    let deviceChosen = false;
    try {
      const selected =
        preselected ||
        (await navigator.bluetooth.requestDevice({
          filters: [{ namePrefix: "BBC micro:bit" }, { namePrefix: "Pip" }],
          optionalServices: [P.SERVICE],
        }));
      if (id !== connectionId) return;
      deviceChosen = true;
      device = selected;
      $("deviceName").textContent = selected.name || "micro:bit";
      disconnectListener = () => {
        if (id === connectionId)
          abortConnection(
            "Pip disconnected. No automatic retry. Check physical A+B, reset Pip and retry when ready.",
          );
      };
      selected.addEventListener("gattserverdisconnected", disconnectListener);
      connectionDeadline = setTimeout(() => {
        if (id === connectionId && connecting)
          abortConnection(
            "Connection setup exceeded 25 seconds. Nothing was armed. Close other Pip tabs/apps, reset Pip, then retry. If it repeats, remove the old OS Bluetooth pairing and pair again.",
          );
      }, 25000);
      const gattKey = selected.id || selected;
      gattOwners.set(gattKey, id);
      const server = await connectionStage(
        id,
        "Opening Bluetooth link",
        async () => {
          const linked = await selected.gatt.connect();
          // An abandoned native promise can open a link after Cancel/timeout.
          // Dispose it unless a newer CURRENT attempt owns this same device.
          const owner = gattOwners.get(gattKey);
          if (
            id !== connectionId &&
            !(owner !== id && owner === connectionId)
          ) {
            try {
              selected.gatt.disconnect();
            } catch (_) {}
            if (gattOwners.get(gattKey) === id) gattOwners.delete(gattKey);
          }
          return linked;
        },
      );
      const service = await connectionStage(
        id,
        "Finding Pip UART service",
        () => server.getPrimaryService(P.SERVICE),
      );
      const chars = await connectionStage(
        id,
        "Reading control characteristics",
        () => service.getCharacteristics(),
      );
      const uart = chars.filter(
        (c) =>
          c.uuid.toLowerCase().startsWith("6e400002-") ||
          c.uuid.toLowerCase().startsWith("6e400003-"),
      );
      const tx = uart.find(
        (c) => c.properties.write || c.properties.writeWithoutResponse,
      );
      const notifications = uart.find(
        (c) => c.properties.notify || c.properties.indicate,
      );
      if (!tx || !notifications)
        throw new Error(
          "Pip UART control is unavailable. This page requires your v2.72.6 Bluetooth firmware.",
        );
      notify = notifications;
      notificationListener = (e) => {
        if (id === connectionId) receive(e);
      };
      notifications.addEventListener(
        "characteristicvaluechanged",
        notificationListener,
      );
      await connectionStage(id, "Enabling live telemetry", () =>
        notifications.startNotifications(),
      );
      if (id !== connectionId) return;
      clearTimeout(connectionDeadline);
      connectionDeadline = null;
      writer = new P.Writer(
        (bytes) =>
          tx.properties.write && tx.writeValueWithResponse
            ? tx.writeValueWithResponse(bytes)
            : tx.writeValueWithoutResponse
              ? tx.writeValueWithoutResponse(bytes)
              : tx.writeValue(bytes),
        () => {
          if (id === connectionId)
            failLink(
              "Bluetooth write failed. Control disabled; check physical A+B.",
            );
        },
      );
      connected = true;
      connecting = false;
      awaitingHello = true;
      lastRx = 0;
      frame = null;
      note("Bluetooth link open. Waiting for Pip v2.72.6 telemetry…");
      event("Device connected: " + (selected.name || "micro:bit"));
      if (preselected) send("P1,X", "stop");
      send("P1,H", "control");
      paint();
      setTimeout(() => {
        if (id === connectionId && connected && awaitingHello)
          failLink(
            "Bluetooth opened but Pip did not reply within 5 seconds. Nothing is armed. Check v2.72.6 firmware and pairing; reset Pip before retrying.",
          );
      }, 5000);
    } catch (e) {
      if (id !== connectionId) return;
      const detail = e.message || String(e);
      const message =
        e.name === "NotFoundError" && !deviceChosen
          ? "No device selected. Nothing was armed."
          : "Connection stopped: " +
            detail +
            ". No automatic retry. Close other Pip tabs/apps and reset Pip. If this repeats, remove the old OS pairing and pair again.";
      abortConnection(message);
    }
  }
  $("connect").onclick = () => connect();
  $("retrySaved").onclick = () => connectRemembered(false);
  function forgetRemembered() {
    memoryGeneration++;
    savedLookingUp = false;
    if (connecting && connectionAutomatic)
      abortConnection("Saved-device connection cancelled. Nothing was armed.");
    $("rememberPip").checked = false;
    if (writeMemory({ enabled: false, id: null, name: "Pip" }))
      memoryStatus(
        "Saved Pip forgotten in this page. Browser device permission is unchanged. Use Find Pip to choose again.",
      );
    paint();
  }
  $("forgetSaved").onclick = forgetRemembered;
  $("rememberPip").onchange = () => {
    if (!$("rememberPip").checked) {
      forgetRemembered();
      return;
    }
    if (writeMemory({ enabled: true, id: null, name: "Pip" })) {
      memoryStatus(
        "Choose Pip once with Find Pip. It is saved only after matching stopped telemetry.",
      );
      rememberConnectedPip();
    }
    paint();
  };
  $("disconnect").onclick = () => {
    if (savedLookingUp) {
      memoryGeneration++;
      savedLookingUp = false;
      memoryStatus(
        "Saved-device lookup cancelled. No connection or arming requested.",
      );
      paint();
      return;
    }
    if (connecting) {
      abortConnection(
        "Connection cancelled by you. Nothing was armed. Click Find Pip to try again.",
      );
      return;
    }
    if (!connected) return;
    const id = connectionId;
    stop("Disconnect requested");
    setTimeout(() => {
      if (id === connectionId)
        abortConnection("Disconnected by you. Pip is not armed by this page.");
    }, 120);
  };
  function readGamepads() {
    try {
      return navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    } catch (_) {
      return [];
    }
  }
  function gamepadStatus(pads) {
    const available = pads.find(PipGamepad.supported);
    $("gamepadEnable").disabled = !controller.enabled && !available;
    $("gamepadEnable").textContent = controller.enabled
      ? "Use keyboard instead"
      : "Use controller";
    $("gamepadStatus").textContent = controller.enabled
      ? !fresh()
        ? "Controller enabled · connect Pip before arming"
        : frame.mode === "A"
          ? "Pet active · touchpad or Circle stops"
          : frame.mode === "S"
            ? "Controller enabled · confirm the safe area, then X to arm"
            : frame.mode === "C" || frame.mode === "G"
              ? "Arming · keep both triggers released and the left stick centred"
              : controller.requireNeutral
                ? "Controller enabled · release both triggers and centre the left stick"
                : "Controller enabled · hold R2 + left stick to steer · centre stick for straight"
      : available
        ? "Controller detected · " + available.id
        : pads.some(Boolean)
          ? "Controller found, but standard mapping is unavailable. Try USB or Chrome."
          : "Connect DualSense to your PC, then press a controller button.";
  }
  $("gamepadEnable").onclick = () => {
    if (controller.enabled) {
      controller.disable();
      if (connected) stop("Switched from controller to keyboard");
      else clearKeys();
    } else {
      const pad = readGamepads().find(PipGamepad.supported);
      if (!pad) return;
      if (connected) stop("Controller selected · re-arm explicitly");
      else clearKeys();
      controller.enable(pad);
      event("Controller enabled: " + pad.id);
      note(
        "Controller selected. Release both triggers and centre the stick. Confirm the safe-area checkbox; X or Arm controls requests arming. Circle or Escape stops.",
      );
    }
    gamepadStatus(readGamepads());
    paint();
  };
  function pollGamepad() {
    const pads = readGamepads();
    gamepadStatus(pads);
    if (!controller.enabled || document.hidden || !document.hasFocus()) return;
    const actions = controller.update(pads, {
      focused: true,
      ready: manual() && frame.mode !== "L",
      releaseHold: manual() && frame.mode === "L",
    });
    for (const action of actions) {
      if (action.type === "stop") {
        if (connected) stop(action.reason);
        else clearKeys();
        event(action.reason);
        break;
      }
      if (action.type === "mode") {
        stop("Touchpad STOP · RC-only build");
        note("RC firmware is fixed-mode. Flash the other HEX to change projects.");
        break;
      }
      if (action.type === "indicator") {
        if (fresh() && !armPending) {
          send("P1,I," + frame.epoch + "," + action.side, "control");
          event(
            (action.side === 1 ? "Left" : "Right") +
              " indicator toggle requested",
          );
        }
      } else if (action.type === "arm") {
        if (fresh() && frame.mode === "S" && !$("safe").checked)
          note(
            "Confirm the safe-area checkbox on this page before using X to arm.",
          );
        else $("arm").click();
      } else if (action.type === "light") {
        if (fresh())
          setLighting(
            action.control,
            (frame[action.control] + 1) % 3,
          );
      } else if (action.type === "release") release();
      else if (action.type === "speed" && speedReady()) {
        const levels = [20, 35, 50, 75, 100];
        const next =
          levels[
            Math.max(0, Math.min(4, levels.indexOf(frame.speed) + action.delta))
          ];
        chooseSpeed(next);
      } else if (action.type === "direction") {
        const nextKey = { F: "w", B: "s", L: "a", R: "d" }[action.direction];
        const current = P.direction(keys);
        if (
          action.direction !== current ||
          action.power !== controllerPower ||
          (action.steering || 0) !== controllerSteering
        ) {
          keys.clear();
          controllerPower = action.power || 0;
          controllerSteering = action.steering || 0;
          if (nextKey && manual() && frame.mode !== "L") {
            keys.add(nextKey);
            lastDirection = action.direction;
            send(
              P.pressureCommand(
                frame.epoch,
                action.direction,
                controllerPower,
                controllerSteering,
              ),
            );
          } else release();
          paint();
        }
      }
    }
    gamepadStatus(readGamepads());
    paint();
  }
  setInterval(pollGamepad, 50);
  window.addEventListener("gamepaddisconnected", (e) => {
    if (controller.enabled && e.gamepad.index === controller.index) {
      controller.disable();
      if (connected) stop("Controller disconnected · re-enable and re-arm");
      else clearKeys();
      gamepadStatus(readGamepads());
    }
  });
  for (const button of document.querySelectorAll("[data-speed]"))
    button.onclick = () => chooseSpeed(Number(button.dataset.speed));
  document
    .querySelectorAll("[data-light]")
    .forEach(
      (button) =>
        (button.onclick = () =>
          setLighting(button.dataset.light, Number(button.dataset.value))),
    );
  $("safe").onchange = paint;
  $("arm").onclick = () => {
    if (!fresh() || frame.mode !== "S" || !$("safe").checked || stopPending) return;
    clearKeys();
    armPending = true;
    send("P1,A", "control");
    note(
      selectedDriveMode === "auto"
        ? "AUTO requested: five-second countdown, then the existing stopped, checked startup scan. Keep the area clear and this page focused."
        : "Manual requested: stationary five-second countdown, then a sampler-freshness check.",
    );
    event(selectedDriveMode + " arming requested");
    paint();
    setTimeout(() => {
      if (armPending) {
        armPending = false;
        stop("Arming not acknowledged");
      }
    }, 2000);
  };
  $("stop").onclick = () => stop();
  $("release").onclick = () => {
    clearKeys();
    if (manual()) send("P1,S," + frame.epoch, "stop");
    note("Release requested. Press one direction again only when ready.");
  };
  $("help").onclick = () => {
    $("helpPanel").hidden = !$("helpPanel").hidden;
    $("help").setAttribute("aria-expanded", String(!$("helpPanel").hidden));
  };
  for (const b of document.querySelectorAll("[data-key]")) {
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (b.disabled) return;
      if (b.setPointerCapture) b.setPointerCapture(e.pointerId);
      input(b.dataset.key, true);
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
      b.addEventListener(name, (e) => {
        e.preventDefault();
        if (!controller.enabled) input(b.dataset.key, false);
      });
  }
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === "escape") {
      e.preventDefault();
      if (connected) stop("Keyboard STOP · Escape");
      return;
    }
    if (k === " ") {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      e.preventDefault();
      // Space is unassigned; horn removed.
      return;
    }
    if (controller.enabled) return;
    if (
      !"wasd".includes(k) ||
      k.length !== 1 ||
      e.repeat ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    )
      return;
    if (manual()) {
      e.preventDefault();
      input(k, true);
    }
  });
  window.addEventListener("keyup", (e) => {
    if (controller.enabled) return;
    const k = e.key.toLowerCase();
    if ("wasd".includes(k) && k.length === 1) {
      e.preventDefault();
      input(k, false);
    }
  });
  window.addEventListener("blur", () => {
    if (connected) stop("Window lost focus");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && connected) stop("Page hidden");
  });
  window.addEventListener("pagehide", () => {
    if (connected) stop("Page closed or navigated away");
  });
  setInterval(() => {
    if (!connected) return;
    if (pendingSpeed !== null && Date.now() - speedPendingAt > 2000) {
      event("Speed change not confirmed. Keeping the last reported setting.");
      pendingSpeed = null;
    }
    if (frame && Date.now() - lastRx >= 800) {
      failLink("Telemetry is stale. Control disabled; reconnect and re-arm.");
      return;
    }
    if (activeSession()) {
      if (keys.size && manual() && frame.mode !== "L") {
        if (!document.hasFocus()) {
          stop("Window not focused");
          return;
        }
        const d = P.direction(keys);
        if (d)
          send(
            P.pressureCommand(
              frame.epoch,
              d,
              controller.enabled ? controllerPower : 100,
              controller.enabled ? controllerSteering : 0,
            ),
          );
        else send("P1,S," + frame.epoch);
      } else send("P1,K," + frame.epoch);
    }
    paint();
  }, 100);
  if (!navigator.bluetooth || !window.isSecureContext)
    note(
      "Web Bluetooth is unavailable in this browser or embedded preview. Open the downloaded page in desktop Chrome/Edge with Bluetooth enabled. Keep your working v2.72.6 firmware.",
    );
  $("rememberPip").checked = rememberedPip.enabled;
  if (rememberedPip.id)
    memoryStatus(
      "Saved Pip available. Automatic connection never arms or restores movement.",
    );
  gamepadStatus(readGamepads());
  paint();
  if (rememberedPip.enabled && rememberedPip.id && !document.hidden)
    connectRemembered(true);
})();
