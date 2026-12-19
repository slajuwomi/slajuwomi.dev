import { expect, test } from "bun:test";

// Catches: dropping a study or changing the number assigned to a design during feedback.
test("Sandstorm gallery has ten numbered choices", async () => {
  const source = await Bun.file(import.meta.dir + "/studies.js").text();
  const original = source.split("const haboobs =")[0];
  const catalog = [...original.matchAll(/^  \['([^']+)', \[/gm)]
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

// Catches: losing the original Haboob reference or changing variation order.
test("Haboob comparison starts with study 02 followed by five variations", async () => {
  const source = await Bun.file(import.meta.dir + "/studies.js").text();
  const collection = source.split("const haboobs = [")[1].split("];")[0];
  const output = [...collection.matchAll(/^  (?:studies\[(\d+)\]|\['([^']+)')/gm)]
    .map(([, index, title]) => title ?? "Original " + (Number(index) + 1))
    .join(" → ");
  console.log(output);
  expect(output).toBe("Original 2 → High wall → Crosswind → Double front → Sunbreak → Sunwind");
});
