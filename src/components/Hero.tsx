import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { INTRO, NAME } from "../content";
import BigName from "./BigName";
import Loader, { LOADER_SEEN } from "./Loader";

import firstNameImg from "../assets/queenie.png";
import lastNameImg from "../assets/lau.png";
import flower1Img from "../assets/flower-1.png";
import sleepyProjImg from "../assets/sleepy-proj.png";
import whackAMariLunaImg from "../assets/whack-a-mari-luna.png";

const BLUE = "#0A2A5A";                           // cyanotype background
const TILE_W = 1.0, TILE_H = 1.27;
const FLY = 14;                                   // short flight distance so 1 scroll reaches projects
const rnd = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const { smoothstep, clamp, lerp } = THREE.MathUtils;

const CUSTOM_NAME = {
  first: firstNameImg,
  last: lastNameImg,
};
const CUSTOM_FLOWERS: string[] = [
  flower1Img,
];
const CUSTOM_IMAGES: string[] = [
  sleepyProjImg,
  whackAMariLunaImg,
];

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const seen = () => { try { return sessionStorage.getItem(LOADER_SEEN) === "1"; } catch { return false; } };

type NamePlate = { mesh: THREE.Mesh; i: number; tx: number; ty: number; fx: number; fy: number; fz: number; fr: number; rot: number };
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
    scene.fog = new THREE.Fog(BLUE, 6, 22);              // matches the shorter flight corridor
    const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 120);
    let D = 7, alive = true, raf = 0, visible = true;

    const layout = () => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight || innerHeight);
      renderer.setSize(w, h);
      cam.aspect = w / h;
      D = Math.max(6.4, 8.6 / (0.828 * Math.min(cam.aspect, 1.6)));
      cam.updateProjectionMatrix();
    };
    layout();
    const ro = new ResizeObserver(layout); ro.observe(host);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(host);

    const mouse = { x: 0, y: 0 }, sm = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = -((e.clientY / innerHeight) * 2 - 1); };
    window.addEventListener("pointermove", onMove);

    const namePlates: NamePlate[] = [], pieces: Piece[] = [], disposables: { dispose(): void }[] = [];
    const mat = (map?: THREE.Texture) => { const m = new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }); disposables.push(m); if (map) disposables.push(map); return m; };
    const loader = new THREE.TextureLoader();

    const loadTex = (url: string, onReady: (tex: THREE.Texture, aspect: number) => void) => {
      loader.load(
        url,
        (t) => {
          if (!alive) { t.dispose(); return; }
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 4;
          disposables.push(t);
          const img = t.image as HTMLImageElement;
          const aspect = img && img.height ? img.width / img.height : 1;
          onReady(t, aspect);
        },
        undefined,
        () => {
          console.warn(`[Hero] Failed to load image texture: ${url}`);
        }
      );
    };

    const build = () => {
      const unitGeo = new THREE.PlaneGeometry(1, 1);
      disposables.push(unitGeo);

      // 1. Hand-drawn first & last name artwork flying in from random places.
      const nameSpecs = [
        { src: CUSTOM_NAME.first, ty: 0.85, baseH: TILE_H * 1.15 },
        { src: CUSTOM_NAME.last, ty: -0.8, baseH: TILE_H * 1.15 },
      ];
      nameSpecs.forEach((spec, idx) => {
        const geo = new THREE.PlaneGeometry(TILE_W * 3.2, spec.baseH);
        disposables.push(geo);
        const m = mat();
        m.opacity = 0;
        const mesh = new THREE.Mesh(geo, m);
        mesh.userData.ready = false;
        scene.add(mesh);

        namePlates.push({
          mesh, i: idx,
          tx: (rnd(idx * 5) - 0.5) * 0.06,
          ty: spec.ty + (rnd(idx * 7) - 0.5) * 0.08,
          fx: (rnd(idx * 3 + 1) - 0.5) * 12, fy: (rnd(idx * 3 + 2) - 0.5) * 8, fz: -2 - rnd(idx * 3 + 3) * 6,
          fr: (rnd(idx * 9) - 0.5) * 3, rot: (rnd(idx * 13) - 0.5) * 0.12,
        });

        loadTex(spec.src, (tex, aspect) => {
          m.map = tex;
          m.needsUpdate = true;
          const targetW = Math.min(spec.baseH * aspect, 5.2);
          const targetH = targetW / aspect;
          mesh.scale.set(targetW / (TILE_W * 3.2), targetH / spec.baseH, 1);
          mesh.userData.ready = true;
        });
      });

      // 2. Environment filled with custom flower cut-outs distributed along the shorter flight path.
      const N = 32;
      for (let n = 0; n < N + 5; n++) {
        const front = n >= N;
        const bx = (rnd(n * 4) > 0.5 ? 1 : -1) * ((front ? 4.4 : 2.4) + rnd(n * 6) * 4.8);
        const by = (rnd(n * 8) - 0.5) * 7.5;
        const bz = front ? 1.5 + rnd(n * 11) * 2.5 : -2 - n * ((FLY - 1) / N) - rnd(n * 5) * 0.6;

        const url = CUSTOM_FLOWERS[Math.floor(rnd(n * 2.1) * CUSTOM_FLOWERS.length)] ?? flower1Img;
        const h = 0.8 + rnd(n * 3.3) * 1.5;
        const m = mat();
        m.opacity = 0;
        const mesh = new THREE.Mesh(unitGeo, m);
        mesh.userData.ready = false;
        mesh.scale.set(h, h, 1);
        scene.add(mesh);
        pieces.push({
          mesh, i: n, bx, by, bz,
          rot: (rnd(n * 12) - 0.5) * 1.2, yaw: (rnd(n * 14) - 0.5) * 0.9,
        });
        loadTex(url, (tex, aspect) => {
          m.map = tex;
          m.needsUpdate = true;
          mesh.scale.set(h * aspect, h, 1);
          mesh.userData.ready = true;
        });
      }

      // 3. Custom images hang along the short corridor.
      CUSTOM_IMAGES.slice(0, 4).forEach((url, k) => {
        const m = mat();
        m.opacity = 0;
        const mesh = new THREE.Mesh(unitGeo, m);
        mesh.userData.ready = false;
        mesh.scale.set(2.1, 2.6, 1);
        scene.add(mesh);
        pieces.push({
          mesh, i: 100 + k,
          bx: (k % 2 ? 1 : -1) * 3.3, by: (rnd(k * 4) - 0.5) * 1.6, bz: -4 - k * 3.2,
          rot: (rnd(k * 6) - 0.5) * 0.1, yaw: (k % 2 ? -1 : 1) * 0.35,
        });
        loadTex(url, (tex, aspect) => {
          m.map = tex;
          m.needsUpdate = true;
          mesh.scale.set(2.6 * aspect, 2.6, 1);
          mesh.userData.ready = true;
        });
      });
    };

    const progress = () => {
      const r = wrap.getBoundingClientRect();
      const denom = Math.max(1, r.height - innerHeight);
      return clamp(-r.top / denom, 0, 1);
    };
    let p = 0, fov = 45;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible || !namePlates.length) return;
      const now = performance.now() / 1000, f6 = Math.floor(now * 6), f8 = Math.floor(now * 8);
      const prevP = p; p += (progress() - p) * 0.28;
      const pv = Math.abs(p - prevP), sway = Math.min(p * 6, 1);
      sm.x += (mouse.x - sm.x) * 0.05; sm.y += (mouse.y - sm.y) * 0.05;

      const camZ = D - p * (D + FLY);
      cam.position.set(Math.sin(camZ * 0.12) * 0.5 * sway + sm.x * 0.5, Math.cos(camZ * 0.09) * 0.3 * sway + sm.y * 0.3, camZ);
      cam.lookAt(cam.position.x * 0.4, cam.position.y * 0.4, camZ - 10);
      cam.rotateZ(Math.sin(camZ * 0.07) * 0.03 * sway);
      fov = lerp(fov, 45 + Math.min(pv * 900, 16), 0.1); cam.fov = fov; cam.updateProjectionMatrix();

      const start = startRef.current ?? now;
      namePlates.forEach((L) => {
        if (L.mesh.userData.ready === false) { L.mesh.visible = false; return; }
        const t = now - start - L.i * 0.25;
        const k = t < 0 ? 0 : clamp(Math.floor(t * 8) / 8 / 0.9, 0, 1), e = 1 - Math.pow(1 - k, 3), boil = k >= 1 ? 1 : 0;
        let x = lerp(L.fx + L.tx, L.tx, e) + boil * (rnd(f8 * 3 + L.i) - 0.5) * 0.03;
        let y = lerp(L.fy + L.ty, L.ty, e) + boil * (rnd(f8 * 5 + L.i) - 0.5) * 0.03;
        const z = lerp(L.fz, 0, e);
        let rz = lerp(L.fr, L.rot, e) + boil * (rnd(f8 * 7 + L.i) - 0.5) * 0.05;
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
        const op = (P.mesh.userData.ready === false ? 0 : 1) * smoothstep(d, 0.3, 2.2);
        (P.mesh.material as THREE.MeshBasicMaterial).opacity = op; P.mesh.visible = op > 0.01;
      });

      const ui = uiRef.current, fade = fadeRef.current;
      if (ui) ui.style.opacity = String(clamp((now - start - 2.3) * 1.5, 0, 1) * (1 - smoothstep(p, 0, 0.06)));
      if (fade) fade.style.opacity = String(smoothstep(p, 0.55, 0.92));
      renderer.render(scene, cam);
    };

    build();
    raf = requestAnimationFrame(tick);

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