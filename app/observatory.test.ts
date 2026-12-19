import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import Home from "./page";
import Blog from "./writing/page";

// Catches: dropping an inline project description or linking to a prototype instead of the blog.
test("published home presents the approved projects and footer", () => {
  const html = renderToStaticMarkup(Home());
  const rows = [...html.matchAll(/<li>(.*?)<\/li>/g)].map(([, row]) =>
    row.replace(/<[^>]*>/g, ""),
  );
  const footer = html.split("<footer>")[1].split("</footer>")[0];
  const links = [...footer.matchAll(/href="([^"]+)">([^<]+)<\/a>/g)].map(
    ([, url, title]) => title + " " + url,
  );
  const output = [...rows, ...links].join("\n");
  console.log(output);
  expect(output)
    .toBe(`Cowboy Cards - A flashcard platform for language teachers, built as a 15-person senior capstone project.
Books4Sale - A CRUD web app for browsing and listing used books.
Drake Lyrics Generator - A small GPT-2 model trained to generate lyrics.
GitHub https://github.com/slajuwomi
LinkedIn https://www.linkedin.com/in/stephenlajuwomi/
Email mailto:stephenlajuwomi@gmail.com
Twitter https://x.com/stephenlearns
Blog /writing`);
});

// Catches: the return link from the live blog pointing to a local prototype hash.
test("blog has a home link before its heading", () => {
  const html = renderToStaticMarkup(Blog());
  const output = html
    .match(/<a href="([^"]+)">([^<]+)<\/a>.*?<h1[^>]*>([^<]+)/)
    ?.slice(1)
    .join(" | ");
  console.log(output);
  expect(output).toBe("/ | ← Home | Blog");
});
