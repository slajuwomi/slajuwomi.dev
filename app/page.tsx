import Link from "next/link";
import { projects, site } from "@/lib/site-data";

export default function Home() {
  return (
    <div className="home">
      <h1>
        Stephen
        <br />
        Lajuwomi
      </h1>
      <p>
        Software developer at <a href={site.employerUrl}>{site.employer}</a>
      </p>
      <h2>Projects</h2>
      <ul>
        {projects.map((project) => (
          <li key={project.slug}>
            <a href={project.githubUrl}>{project.name}</a> -{" "}
            {project.description}
          </li>
        ))}
      </ul>
      <footer>
        <a href={site.social.github}>GitHub</a>
        <a href={site.social.linkedin}>LinkedIn</a>
        <a href={`mailto:${site.email}`}>Email</a>
        <a href={site.social.twitter}>Twitter</a>
        <Link href="/writing">Blog</Link>
      </footer>
    </div>
  );
}
