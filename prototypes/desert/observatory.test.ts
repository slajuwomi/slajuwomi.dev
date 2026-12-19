import { expect, test } from "bun:test";

// Catches: a project losing its list marker or a footer link disappearing.
test("Observatory exposes three list links and five footer links", async () => {
  const html = await Bun.file(import.meta.dir + "/observatory.html").text();
  const printLinks = (tag: string) => {
    const group = html.split("<" + tag + ">")[1].split("</" + tag + ">")[0];
    return [...group.matchAll(/(<li><span>)?<a href="[^"]+">([^<]+)<\/a>/g)]
      .map(([, item, label]) => (item ? "• " : "") + label).join(" | ");
  };
  const output = [printLinks("ul"), printLinks("footer")].join("\n");
  console.log(output);
  expect(output).toBe("• Cowboy Cards | • Books4Sale | • Drake Lyrics Generator\nGitHub | LinkedIn | Email | Twitter | Blog");
});
