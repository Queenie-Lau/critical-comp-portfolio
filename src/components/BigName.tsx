import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { INTRO, NAME, PROJECTS } from "../content";
import BigName from "./BigName";
import Loader, { LOADER_SEEN } from "./Loader";

const CREAM = "#f3f0e2", BLUE = "#0A2A5A", FADED = "#a9d4ef", MIST = "#5b97c4";   // cream paper + cyanotype highlights
const TILE_COLORS = [CREAM, FADED, CREAM, MIST, CREAM, FADED, CREAM];
const TILE_W = 1.0, TILE_H = 1.27, PITCH = 1.1;
const FLY = 72;                                   // how far the camera travels through the space
const rnd = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const { smoothstep, clamp, lerp } = THREE.MathUtils;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const seen = () => { try { return sessionStorage.getItem(LOADER_SEEN) === "1"; } catch { return false; } };

/* ---------- Paper-collage textures (all drawn in code, no assets) ---------- */
const toTex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const shadow = (g: CanvasRenderingContext2D) => { g.shadowColor = "rgba(0,0,0,0.3)"; g.shadowBlur = 10; g.shadowOffsetY = 4; };

function tornPath(g: CanvasRenderingContext2D, w: number, h: number, seed: number, m = 16) {
  const pts: [number, number][] = [];
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    for (let k = 0; k < 18; k++) {
      const t = k / 18;
      pts.push([lerp(x0, x1, t) + (rnd(seed + pts.length * 1.7) - 0.5) * m, lerp(y0, y1, t) + (rnd(seed + pts.length * 2.3) - 0.5) * m]);
    }
  };
  edge(m, m, w - m, m); edge(w - m, m, w - m, h - m); edge(w - m, h - m, m, h - m); edge(m, h - m, m, m);
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
}

function paper(w: number, h: number, fill: string, seed: number, draw?: (g: CanvasRenderingContext2D) => void) {
  const c = canvas(w, h), g = c.getContext("2d")!;
  shadow(g); tornPath(g, w, h, seed); g.fillStyle = fill; g.fill();
  g.shadowColor = "transparent";
  g.save(); tornPath(g, w, h, seed); g.clip();
  for (let i = 0; i < 260; i++) { g.fillStyle = rnd(seed + i) > 0.5 ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.05)"; g.fillRect(rnd(seed + i * 3) * w, rnd(seed + i * 5) * h, 2, 2); }
  draw?.(g); g.restore();
  return toTex(c);
}

function blob(color: string, seed: number) {
  const c = canvas(256, 256), g = c.getContext("2d")!;
  shadow(g); g.beginPath();
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2, r = 100 + (rnd(seed + i * 3.1) - 0.5) * 22;
    const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath(); g.fillStyle = color; g.fill();
  return toTex(c);
}

function flower(color: string) {
  const c = canvas(256, 256), g = c.getContext("2d")!;
  g.translate(128, 128); shadow(g); g.fillStyle = color;
  for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.beginPath(); g.ellipse(0, -70, 22, 50, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
  g.shadowColor = "transparent"; g.strokeStyle = BLUE; g.lineWidth = 2;
  for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.beginPath(); g.moveTo(0, -32); g.lineTo(0, -106); g.stroke(); g.restore(); }
  g.fillStyle = BLUE; g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill();
  return toTex(c);
}

type Letter = { mesh: THREE.Mesh; i: number; tx: number; ty: number; fx: number; fy: number; fz: number; fr: number; rot: number };
type Piece = { mesh: THREE.Mesh; i: number; bx: number; by: number; bz: number; rot: number; yaw: number };

export default function Hero({ onCue }: { onCue: () => void }) {
  const wrapRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const uiRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<number | null>(seen() ? performance.now() / 1000 + 0.2 : null);
  const [loading, setLoading] = useState(() => !seen() && !reduced());
  const [fallback, setFallback] = useState(reduced);

  useEffect(() => {
    if (fallback) return;
    const host = hostRef.current!, wrap = wrapRef.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { setFallback(true); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BLUE);
    scene.fog = new THREE.Fog(BLUE, 9, 48);              // distant paper melts into the blue
    const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 120);
    let D = 7, alive = true, raf = 0, visible = true;

    const layout = () => {
      const w = host.clientWidth, h = host.clientHeight;
      renderer.setSize(w, h); cam.aspect = w / h;
      D = Math.max(6.4, 8.6 / (0.828 * Math.min(cam.aspect, 1.6)));   // keeps the whole name in frame
      cam.updateProjectionMatrix();
    };
    layout();
    const ro = new ResizeObserver(layout); ro.observe(host);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(host);

    const mouse = { x: 0, y: 0 }, sm = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = -((e.clientY / innerHeight) * 2 - 1); };
    window.addEventListener("pointermove", onMove);

    const letters: Letter[] = [], pieces: Piece[] = [], disposables: { dispose(): void }[] = [];
    const mat = (map?: THREE.Texture) => { const m = new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }); disposables.push(m); if (map) disposables.push(map); return m; };

    const build = () => {
      // 1. The name: one torn-paper tile per letter, flying in from random places.
      let idx = 0;
      [NAME.first, NAME.last].forEach((word, r) => {
        const chars = word.toUpperCase().split("");
        chars.forEach((ch, c) => {
          const tex = paper(300, 380, TILE_COLORS[idx % TILE_COLORS.length], idx * 11 + 3, (g) => {
            g.fillStyle = BLUE; g.font = '800 250px "Cossette Titre", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, 150, 205);
          });
          const geo = new THREE.PlaneGeometry(TILE_W, TILE_H); disposables.push(geo);
          const mesh = new THREE.Mesh(geo, mat(tex)); scene.add(mesh);
          letters.push({
            mesh, i: idx,
            tx: (c - (chars.length - 1) / 2) * PITCH + (rnd(idx * 5) - 0.5) * 0.06,
            ty: (r === 0 ? 0.85 : -0.8) + (rnd(idx * 7) - 0.5) * 0.08,
            fx: (rnd(idx * 3 + 1) - 0.5) * 12, fy: (rnd(idx * 3 + 2) - 0.5) * 8, fz: -2 - rnd(idx * 3 + 3) * 6,
            fr: (rnd(idx * 9) - 0.5) * 3, rot: (rnd(idx * 13) - 0.5) * 0.12,
          });
          idx++;
        });
      });

      // 2. The environment: collage cut-outs scattered along the flight path.
      const bank = {
        torn: [CREAM, FADED, MIST].map((c, k) => ({ t: paper(320, 260, c, k * 7 + 1), a: 320 / 260 })),
        strip: [CREAM, FADED].map((c, k) => ({ t: paper(440, 96, c, k * 5 + 40), a: 440 / 96 })),
        blob: [CREAM, FADED, MIST].map((c, k) => ({ t: blob(c, k * 9 + 5), a: 1 })),
        flower: [CREAM, FADED].map((c) => ({ t: flower(c), a: 1 })),
      };
      const kinds = ["torn", "flower", "strip", "blob", "flower", "torn"] as const;
      const geo = new THREE.PlaneGeometry(1, 1); disposables.push(geo);
      const N = 46;
      for (let n = 0; n < N + 7; n++) {
        const kind = kinds[n % kinds.length], opts = bank[kind];
        const pick = opts[Math.floor(rnd(n * 2.1) * opts.length)];
        const h = kind === "strip" ? 0.4 + rnd(n * 3.3) * 0.3 : 0.8 + rnd(n * 3.3) * 1.5;
        const mesh = new THREE.Mesh(geo, mat(pick.t)); mesh.scale.set(h * pick.a, h, 1); scene.add(mesh);
        const front = n >= N;                          // a few pieces frame the name up close
        pieces.push({
          mesh, i: n,
          bx: (rnd(n * 4) > 0.5 ? 1 : -1) * ((front ? 4.4 : 2.4) + rnd(n * 6) * 4.8),
          by: (rnd(n * 8) - 0.5) * 7.5,
          bz: front ? 1.5 + rnd(n * 11) * 2.5 : -3 - n * (66 / N) - rnd(n * 5) * 1.5,
          rot: (rnd(n * 12) - 0.5) * 1.2, yaw: (rnd(n * 14) - 0.5) * 0.9,
        });
      }

      // 3. Project images hang in the corridor like a gallery (only if a project has an `image`).
      const loader = new THREE.TextureLoader();
      (PROJECTS as unknown as { image?: string }[]).filter((p) => p.image).slice(0, 6).forEach((p, k) => {
        const m = mat(); m.opacity = 0;
        const mesh = new THREE.Mesh(geo, m); mesh.userData.ready = false; mesh.scale.set(2.1, 2.6, 1); scene.add(mesh);
        loader.load(p.image!, (t) => {
          t.colorSpace = THREE.SRGBColorSpace; m.map = t; m.needsUpdate = true; disposables.push(t);
          const img = t.image as HTMLImageElement; mesh.scale.set(2.6 * (img.width / img.height), 2.6, 1); mesh.userData.ready = true;
        });
        pieces.push({ mesh, i: 100 + k, bx: (k % 2 ? 1 : -1) * 3.3, by: (rnd(k * 4) - 0.5) * 1.6, bz: -11 - k * 9, rot: (rnd(k * 6) - 0.5) * 0.1, yaw: (k % 2 ? -1 : 1) * 0.35 });
      });
    };

    const progress = () => { const r = wrap.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight), 0, 1); };
    let p = 0, fov = 45;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible || !letters.length) return;
      const now = performance.now() / 1000, f6 = Math.floor(now * 6), f8 = Math.floor(now * 8);   // stop-motion frame rates
      const prevP = p; p += (progress() - p) * 0.08;
      const pv = Math.abs(p - prevP), sway = Math.min(p * 6, 1);
      sm.x += (mouse.x - sm.x) * 0.05; sm.y += (mouse.y - sm.y) * 0.05;

      // camera flies forward through the collage
      const camZ = D - p * (D + FLY);
      cam.position.set(Math.sin(camZ * 0.12) * 0.5 * sway + sm.x * 0.5, Math.cos(camZ * 0.09) * 0.3 * sway + sm.y * 0.3, camZ);
      cam.lookAt(cam.position.x * 0.4, cam.position.y * 0.4, camZ - 10);
      cam.rotateZ(Math.sin(camZ * 0.07) * 0.03 * sway);
      fov = lerp(fov, 45 + Math.min(pv * 900, 16), 0.1); cam.fov = fov; cam.updateProjectionMatrix();

      // name assembles in stepped (stop-motion) frames, then "boils" slightly like cut paper
      const start = startRef.current;
      letters.forEach((L) => {
        const t = start == null ? -1 : now - start - L.i * 0.16;
        const k = t < 0 ? 0 : clamp(Math.floor(t * 8) / 8 / 0.9, 0, 1), e = 1 - Math.pow(1 - k, 3), boil = k >= 1 ? 1 : 0;
        let x = lerp(L.fx + L.tx, L.tx, e) + boil * (rnd(f8 * 3 + L.i) - 0.5) * 0.03;
        let y = lerp(L.fy + L.ty, L.ty, e) + boil * (rnd(f8 * 5 + L.i) - 0.5) * 0.03;
        const z = lerp(L.fz, 0, e);
        let rz = lerp(L.fr, L.rot, e) + boil * (rnd(f8 * 7 + L.i) - 0.5) * 0.05;
        // as the camera reaches the name, the letters scatter outward and you pass through
        const d = camZ - z, s = 1 - smoothstep(d, 0.8, 5), ang = Math.atan2(y - cam.position.y, x - cam.position.x);
        x += Math.cos(ang) * s * 4; y += Math.sin(ang) * s * 3; rz += s * (rnd(L.i * 17) - 0.5) * 2;
        L.mesh.position.set(x, y, z); L.mesh.rotation.set(0, 0, rz);
        const op = smoothstep(k, 0, 0.25) * smoothstep(d, 0.3, 1);
        (L.mesh.material as THREE.MeshBasicMaterial).opacity = op; L.mesh.visible = op > 0.01;
      });

      const xs = Math.min(1, cam.aspect * 0.9);
      pieces.forEach((P) => {
        const n = P.i, d = camZ - P.bz;
        P.mesh.position.set(P.bx * xs + (rnd(f6 * 3 + n) - 0.5) * 0.05, P.by + Math.sin(now * 0.4 + n) * 0.15 + (rnd(f6 * 5 + n) - 0.5) * 0.06, P.bz);
        P.mesh.rotation.set(0, P.yaw, P.rot + (rnd(f6 * 7 + n) - 0.5) * 0.06);
        const op = (P.mesh.userData.ready === false ? 0 : 1) * smoothstep(d, 0.3, 2.2) * (start == null ? 0 : 1);
        (P.mesh.material as THREE.MeshBasicMaterial).opacity = op; P.mesh.visible = op > 0.01;
      });

      const ui = uiRef.current, fade = fadeRef.current;
      if (ui) ui.style.opacity = String(clamp((now - (start ?? now) - 2.3) * 1.5, 0, 1) * (start == null ? 0 : 1) * (1 - smoothstep(p, 0, 0.06)));
      if (fade) fade.style.opacity = String(smoothstep(p, 0.9, 0.995));   // melts into the cream works section
      renderer.render(scene, cam);
    };

    document.fonts.load('800 200px "Cossette Titre"').catch(() => {}).then(() => { if (alive) { build(); raf = requestAnimationFrame(tick); } });

    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener("pointermove", onMove);
      disposables.forEach((d) => d.dispose());
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [fallback]);

  if (fallback) {
    return (
      <header className="hero">
        <BigName />
        <p className="role">{INTRO.role}</p>
        <button className="scroll-cue" onClick={onCue}>view works <span aria-hidden="true">↓</span></button>
      </header>
    );
  }

  return (
    <>
      {loading && (
        <Loader
          onExit={() => { startRef.current = performance.now() / 1000 + 0.45; }}
          onDone={() => setLoading(false)}
        />
      )}
      <header className="landing" ref={wrapRef}>
        <div className="landing-sticky" ref={hostRef}>
          <h1 className="sr-only">{NAME.first} {NAME.last}</h1>
          <div className="landing-ui" ref={uiRef}>
            <p className="landing-role">{INTRO.role}</p>
            <button className="scroll-cue" onClick={onCue}>scroll <span aria-hidden="true">↓</span></button>
          </div>
          <div className="landing-fade" ref={fadeRef} />
        </div>
      </header>
    </>
  );
}