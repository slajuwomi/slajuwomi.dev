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

// Catches: shortened project copy returning or the employer losing its website link.
test("Observatory uses the live project descriptions inline and links the employer", async () => {
  const html = await Bun.file(import.meta.dir + "/observatory.html").text();
  const employer = html.match(/<p>.*?<a href="([^"]+)">([^<]+)<\/a>/);
  const rows = [...html.split("</ul>")[0].matchAll(/<li>(.*?)<\/li>/g)].map(([, row]) => row.replace(/<[^>]*>/g, ""));
  const output = [employer?.[2] + " " + employer?.[1], ...rows].join("\n");
  console.log(output);
  expect(output).toBe(`Directors Investment Group https://digfamily.co/
Cowboy Cards - A flashcard platform for language teachers, built as a 15-person senior capstone project.
Books4Sale - A CRUD web app for browsing and listing used books.
Drake Lyrics Generator - A small GPT-2 model trained to generate lyrics.`);
});

// Catches: Blog leaving the preview or sample links pointing at missing articles.
test("Observatory blog links open three local sample posts", async () => {
  const html = await Bun.file(import.meta.dir + "/observatory.html").text();
  const links = [...html.matchAll(/href="#([^"]+)">([^<]+)<\/a>/g)];
  const output = links.slice(0, 5).map(([, id, name]) => {
    const target = html.split('<section id="' + id + '"')[1]?.split("</section>")[0];
    return name + " → " + (target?.match(/<h1>(.*?)<\/h1>/)?.[1] ?? "missing");
  }).join("\n");
  console.log(output);
  expect(output).toBe(`Blog → Blog
← Home → STEPHEN<br>LAJUWOMI
Drawing wind without drawing arrows → Drawing wind without drawing arrows
The back of a flashcard → The back of a flashcard
Making a machine feel heavy → Making a machine feel heavy`);
});
