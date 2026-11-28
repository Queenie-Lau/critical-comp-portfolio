import { PROJECTS, type Category } from "../content";

export type Filter = Category | "All";
const FILTERS: Filter[] = ["All"]; // add film/photo later maybe later

interface Props {
  filter: Filter;
  onFilter: (filter: Filter) => void;
}

export default function Works({ filter, onFilter }: Props) {
  const visible = PROJECTS.filter((p) => filter === "All" || p.category === filter);

  return (
    <section id="works" className="works" aria-labelledby="works-title" tabIndex={-1}>
      <h2 id="works-title">Works</h2>

      <div className="filters" role="group" aria-label="Filter projects">
        {FILTERS.map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => onFilter(f)}>
            {f}
          </button>
        ))}
      </div>

      <ul className="work-list">
        {visible.map((p) => (
          <li key={p.slug}>
            <a href={`#/work/${p.slug}`}>
              <span className="work-title">{p.title}</span>
              <span className="work-meta">{p.category} · {p.year}</span>
            </a>
          </li>
        ))}
      </ul>
      {visible.length === 0 && <p>Nothing here yet. Check back soon.</p>}
    </section>
  );
}
