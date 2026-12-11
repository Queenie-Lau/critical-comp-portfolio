import { useEffect, useRef, useState, type CSSProperties } from "react";
import { PROJECTS, type Project } from "../content";

const ABBREVIATIONS = new Set([
  "mr.", "mrs.", "ms.", "dr.", "prof.", "sr.", "jr.", "st.", "vs.", "etc.",
  "e.g.", "i.e.", "fig.", "eq.", "approx.", "est.", "inc.", "ltd.", "co.",
]);

function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch !== "." && ch !== "!" && ch !== "?") continue;

    // Group consecutive punctuation like "!" or "?" or "..."
    let end = i + 1;
    while (end < normalized.length && /[.!?]/.test(normalized[end])) {
      end++;
    }

    // Include closing quotes/brackets right after sentence punctuation (e.g. end of quote.")
    while (end < normalized.length && /["')\]]/.test(normalized[end])) {
      end++;
    }

    const candidate = normalized.slice(start, end).trim();
    const lastWord = candidate.split(/\s+/).pop()?.toLowerCase() ?? "";
    const prevChar = i > 0 ? normalized[i - 1] : "";
    const nextChar = end < normalized.length ? normalized[end + 1] : "";

    // Avoid splitting on decimals (e.g. 2.5), single-letter initials (e.g. A.), or abbreviations
    const isDecimal = ch === "." && /\d/.test(prevChar) && /\d/.test(normalized[end] ?? "");
    const isInitial = ch === "." && /\b[a-zA-Z]\.$/.test(candidate);
    const isAbbrev = ch === "." && ABBREVIATIONS.has(lastWord);

    // Only split if followed by whitespace (or end of string) and not a mid-sentence abbreviation/decimal
    const atBoundary =
      end === normalized.length ||
      (/\s/.test(normalized[end]) && (!nextChar || !/[a-z]/.test(nextChar)));

    if (atBoundary && !isDecimal && !isInitial && !isAbbrev) {
      sentences.push(candidate);
      start = end;
      while (start < normalized.length && /\s/.test(normalized[start])) {
        start++;
      }
      i = start - 1;
    } else {
      i = end - 1;
    }
  }

  const remainder = normalized.slice(start).trim();
  if (remainder) {
    sentences.push(remainder);
  }

  return sentences;
}

function splitDescription(description: string | string[]): string[] {
  if (Array.isArray(description)) {
    return description.map((p) => p.trim()).filter(Boolean);
  }

  const blocks = description
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  // If the author already wrote multiple paragraphs, keep them intact.
  if (blocks.length > 1) {
    return blocks;
  }

  const single = blocks[0] ?? "";
  if (single.length <= 260) {
    return single ? [single] : [];
  }

  const sentences = splitIntoSentences(single);
  if (sentences.length <= 2) {
    return single ? [single] : [];
  }

  // Group into 2-sentence paragraphs while always ending on complete sentences.
  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    paragraphs.push(sentences.slice(i, i + 2).join(" "));
  }
  return paragraphs;
}

export default function ProjectPage({ project }: { project: Project }) {
  const index = PROJECTS.findIndex((p) => p.slug === project.slug);
  const previous = index > 0 ? PROJECTS[index - 1] : undefined;
  const next = index >= 0 && index < PROJECTS.length - 1 ? PROJECTS[index + 1] : undefined;

  const paragraphs = splitDescription(project.description);
  const mediaRef = useRef<HTMLDivElement>(null);
  const [mediaVisible, setMediaVisible] = useState(false);

  useEffect(() => {
    setMediaVisible(false);
    const el = mediaRef.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") {
      setMediaVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMediaVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [project.slug]);

  return (
    <article key={project.slug} className="project project--enter">
      <a className="project-back" href="#/">
        <span className="arrow" aria-hidden="true">←</span>
        <span>Back home</span>
      </a>

      <header className="project-header">
        <h1 className="page-title">{project.title}</h1>
        <p className="role">
          {project.category} · {project.year}
        </p>
      </header>

      <div className="project-copy" aria-label="Project description">
        {paragraphs.map((text, idx) => (
          <p
            key={idx}
            className="project-paragraph"
            style={{ "--i": idx } as CSSProperties}
          >
            {text}
          </p>
        ))}
      </div>

      {(project.link || project.image) && (
        <div
          ref={mediaRef}
          className={`project-media ${mediaVisible ? "is-visible" : ""}`}
        >
          {project.link ? (
            <iframe
              className="project-frame"
              src={project.link}
              title={project.title}
            />
          ) : project.image ? (
            <img
              className="project-image"
              src={`./${project.image}`}
              alt={project.imageAlt ?? ""}
            />
          ) : null}
        </div>
      )}

      {(previous || next) && (
        <nav className="project-nav" aria-label="More projects">
          {previous ? (
            <a className="project-nav-link project-nav-link--prev" href={`#/work/${previous.slug}`}>
              <span className="project-nav-label">
                <span className="arrow" aria-hidden="true">←</span> View previous project
              </span>
              <strong>{previous.title}</strong>
            </a>
          ) : (
            <span />
          )}

          {next ? (
            <a className="project-nav-link project-nav-link--next" href={`#/work/${next.slug}`}>
              <span className="project-nav-label">
                View next project <span className="arrow" aria-hidden="true">→</span>
              </span>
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