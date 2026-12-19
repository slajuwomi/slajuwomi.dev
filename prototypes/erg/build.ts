import { mkdir } from "node:fs/promises";
process.chdir(import.meta.dir);
await mkdir("dist", { recursive: true });
const bundle = await Bun.build({ entrypoints: ["scene.js"], minify: true });
if (!bundle.success) throw new AggregateError(bundle.logs);
const font = Buffer.from(
  await Bun.file("../desert/syncopate.woff2").arrayBuffer(),
).toString("base64");
const model = Buffer.from(
  await Bun.file("bellwether/bellwether.glb").arrayBuffer(),
).toString("base64");
const html = (await Bun.file("template.html").text()).replace(
  "FONT_DATA",
  font,
);
const script = await bundle.outputs[0].text();
await Bun.write(
  "dist/index.html",
  html.replace(
    "<script></script>",
    () =>
      `<script id="bellwether" type="application/octet-stream">${model}</script><script>${script}</script>`,
  ),
);
