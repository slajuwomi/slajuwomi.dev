import { mkdir } from "node:fs/promises";
process.chdir(import.meta.dir);
await mkdir("dist", { recursive: true });
const bundle = await Bun.build({ entrypoints: ["viewer.js"], minify: true });
if (!bundle.success) throw new AggregateError(bundle.logs);
const data = Buffer.from(
  await Bun.file("bellwether.glb").arrayBuffer(),
).toString("base64");
await Bun.write(
  "dist/index.html",
  `<!doctype html>
<html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8">
<title>Bellwether · Model study</title>
<style>
body{margin:0;font:15px system-ui;color:#302317}
canvas{display:block}
header,nav{position:fixed;left:4vw}
header{top:5vh;pointer-events:none}
strong{display:block;text-transform:uppercase;letter-spacing:.24em;margin-bottom:7px}
nav{bottom:5vh;display:flex;gap:10px}
button{font:inherit;color:inherit;border:1px solid;border-radius:3px;padding:9px 15px;background:#ffeece99;cursor:pointer}
</style>
<header><strong>Bellwether</strong>Drag to orbit · Scroll to zoom</header>
<nav><button id="play">Loading…</button><button id="focus">Telescope</button></nav>
<script id="model" type="application/octet-stream">${data}</script>
<script>${await bundle.outputs[0].text()}</script></html>`,
);
