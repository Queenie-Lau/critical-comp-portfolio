import { useEffect, useState } from "react";
import { useHashRoute } from "./useHashRoute";
import { NAME, PROJECTS } from "./content";
import Nav from "./components/Nav";
import Home from "./pages/Home";
import About from "./pages/About";
import Contact from "./pages/Contact";
import ProjectPage from "./pages/ProjectPage";

export default function App() {
  const path = useHashRoute();
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  const project = PROJECTS.find((p) => path === `/work/${p.slug}`);
  const isAbout = path === "/about";
  const isContact = path === "/contact";

  useEffect(() => {
    const page = project?.title ?? (isAbout ? "About" : "Portfolio");
    document.title = `${page} | ${NAME.first} ${NAME.last}`;
  }, [project, isAbout, isContact]);

  let page = <Home />;
  if (isAbout) page = <About />;
  if (isContact) page = <Contact />;
  if (project) page = <ProjectPage project={project} />;

  return (
    <div className={paused ? "app is-paused" : "app"}>
      <div className="paperOverlay"></div>
      <button
        className="skip-link"
        onClick={() => document.getElementById("main")?.focus()}
      >
        Skip to content
      </button>

      <Nav path={path} />
      <main id="main" tabIndex={-1} key={path} className="page">
        {page}
      </main>
    </div>
  );
}
