import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { PROJECTS, type Category } from "../content";

// `image` is optional: without it a colour card is generated from the title.
type Item = { slug: string; title: string; category: Category; year?: string | number; image?: string };
export type Filter = Category | "All";

const ITEMS = PROJECTS as unknown as Item[];
// Fallback cards use only the two brand colours (cream paper, and a cyanotype highlight tint).
const CARDS = [{ bg: "#f3f0e2", fg: "#0A2A5A" }, { bg: "#a9d4ef", fg: "#0A2A5A" }];
const CARD_W = 2.08, CARD_H = 2.6, CARD_ASPECT = CARD_W / CARD_H;
const pad = (n: number) => String(n).padStart(2, "0");
const mod = (n: number, m: number) => ((n % m) + m) % m;
const { smoothstep, clamp } = THREE.MathUtils;

const VERT = /* glsl */ `
  uniform float uVel; varying vec2 vUv;
  void main() {
    vUv = uv; vec3 p = position;
    p.z += sin(uv.x * 3.14159) * uVel * 0.3;      // card bows with scroll speed
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FRAG = /* glsl */ `
  uniform sampler2D uTex; uniform float uVel, uAlpha; uniform vec2 uRatio; varying vec2 vUv;
  void main() {
    vec2 uv = (vUv - 0.5) * uRatio + 0.5; float s = uVel * 0.003;
    vec3 c = vec3(texture2D(uTex, uv + vec2(s, 0.)).r, texture2D(uTex, uv).g, texture2D(uTex, uv - vec2(s, 0.)).b);
    gl_FragColor = vec4(c, uAlpha);
  }`;

function fallbackTexture(title: string, i: number) {
  const c = document.createElement("canvas"); c.width = 800; c.height = 1000;
  const g = c.getContext("2d")!, { bg, fg } = CARDS[i % CARDS.length];
  g.fillStyle = bg; g.fillRect(0, 0, 800, 1000);
  g.fillStyle = fg;
  g.font = "800 150px 'Cossette Titre', sans-serif";
  title.toUpperCase().split(" ").slice(0, 3).forEach((w, k) => g.fillText(w, 48, 190 + k * 150, 704));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default function Works({ filter, onFilter }: { filter: Filter; onFilter: (f: Filter) => void }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const goRef = useRef<(i: number) => void>(() => {});
  const [active, setActive] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const categories = useMemo<Filter[]>(() => ["All", ...Array.from(new Set(ITEMS.map((w) => w.category)))], []);
  const items = useMemo(() => (filter === "All" ? ITEMS : ITEMS.filter((w) => w.category === filter)), [filter]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !items.length) return;
    const N = items.length;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.setAttribute("aria-hidden", "true");
    stage.prepend(renderer.domElement);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const loader = new THREE.TextureLoader();

    const meshes = items.map((w, i) => {
      const uniforms = { uTex: { value: null as THREE.Texture | null }, uVel: { value: 0 }, uAlpha: { value: 0 }, uHover: { value: 0 }, uRatio: { value: new THREE.Vector2(1, 1) } };
      if (w.image) {
        uniforms.uTex.value = loader.load(w.image, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          const a = (t.image as HTMLImageElement).width / (t.image as HTMLImageElement).height;
          uniforms.uRatio.value.set(a > CARD_ASPECT ? CARD_ASPECT / a : 1, a > CARD_ASPECT ? 1 : a / CARD_ASPECT);
        });
      } else uniforms.uTex.value = fallbackTexture(w.title, i);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(CARD_W, CARD_H, 24, 1),
        new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false })
      );
      scene.add(m); return m;
    });

    // Trail layout: the front card sits low-left, the rest recede up and away.
    let trail = { x: -2.3, sx: 1.35, y: -0.7, sy: 0.7, sz: 2.5 };
    const layout = () => {
      const w = stage.clientWidth, h = stage.clientHeight, a = w / h;
      renderer.setSize(w, h); cam.aspect = a;
      cam.position.z = 10 * Math.max(1, 0.62 / a); cam.updateProjectionMatrix();
      trail = a < 1 ? { x: -0.5, sx: 0.55, y: -0.6, sy: 0.7, sz: 2.4 } : { x: -2.3, sx: 1.35, y: -0.7, sy: 0.7, sz: 2.5 };
    };
    layout();
    const ro = new ResizeObserver(layout); ro.observe(stage);

    const lo = N >= 5 ? -1.5 : -0.5, farEnd = Math.min(lo + N, 6);
    let target = 0, current = 0, vel = 0, intro = reduce ? 1 : 0, idle = 0, dragging = false, moved = 0, lastX = 0;
    let hovered = -1, shown = 0, raf = 0, cx = 0, cy = 0;
    const mouse = new THREE.Vector2(9, 9), ray = new THREE.Raycaster();

    const settle = () => { clearTimeout(idle); idle = window.setTimeout(() => { target = Math.round(target); }, 140); };
    const nudge = (d: number) => { target += d; settle(); };
    goRef.current = (i) => { target = Math.round(target) + (mod(i - Math.round(target) + N / 2, N) - N / 2); settle(); };

    const onWheel = (e: WheelEvent) => { e.preventDefault(); nudge((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.0016); };
    const onDown = (e: PointerEvent) => { dragging = true; moved = 0; lastX = e.clientX; };
    const onMove = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
      cx = e.clientX - r.left; cy = e.clientY - r.top;
      if (dragging) { const d = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(d); nudge(-d * 0.004); }
    };
    const onUp = () => {
      dragging = false;
      if (moved > 6 || hovered < 0) return;
      if (hovered !== mod(Math.round(current), N)) return goRef.current(hovered);
      const slug = items[hovered].slug;
      setLeaving(true);
      window.setTimeout(() => { window.location.hash = `#/work/${slug}`; setLeaving(false); }, 550);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === "ArrowDown") nudge(1); if (e.key === "ArrowLeft" || e.key === "ArrowUp") nudge(-1); };
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("keydown", onKey);

    let px = 0, py = 0;
    const tick = (t: number) => {
      intro += (1 - intro) * 0.04;
      const prev = current; current += (target - current) * (reduce ? 1 : 0.085);
      vel += (current - prev - vel) * 0.2;
      const v = reduce ? 0 : clamp(vel * 40, -1.5, 1.5);

      px += (mouse.x * 0.35 - px) * 0.05; py += (mouse.y * 0.2 - py) * 0.05;   // parallax
      cam.position.x = px; cam.position.y = py; cam.lookAt(0, 0, 0);

      ray.setFromCamera(mouse, cam);
      const live = meshes.filter((m) => m.userData.a > 0.4);
      const hit = ray.intersectObjects(live)[0];
      hovered = hit ? meshes.indexOf(hit.object as THREE.Mesh) : -1;
      stage.style.cursor = hovered > -1 ? "none" : "grab";
      const cur = cursorRef.current;
      if (cur) { cur.style.transform = `translate(${cx}px, ${cy}px)`; cur.classList.toggle("is-on", hovered > -1); cur.dataset.label = hovered === mod(Math.round(current), N) ? "Open" : "Go"; }

      meshes.forEach((m, i) => {
        const rel = mod(i - current - lo, N) + lo, e = rel * intro;
        const a = smoothstep(rel, lo + 0.05, lo + (N >= 5 ? 0.9 : 0.45)) * (N >= 5 ? 1 - smoothstep(rel, farEnd - 2.2, farEnd) : 1) * clamp(intro * 1.4, 0, 1);
        m.userData.a = a; m.visible = a > 0.01; m.renderOrder = Math.round(-rel * 100);
        m.position.set(trail.x + e * trail.sx, trail.y + e * trail.sy + Math.sin(t * 0.0007 + i) * 0.035, -e * trail.sz);
        m.rotation.set(-0.08, 0.38, 0.04);
        const u = (m.material as THREE.ShaderMaterial).uniforms;
        u.uVel.value = v; u.uAlpha.value = a;
        u.uHover.value += ((i === hovered ? 1 : 0) - u.uHover.value) * 0.12;
        m.scale.setScalar(1 + u.uHover.value * 0.05);
      });

      const idx = mod(Math.round(current), N);
      if (idx !== shown) { shown = idx; setActive(idx); }
      renderer.render(scene, cam);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf); clearTimeout(idle); ro.disconnect();
      stage.removeEventListener("wheel", onWheel); stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKey);
      meshes.forEach((m) => { m.geometry.dispose(); (m.material as THREE.ShaderMaterial).dispose(); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [items]);

  useEffect(() => setActive(0), [filter]);
  const cur = items[active];

  return (
    <section id="works" className={`works${leaving ? " is-leaving" : ""}`} tabIndex={-1} aria-label="Selected work">
      <div className="works-top">
        <h2 className="works-heading">Selected work</h2>
        <div className="filters" role="group" aria-label="Filter projects">
          {categories.map((c) => (<button key={c} aria-pressed={filter === c} onClick={() => onFilter(c)}>{c}</button>))}
        </div>
      </div>

      <div className="stage" ref={stageRef}>
        <div className="stage-cursor" ref={cursorRef} aria-hidden="true"><span /></div>
      </div>

      <ul className="works-index" aria-hidden="true">
        {items.map((w, i) => (
          <li key={w.slug} style={{ opacity: Math.max(0.18, 1 - Math.abs(i - active) * 0.25) }}>
            <button tabIndex={-1} className={i === active ? "is-active" : ""} onClick={() => goRef.current(i)}>{w.title}</button>
          </li>
        ))}
      </ul>

      <ol className="sr-only">{items.map((w) => (<li key={w.slug}><a href={`#/work/${w.slug}`}>{w.title}</a></li>))}</ol>

      {cur && (
        <div className="works-info" aria-live="polite">
          <p className="works-count">{pad(active + 1)}<span>/{pad(items.length)}</span></p>
          <h3 className="works-title" key={cur.slug}>
            {cur.title.split("").map((ch, i) => (<span key={i} className="ch" style={{ animationDelay: `${i * 22}ms` }}>{ch === " " ? "\u00A0" : ch}</span>))}
          </h3>
          <p className="works-meta" key={`m-${cur.slug}`}>{cur.category}{cur.year ? `, ${cur.year}` : ""}</p>
        </div>
      )}
      <div className="paperOverlay" />
    </section>
  );
}