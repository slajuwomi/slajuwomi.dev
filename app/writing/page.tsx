import type { Metadata } from "next";
import Link from "next/link";
import { getAllPosts } from "@/lib/writing";

export const metadata: Metadata = {
  title: "Blog",
  description: "Notes and longer-form writing by Stephen Lajuwomi.",
};

function formatDate(value: string) {
  if (!value) {
    return "";
  }

  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function WritingPage() {
  const posts = getAllPosts();

  return (
    <div className="reading">
      <Link href="/">← Home</Link>
      <section className="work-block">
        <h1 className="page-title">Blog</h1>
        {posts.length === 0 ? (
          <p className="empty-note">Nothing published yet.</p>
        ) : (
          <ol className="writing-list">
            {posts.map((post) => (
              <li key={post.slug} className="writing-item">
                {post.date ? (
                  <time dateTime={post.date}>{formatDate(post.date)}</time>
                ) : null}
                <Link href={`/writing/${post.slug}`}>{post.title}</Link>
                {post.description ? (
                  <p className="item-excerpt">{post.description}</p>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
