import { EMAIL } from "../content";

export default function Nav({ path }: { path: string }) {
  return (
    <nav className="nav" aria-label="Main">
      <a href="#/" aria-current={path === "/" ? "page" : undefined}>Home</a>
      <a href="#/about" aria-current={path === "/about" ? "page" : undefined}>About</a>
      <a href="#/contact" aria-current={path === "/contact" ? "page" : undefined}>Contact</a>
    </nav>
  );
}
