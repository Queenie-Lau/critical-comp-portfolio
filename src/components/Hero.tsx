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
import empireStateBuildingImg from "../assets/empire-state-building.png";

const TILE_W = 1.0, TILE_H = 1.27;
const FLY = 14;                                   // short flight distance so 1 scroll reaches projects
const rnd = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const { smoothstep, clamp, lerp } = THREE.MathUtils;

const CUSTOM_NAME = { first: firstNameImg, last: lastNameImg };
const CUSTOM_FLOWERS: string[] = [flower1Img];
const CUSTOM_IMAGES: string[] = [sleepyProjImg, whackAMariLunaImg];

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const seen = () => { try { return sessionStorage.getItem(LOADER_SEEN) === "1"; } catch { return false; } };

/** Per-object motion state: drag offset (dx, dy), throw velocity, lift, hover, and the mouse-follow offset (fx, fy). */
type Dyn = { dx: number; dy: number; vx: number; vy: number; lift: number; hov: number; fx: number; fy: number };
const dyn = (): Dyn => ({ dx: 0, dy: 0, vx: 0, vy: 0, lift: 0, hov: 0, fx: 0, fy: 0 });
type NamePlate = Dyn & { mesh: THREE.Mesh; i: number; tx: number; ty: number; fx0: number; fy0: number; fz: number; fr: number; rot: number };
type Piece = Dyn & { mesh: THREE.Mesh; i: number; bx: number; by: number; bz: number; rot: number; yaw: number };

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
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFallback(true); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.prepend(renderer.domElement);
    host.style.touchAction = "pan-y";               // vertical swipes still scroll the page on touch screens
    host.style.userSelect = "none";

    const scene = new THREE.Scene();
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

    // ---- pointer: smoothed position for parallax, plus raycasting for hover / drag ----
    const mouse = { x: 0, y: 0 }, sm = { x: 0, y: 0 };
    const ndc = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    const W = { x: 0, y: 0 };                                       // scratch: pointer position on a plane at some depth
    const worldAt = (z: number) => {                                // where the pointer ray crosses the plane z
      const { origin: o, direction: d } = ray.ray;
      const t = (z - o.z) / d.z;
      W.x = o.x + d.x * t; W.y = o.y + d.y * t;
    };
    let hovered: (NamePlate | Piece) | null = null, drag: (NamePlate | Piece) | null = null;
    const grab = { x: 0, y: 0 };

    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
      mouse.x = ndc.x; mouse.y = ndc.y;
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !hovered || (e.target as HTMLElement).closest("button")) return;
      drag = hovered;
      ray.setFromCamera(ndc, cam);
      worldAt(drag.mesh.position.z);
      grab.x = W.x - drag.mesh.position.x; grab.y = W.y - drag.mesh.position.y;   // keep the spot you grabbed under the cursor
      e.preventDefault();
    };
    const onUp = () => { drag = null; };
    const onLeave = (e: MouseEvent) => { if (!e.relatedTarget) { mouse.x = 0; mouse.y = 0; } };
    window.addEventListener("pointermove", onMove);
    host.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    document.addEventListener("mouseout", onLeave);

    const namePlates: NamePlate[] = [], pieces: Piece[] = [], disposables: { dispose(): void }[] = [];
    const mat = (map?: THREE.Texture) => { const m = new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }); disposables.push(m); if (map) disposables.push(map); return m; };
    const setBase = (mesh: THREE.Mesh, sx: number, sy: number) => { mesh.userData.bs = [sx, sy]; mesh.scale.set(sx, sy, 1); };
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
          onReady(t, img && img.height ? img.width / img.height : 1);
        },
        undefined,
        () => { console.warn(`[Hero] Failed to load image texture: ${url}`); }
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
        const m = mat(); m.opacity = 0;
        const mesh = new THREE.Mesh(geo, m);
        mesh.userData.ready = false;
        setBase(mesh, 1, 1);
        scene.add(mesh);
        namePlates.push({
          ...dyn(), mesh, i: idx,
          tx: (rnd(idx * 5) - 0.5) * 0.06,
          ty: spec.ty + (rnd(idx * 7) - 0.5) * 0.08,
          fx0: (rnd(idx * 3 + 1) - 0.5) * 12, fy0: (rnd(idx * 3 + 2) - 0.5) * 8, fz: -2 - rnd(idx * 3 + 3) * 6,
          fr: (rnd(idx * 9) - 0.5) * 3, rot: (rnd(idx * 13) - 0.5) * 0.12,
        });
        loadTex(spec.src, (tex, aspect) => {
          m.map = tex; m.needsUpdate = true;
          const targetW = Math.min(spec.baseH * aspect, 5.2), targetH = targetW / aspect;
          setBase(mesh, targetW / (TILE_W * 3.2), targetH / spec.baseH);
          mesh.userData.ready = true;
        });
      });

      // 2. Flower cut-outs along the flight path.
      const N = 32;
      for (let n = 0; n < N + 5; n++) {
        const front = n >= N;
        const bx = (rnd(n * 4) > 0.5 ? 1 : -1) * ((front ? 4.4 : 2.4) + rnd(n * 6) * 4.8);
        const by = (rnd(n * 8) - 0.5) * 7.5;
        const bz = front ? 1.5 + rnd(n * 11) * 2.5 : -2 - n * ((FLY - 1) / N) - rnd(n * 5) * 0.6;
        const url = CUSTOM_FLOWERS[Math.floor(rnd(n * 2.1) * CUSTOM_FLOWERS.length)] ?? flower1Img;
        const h = 0.8 + rnd(n * 3.3) * 1.5;
        const m = mat(); m.opacity = 0;
        const mesh = new THREE.Mesh(unitGeo, m);
        mesh.userData.ready = false;
        setBase(mesh, h, h);
        scene.add(mesh);
        pieces.push({ ...dyn(), mesh, i: n, bx, by, bz, rot: (rnd(n * 12) - 0.5) * 1.2, yaw: (rnd(n * 14) - 0.5) * 0.9 });
        loadTex(url, (tex, aspect) => { m.map = tex; m.needsUpdate = true; setBase(mesh, h * aspect, h); mesh.userData.ready = true; });
      }

      // 3. Project images hang along the corridor.
      CUSTOM_IMAGES.slice(0, 4).forEach((url, k) => {
        const m = mat(); m.opacity = 0;
        const mesh = new THREE.Mesh(unitGeo, m);
        mesh.userData.ready = false;
        setBase(mesh, 2.1, 2.6);
        scene.add(mesh);
        pieces.push({
          ...dyn(), mesh, i: 100 + k,
          bx: (k % 2 ? 1 : -1) * 3.3, by: (rnd(k * 4) - 0.5) * 1.6, bz: -4 - k * 3.2,
          rot: (rnd(k * 6) - 0.5) * 0.1, yaw: (k % 2 ? -1 : 1) * 0.35,
        });
        loadTex(url, (tex, aspect) => { m.map = tex; m.needsUpdate = true; setBase(mesh, 2.6 * aspect, 2.6); mesh.userData.ready = true; });
      });
    };

    const progress = () => {
      const r = wrap.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
    };
    let p = 0, fov = 45;

    /** Drag + throw + hover + lift for one object. Returns the lean (z-rotation) caused by its motion. */
    const drive = (o: NamePlate | Piece, baseX: number, baseY: number, z: number) => {
      if (drag === o) {
        worldAt(z);
        const tx = W.x - grab.x - baseX - o.fx, ty = W.y - grab.y - baseY - o.fy, px = o.dx, py = o.dy;
        o.dx += (tx - o.dx) * 0.25; o.dy += (ty - o.dy) * 0.25;          // eased follow, so it glides rather than snaps
        o.vx = o.dx - px; o.vy = o.dy - py;
        o.lift += (1 - o.lift) * 0.2;
      } else {
        o.dx += o.vx; o.dy += o.vy; o.vx *= 0.9; o.vy *= 0.9;            // let go: a soft toss that settles
        o.lift += (0 - o.lift) * 0.12;
      }
      o.dx = clamp(o.dx, -7, 7); o.dy = clamp(o.dy, -5, 5);
      o.hov += ((hovered === o && !drag ? 1 : 0) - o.hov) * 0.15;
      const [sx, sy] = (o.mesh.userData.bs ?? [1, 1]) as number[], sc = 1 + o.lift * 0.06 + o.hov * 0.03;
      o.mesh.scale.set(sx * sc, sy * sc, 1);
      o.mesh.renderOrder = drag === o ? 999 : 0;
      return clamp(o.vx * 2.5, -0.35, 0.35);
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible || !namePlates.length) return;
      const now = performance.now() / 1000, f6 = Math.floor(now * 6), f8 = Math.floor(now * 8);
      const prevP = p; p += (progress() - p) * 0.28;
      document.body.classList.toggle("is-done", p >= 0.92);
      const pv = Math.abs(p - prevP), sway = Math.min(p * 6, 1);
      sm.x += (mouse.x - sm.x) * 0.05; sm.y += (mouse.y - sm.y) * 0.05;

      // camera: flies forward, and leans toward the pointer so the whole space shifts in 3D
      const camZ = D - p * (D + FLY);
      cam.position.set(Math.sin(camZ * 0.12) * 0.5 * sway + sm.x * 0.8, Math.cos(camZ * 0.09) * 0.3 * sway + sm.y * 0.5, camZ);
      cam.lookAt(sm.x * 0.25, sm.y * 0.15, camZ - 10);
      cam.rotateZ(Math.sin(camZ * 0.07) * 0.03 * sway - sm.x * 0.015);
      fov = lerp(fov, 45 + Math.min(pv * 900, 16), 0.1); cam.fov = fov; cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      ray.setFromCamera(ndc, cam);

      // what is under the pointer? (the front-most visible object)
      if (!drag) {
        const all: (NamePlate | Piece)[] = [...namePlates, ...pieces];
        const live = all.filter((o) => o.mesh.visible && (o.mesh.material as THREE.MeshBasicMaterial).opacity > 0.4);
        const hit = ray.intersectObjects(live.map((o) => o.mesh))[0];
        hovered = hit ? live.find((o) => o.mesh === hit.object) ?? null : null;
      }
      host.style.cursor = drag ? "grabbing" : hovered ? "grab" : "";

      const start = startRef.current ?? now;
      namePlates.forEach((L) => {
        if (L.mesh.userData.ready === false) { L.mesh.visible = false; return; }
        const t = now - start - L.i * 0.25;
        const k = t < 0 ? 0 : clamp(Math.floor(t * 8) / 8 / 0.9, 0, 1), e = 1 - Math.pow(1 - k, 3), boil = k >= 1 ? 1 : 0;
        let x = lerp(L.fx0 + L.tx, L.tx, e) + boil * (rnd(f8 * 3 + L.i) - 0.5) * 0.03;
        let y = lerp(L.fy0 + L.ty, L.ty, e) + boil * (rnd(f8 * 5 + L.i) - 0.5) * 0.03;
        const z = lerp(L.fz, 0, e);
        let rz = lerp(L.fr, L.rot, e) + boil * (rnd(f8 * 7 + L.i) - 0.5) * 0.05;
        const d = camZ - z, s = 1 - smoothstep(d, 0.8, 5), ang = Math.atan2(y - cam.position.y, x - cam.position.x);
        x += Math.cos(ang) * s * 4; y += Math.sin(ang) * s * 3; rz += s * (rnd(L.i * 17) - 0.5) * 2;
        const lean = drive(L, x, y, z);
        L.mesh.position.set(x + L.dx, y + L.dy, z); L.mesh.rotation.set(0, 0, rz + lean);
        const op = smoothstep(k, 0, 0.25) * smoothstep(d, 0.3, 1);
        (L.mesh.material as THREE.MeshBasicMaterial).opacity = op; L.mesh.visible = op > 0.01;
      });

      const xs = Math.min(1, cam.aspect * 0.9);
      pieces.forEach((P) => {
        const n = P.i, d = camZ - P.bz;
        const bx = P.bx * xs, by = P.by + Math.sin(now * 0.4 + n) * 0.15;
        // flowers drift a little toward the pointer (project images only a hint), with a tiny lean in that direction
        worldAt(P.bz);
        const kf = n >= 100 ? 0.015 : 0.05;
        const tx = drag === P ? 0 : clamp((W.x - bx) * kf, -0.45, 0.45), ty = drag === P ? 0 : clamp((W.y - by) * kf, -0.45, 0.45);
        P.fx += (tx - P.fx) * 0.06; P.fy += (ty - P.fy) * 0.06;
        const lean = drive(P, bx, by, P.bz);
        P.mesh.position.set(bx + P.dx + P.fx + (rnd(f6 * 3 + n) - 0.5) * 0.05, by + P.dy + P.fy + (rnd(f6 * 5 + n) - 0.5) * 0.06, P.bz);
        P.mesh.rotation.set(0, P.yaw, P.rot + (rnd(f6 * 7 + n) - 0.5) * 0.06 - P.fx * 0.25 + lean);
        const op = (P.mesh.userData.ready === false ? 0 : 1) * smoothstep(d, 0.3, 2.2) * (1 - smoothstep(d, 12, 22));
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
      document.body.classList.remove("is-done");
      window.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("mouseout", onLeave);
      host.style.cursor = "";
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