import { PROJECTS, type Project } from "../content";

export default function ProjectPage({ project }: { project: Project }) {
  const index = PROJECTS.findIndex((p) => p.slug === project.slug);
  const previous = PROJECTS[index - 1];
  const next = PROJECTS[index + 1];

  return (
    <article className="project">
      <a href="#/">← Back home</a>
      <h1 className="page-title">{project.title}</h1>
      <p className="role">{project.category} · {project.year}</p>
      <p>{project.description}</p>

      {project.link ? (
        <iframe className="project-frame" src={project.link} title={project.title} />
      ) : project.image ? (
        <img src={`./${project.image}`} alt={project.imageAlt ?? ""} />
      ) : null}

      {(previous || next) && (
        <nav className="project-nav" aria-label="More projects">
          {previous ? (
            <a href={`#/work/${previous.slug}`}>
              <span>← View previous project</span>
              <strong>{previous.title}</strong>
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a href={`#/work/${next.slug}`}>
              <span>View next project →</span>
              <strong>{next.title}</strong>
            </a>
          ) : (
            <span />
          )}
        </nav>
      )}
    </article>
  );
}