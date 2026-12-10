import { useEffect, useRef, useState } from "react";
import { EMAIL } from "../content";
import logoImg from "../assets/flower-1.png";

const LINKS = [
  { to: "#/", label: "Work", match: "/", works: true },
  { to: "#/about", label: "About", match: "/about" },
  { to: "#/contact", label: "Contact", match: "/contact" },
];

function greetingFor(d: Date) {
  const h = d.getHours();
  if (h >= 5 && h < 12) return "Good morning";
  if (h >= 12 && h < 17) return "Good afternoon";
  if (h >= 17 && h < 21) return "Good evening";
  return "welcome!";
}

function useGreeting() {
  const [g, setG] = useState(() => greetingFor(new Date()));
  useEffect(() => { const id = setInterval(() => setG(greetingFor(new Date())), 60000); return () => clearInterval(id); }, []);
  return g;
}

function Flower({ open }: { open: boolean }) {
  const petals = Array.from({ length: 8 }, (_, i) => i);
  return (
    <svg className={`flower${open ? " is-open" : ""}`} viewBox="0 0 32 32" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <g className="flower-spin">
        {petals.map((i) => (
          <g key={`o${i}`} className="petal" style={{ "--r": `${i * 45}deg`, "--i": i } as React.CSSProperties}>
            <ellipse cx="16" cy="8.5" rx="2.7" ry="6" />
          </g>
        ))}
        {petals.map((i) => (
          <g key={`i${i}`} className="petal petal-in" style={{ "--r": `${i * 45 + 22.5}deg`, "--i": i } as React.CSSProperties}>
            <path d="M16 12.2 L16 8.8" strokeLinecap="round" />
          </g>
        ))}
        <circle className="flower-eye" cx="16" cy="16" r="2.1" />
      </g>
    </svg>
  );
}

export default function Nav({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const first = useRef<HTMLAnchorElement>(null);
  const greeting = useGreeting();

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (open) first.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(EMAIL); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ignore */ }
  };

  return (
    <>
      <header className={`bar${open ? " on-cream" : ""}`}>
        <a
          href="#/"
          className="bar-logo"
          aria-label="Home"
          onClick={(e) => {
            setOpen(false);
            // Already on the home route: the hash won't change, so scroll to the top ourselves.
            if (path === "/") { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }
          }}
        >
          <span className="bar-logo-flip">
            <span className="bar-logo-face bar-logo-front">Home</span>
            <span className="bar-logo-face bar-logo-back" aria-hidden="true">
               <img src={logoImg} alt="Logo Image"></img>
            </span>
          </span>
        </a>
        <span className="bar-greeting" aria-live="off">{greeting}</span>
        <button className="bar-btn" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          <span className="bar-btn-label" data-state={open ? "close" : "menu"}>
            <span>Menu</span><span>Close</span>
          </span>
        </button>
      </header>

      <nav id="menu" className={`menu${open ? " is-open" : ""}`} aria-label="Main" aria-hidden={!open}>
        <ul>
          {LINKS.map((l, i) => (
            <li key={l.to} style={{ "--i": i } as React.CSSProperties}>
              <a href={l.to} aria-current={path === l.match ? "page" : undefined} ref={i === 0 ? first : undefined} tabIndex={open ? 0 : -1}
                onClick={() => { setOpen(false); if (l.works) setTimeout(() => document.getElementById("works")?.scrollIntoView({ behavior: "smooth" }), 450); }}>
                <span className="menu-num">{String(i + 1).padStart(2, "0")}</span>
                <span className="menu-word">{l.label}</span>
              </a>
            </li>
          ))}
        </ul>
        <button className="menu-mail" tabIndex={open ? 0 : -1} onClick={copy}>
          {copied ? "Copied" : EMAIL}
        </button>
      </nav>
    </>
  );
}