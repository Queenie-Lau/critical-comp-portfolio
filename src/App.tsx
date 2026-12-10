import { useEffect, useState } from "react";
import { useHashRoute } from "./useHashRoute";
import { NAME, PROJECTS } from "./content";
import Nav from "./components/Nav";
import Home from "./pages/Home";
import About from "./pages/About";
import Contact from "./pages/Contact";
import ProjectPage from "./pages/ProjectPage";
import CustomCursor from "./components/CustomCursor";

export default function App() {
  const path = useHashRoute();
  const [paused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  const project = PROJECTS.find((p) => path === `/work/${p.slug}`);
  const isAbout = path === "/about";
  const isContact = path === "/contact";

  useEffect(() => {
    const page = project?.title ?? (isAbout ? "About" : isContact ? "Contact" : "Portfolio");
    document.title = `${page} | ${NAME.first} ${NAME.last}`;
  }, [project, isAbout, isContact]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [path]);

  let page = <Home />;
  if (isAbout) page = <About />;
  if (isContact) page = <Contact />;
  if (project) page = <ProjectPage project={project} />;

  return (
    <div className={paused ? "app is-paused" : "app"}>
      <CustomCursor />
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