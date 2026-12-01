import { expect, test } from "bun:test";
import { layoutWall } from "./wall-layout";

// Catches: a wide image that doesn't span two columns, or that lands on top
// of the images above it instead of below both columns it covers.
test("wide image spans two columns and sits below both", () => {
  const { items, height } = layoutWall(
    [
      { ratio: 1, wide: false },
      { ratio: 1, wide: false },
      { ratio: 0.5, wide: true },
      { ratio: 1, wide: false },
    ],
    3,
    0,
  );
  const lines = items.map(
    (p, i) => `#${i} col=${p.col} span=${p.span} top=${p.top.a}w+${p.top.k}g`,
  );
  lines.push(`height=${height.a}w+${height.k}g`);
  expect(lines.join("\n")).toMatchInlineSnapshot(`
"#0 col=0 span=1 top=0w+0g
#1 col=1 span=1 top=0w+0g
#2 col=0 span=2 top=1w+1g
#3 col=2 span=1 top=0w+0g
height=2w+1.5g"
`);
});
