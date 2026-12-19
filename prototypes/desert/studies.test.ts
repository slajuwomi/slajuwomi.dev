import { expect, test } from "bun:test";

// Catches: dropping a study or changing the number assigned to a design during feedback.
test("Sandstorm gallery has ten numbered choices", async () => {
  const source = await Bun.file(import.meta.dir + "/studies.js").text();
  const catalog = [...source.matchAll(/^  \['([^']+)', \[/gm)]
    .map(([, name], i) => (i+1) + " " + name).join("\n");
  console.log(catalog);
  expect(catalog).toBe(`1 Dune train
2 Haboob
3 Jetstream
4 Dust devil
5 Gold dust
6 Slipstream
7 Eclipse
8 Shale
9 Breakers
10 Whiteout`);
});
