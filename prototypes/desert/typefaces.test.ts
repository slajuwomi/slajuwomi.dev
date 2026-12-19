import { expect, test } from "bun:test";

// Catches: a missing font file causing a sample to silently use the browser default.
test("Observatory's six web specimens ship with WOFF2 data", async () => {
  const files = ["jura", "space-grotesk", "exo-2", "oxanium", "saira", "newsreader"];
  const output = (await Promise.all(files.map(async file => {
    const font = Bun.file(import.meta.dir + "/type/" + file + ".woff2");
    return file + " " + await font.slice(0,4).text();
  }))).join("\n");
  console.log(output);
  expect(output).toBe(`jura wOF2
space-grotesk wOF2
exo-2 wOF2
oxanium wOF2
saira wOF2
newsreader wOF2`);
});
