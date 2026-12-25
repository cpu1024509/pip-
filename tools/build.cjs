const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
let html = fs.readFileSync(path.join(root, "web/template.html"), "utf8");
for (const [marker, name] of [
  ["/*CORE*/", "core.js"],
  ["/*GAMEPAD*/", "gamepad.js"],
  ["/*SONAR*/", "sonar.js"],
  ["/*APP*/", "app.js"],
]) {
  if (!html.includes(marker))
    throw new Error("Missing template marker: " + marker);
  html = html.replace(marker, () =>
    fs.readFileSync(path.join(root, "web", name), "utf8"),
  );
}
html = html.replace("/*STYLES*/", () =>
  fs.readFileSync(path.join(root, "web/style.css"), "utf8") + "\n" + fs.readFileSync(path.join(root, "web/material.css"), "utf8"),
);
html = html.replace("<!--SONAR_SCENE-->", () =>
  fs.readFileSync(path.join(root, "web/sonar-scene.svg"), "utf8"),
);
const firmware = fs.readFileSync(path.join(root, "firmware", "Pip_2726.hex"));
if (!html.includes("/*FIRMWARE_HEX_BASE64*/"))
  throw new Error("Missing firmware marker");
html = html.replace("/*FIRMWARE_HEX_BASE64*/", firmware.toString("base64"));
fs.writeFileSync(path.join(root, "index.html"), html);
console.log("Built self-contained index.html");
