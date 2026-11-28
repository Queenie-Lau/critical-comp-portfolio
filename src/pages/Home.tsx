import { useState } from "react";
import { INTRO, SERVICES } from "../content";
import BigName from "../components/BigName";
import Potpourri from "../components/Potpourri";
import Works, { type Filter } from "../components/Works";

export default function Home() {
  const [filter, setFilter] = useState<Filter>("All");

  const showWorks = (next: Filter) => {
    setFilter(next);
    const works = document.getElementById("works");
    works?.scrollIntoView();
    works?.focus({ preventScroll: true });
  };

  return (
    <>
      <header className="hero">
        <BigName />
        <p className="role">{INTRO.role}</p>
        {/* <p className="location">{INTRO.location}</p> */}
        {/* <div className="play-area">
         
          <p className="welcome">{INTRO.welcome}</p>
        </div> */}
        <button className="scroll-cue" onClick={() => showWorks("All")}>
          view works <span aria-hidden="true">↓</span>
        </button>
      </header>

      {/* <section className="services" aria-labelledby="services-title">
        <h2 id="services-title">What I do</h2>
        <div className="cards">
          {SERVICES.map((s) => (
            <button className="card" key={s.category} onClick={() => showWorks(s.category)}>
              <strong>{s.title}</strong>
              <span>{s.blurb}</span>
              <em>See {s.category.toLowerCase()} work →</em>
            </button>
          ))}
        </div>
      </section> */}

      <Works filter={filter} onFilter={setFilter} />
    </>
  );
}
