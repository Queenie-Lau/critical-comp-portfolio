import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import KOI_SRC from "../assets/koi.txt?raw";
import { EMAIL } from "../content";

/* Palette: matches the site's cyanotype tokens */
const CREAM = "#f3f0e2", CYAN = "#b5e6ed", MIST = "#3a98b8";
const NIGHT = "#001b31", FOG = "#0b4a70";
const { clamp, lerp } = THREE.MathUtils;
const TF = (px: number) => `800 ${px}px "Cossette Titre", sans-serif`;
const BF = (px: number) => `500 ${px}px "DM Sans", sans-serif`;
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- the river ---------- */
const RIVER_HW = 6;                          // half-width of the water channel (world units)
const STATIONS = [30, 64, 98];          // distance downstream of each block of text
const VIEW = 11;                             // how far in front of a block the camera settles
const CAM_Y = 1.7;
const LEG = "240svh";                        // scroll length between two stops: raise to drift slower
const MOON = new THREE.Vector3(0.28, 0.2, -1).normalize();
const RIVER_PTS: [number, number][] = [[0, 24], [3, 0], [-5, -30], [6, -62], [-6, -94], [5, -126], [-3, -158], [2, -190], [0, -230]];

/* Scroll progress -> distance downstream. The camera holds still around each stop, then glides. */
const HOLD = 0.2;
const camDist = (p: number) => {
  const seg = p * (STATIONS.length - 1), i = Math.min(STATIONS.length - 2, Math.floor(seg)), s = seg - i;
  const u = clamp((s - HOLD) / (1 - 2 * HOLD), 0, 1), e = u * u * u * (u * (u * 6 - 15) + 10);
  return lerp(STATIONS[i], STATIONS[i + 1], e) - VIEW;
};

/* ---------- the koi, drawn dot by dot from koi.txt (font-independent) ---------- */
const BRAILLE_DOTS: [number, number, number][] = [[0, 0, 1], [0, 1, 2], [0, 2, 4], [1, 0, 8], [1, 1, 16], [1, 2, 32], [0, 3, 64], [1, 3, 128]];
function koiCanvas(src: string) {
  const dots: [number, number][] = [];
  src.replace(/\r/g, "").split("\n").forEach((row, y) => Array.from(row).forEach((ch, x) => {
    const b = (ch.codePointAt(0) ?? 0) - 0x2800;
    if (b > 0 && b < 256) for (const [cx, cy, m] of BRAILLE_DOTS) if (b & m) dots.push([x * 2 + cx, y * 4 + cy]);
  }));
  if (!dots.length) return null;
  const xs = dots.map((d) => d[0]), ys = dots.map((d) => d[1]);
  const x0 = Math.min(...xs) - 2, y0 = Math.min(...ys) - 2, cols = Math.max(...xs) - x0 + 3, rows = Math.max(...ys) - y0 + 3;
  const P = 12, c = document.createElement("canvas"); c.width = cols * P; c.height = rows * P;
  const g = c.getContext("2d")!;
  g.shadowColor = "rgba(181,230,237,0.55)"; g.shadowBlur = P * 0.7;
  for (const [x, y] of dots) {
    // soft patches like koi markings, in the site palette
    const n = Math.sin(x * 0.11 + 1.3) + Math.sin(y * 0.07 + 0.4) + Math.sin((x + y) * 0.05 + 2.0);
    g.fillStyle = n > 0.9 ? CYAN : n < -1.3 ? MIST : CREAM;
    g.beginPath(); g.arc((x - x0 + 0.5) * P, (y - y0 + 0.5) * P, P * 0.36, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/* ---------- shaders ---------- */
const SKY_VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = `
  uniform vec3 uTop, uHorizon, uGlow, uMoon, uMoonDir; uniform float uTime; varying vec3 vDir;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    vec3 d = normalize(vDir); float y = d.y;
    vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.55, y));
    col += uGlow * exp(-abs(y) * 10.0) * 0.25;
    vec2 sp = vec2(atan(d.z, d.x), asin(clamp(y, -1.0, 1.0))) * 140.0; vec2 id = floor(sp);
    float star = step(0.993, hash(id)) * smoothstep(0.04, 0.35, y);
    float tw = 0.55 + 0.45 * sin(uTime * (1.0 + hash(id + 3.0) * 2.0) + hash(id + 1.0) * 40.0);
    col += star * tw * max(0.0, 1.0 - length(fract(sp) - 0.5) * 2.4) * 0.9;
    float m = dot(d, normalize(uMoonDir));
    col += uMoon * smoothstep(0.99955, 0.99975, m);
    col += uGlow * (pow(max(m, 0.0), 80.0) * 0.6 + pow(max(m, 0.0), 8.0) * 0.12);
    gl_FragColor = vec4(col, 1.0);
  }`;

// Mirror reflection, perturbed by flowing ripples, with fresnel, a moonlight path and distance fog.
const WaterShader = {
  name: "RiverShader",
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: { value: 0 }, uSpeed: { value: 0 }, uPtr: { value: new THREE.Vector2(0, 0) }, uPtrOn: { value: 0 },
    uCam: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Color("#00304f") }, uFog: { value: new THREE.Color(FOG) },
    uFogNear: { value: 22 }, uFogFar: { value: 90 }, uMoonDir: { value: MOON.clone() }, uGlint: { value: new THREE.Color(CREAM) },
  },
  vertexShader: `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
    void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uSpeed, uPtrOn, uFogNear, uFogFar;
    uniform vec2 uPtr; uniform vec3 uCam, uDeep, uFog, uMoonDir, uGlint; varying vec4 vUv; varying vec3 vWorld;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float height(vec2 p){
      vec2 q = p + vec2(0.0, uTime * 0.8);
      float h = noise(q * vec2(0.9, 0.45)) * 0.5 + noise(q * 1.9 + 3.1) * 0.28 + noise(q * 4.6 - uTime * 0.5) * 0.12;
      h += sin(p.x * 1.4 + uTime * 1.2) * 0.04 + sin(p.y * 2.3 - uTime * 1.7) * 0.03;
      float d = length(p - uPtr);
      h += sin(d * 5.0 - uTime * 4.2) * exp(-d * 0.65) * 0.3 * uPtrOn;
      return h * (1.0 + uSpeed * 1.5);
    }
    void main(){
      vec2 p = vWorld.xz; float e = 0.08, h0 = height(p);
      vec3 n = normalize(vec3((h0 - height(p + vec2(e, 0.0))) / e * 0.55, 1.0, (h0 - height(p + vec2(0.0, e))) / e * 0.55));
      vec3 v = normalize(uCam - vWorld);
      float f = pow(1.0 - max(dot(v, n), 0.0), 3.0);
      vec3 refl = texture2D(tDiffuse, vUv.xy / vUv.w + n.xz * 0.05).rgb;
      vec3 col = mix(uDeep, refl, clamp(0.3 + f * 1.1, 0.0, 1.0));
      vec3 r = reflect(-v, n); float m = max(dot(r, normalize(uMoonDir)), 0.0);
      col += uGlint * (pow(m, 260.0) * 1.6 + pow(m, 18.0) * 0.12);
      float dist = length(uCam - vWorld), fog = smoothstep(uFogNear, uFogFar, dist);
      col = mix(col, uFog, fog);
      gl_FragColor = vec4(col, mix(0.55, 1.0, clamp(f * 1.6 + fog, 0.0, 1.0)));
    }`,
};

// Koi: the tail sweeps side to side (more toward the tail), and the image wavers as if seen through water.
const KOI_VERT = `
  uniform float uTime, uPh, uAmp; varying vec2 vUv; varying float vDepth;
  void main(){
    vUv = uv; vec3 p = position; float tail = 1.0 - uv.y;
    p.x += sin(uTime * 2.6 + uPh - tail * 4.2) * uAmp * pow(tail, 1.5);
    p.x += sin(uTime * 1.3 + uPh) * 0.03;
    vec4 mv = modelViewMatrix * vec4(p, 1.0); vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const KOI_FRAG = `
  uniform sampler2D uMap; uniform vec3 uTint, uDeep, uFog; uniform float uTime, uOpacity, uFogNear, uFogFar;
  varying vec2 vUv; varying float vDepth;
  void main(){
    vec2 uv = vUv + vec2(sin(vUv.y * 38.0 + uTime * 2.0), cos(vUv.x * 30.0 + uTime * 1.7)) * 0.003;
    vec4 c = texture2D(uMap, uv); if (c.a < 0.02) discard;
    vec3 col = mix(c.rgb * uTint, uDeep, 0.1) * 1.15;
    float fog = smoothstep(uFogNear, uFogFar, vDepth);
    gl_FragColor = vec4(mix(col, uFog, fog), c.a * uOpacity * (1.0 - fog * 0.7));
  }`;

const POST_FRAG = `
  uniform sampler2D tDiffuse; uniform float uTime, uAb, uSpeed; varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    vec2 uv = vUv; float t = uTime;
    vec2 w = vec2(sin(uv.y * 12.0 + t * 0.9), cos(uv.x * 10.0 + t * 0.7)) * 0.0006 * (1.0 + uSpeed * 5.0);
    vec2 c = uv - 0.5;
    vec2 ab = (c * 0.0012 + c * dot(c, c) * 0.02) * uAb;
    vec3 col = vec3(texture2D(tDiffuse, uv + w + ab).r, texture2D(tDiffuse, uv + w).g, texture2D(tDiffuse, uv + w - ab).b);
    col *= mix(0.55, 1.0, smoothstep(0.95, 0.25, length(c * vec2(1.0, 0.9))));
    col += (hash(gl_FragCoord.xy + floor(t * 12.0)) - 0.5) * 0.02;
    gl_FragColor = vec4(col, 1.0);
    gl_FragColor = linearToOutputTexel(gl_FragColor);
  }`;

/* Styles ship with the component, so the page works without a separate stylesheet import. */
const RIVER_CSS = `/* Contact: a river at night.
   The article is tall (its height is the length of the trip downstream) and the scene sits in a
   sticky, viewport-sized frame inside it, like .landing-sticky. Sticky (not fixed) matters here:
   .page animates \`transform\`, which would trap position: fixed children inside the page box. */

.contact.contact-water {
    --river-leg: 240svh;     /* scroll distance between two stops; raise it to drift slower */
    position: relative;
    padding: 0;
    min-height: 0;
}

.river-sticky {
    position: sticky;
    top: 0;
    width: 100%;
    height: 100svh;
    overflow: hidden;
    background: var(--blue);
}

.water-host {
    position: absolute;
    inset: 0;
    z-index: 0;
}

.water-host canvas {
    display: block;
    width: 100%;
    height: 100%;
}

/* Real, focusable mailto link that tracks the email text floating in the scene */
.water-link {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;
    visibility: hidden;
    color: transparent;
    text-decoration: none;
    border-radius: 6px;
    overflow: hidden;
    white-space: nowrap;
    will-change: transform, width, height;
}

.water-link:focus-visible {
    outline: 2px solid var(--cream);
    outline-offset: 2px;
}

/* "scroll to drift downstream" cue, fades out once you start moving */
.river-hint {
    position: absolute;
    left: 50%;
    bottom: 1.75rem;
    z-index: 2;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: -0.6rem;
    font: 500 0.9rem var(--font);
    letter-spacing: -0.01em;
    color: var(--cream);
    white-space: nowrap;
    pointer-events: none;
}

.river-hint::after {
    content: "";
    width: 1px;
    height: 30px;
    background: linear-gradient(currentColor, transparent);
    transform-origin: top;
    animation: river-drip 2.4s ease-in-out infinite;
}

@keyframes river-drip {
    0%   { transform: scaleY(0); opacity: 0; }
    40%  { transform: scaleY(1); opacity: 1; }
    100% { transform: scaleY(1) translateY(12px); opacity: 0; }
}

/* Progress along the river: a thin rail with a tick per stop */
.river-rail {
    position: absolute;
    right: var(--edge);
    top: 50%;
    z-index: 2;
    width: 1px;
    height: 34vh;
    transform: translateY(-50%);
    background: color-mix(in srgb, var(--cream) 16%, transparent);
    pointer-events: none;
}

.river-rail i {
    position: absolute;
    left: 50%;
    width: 7px;
    height: 1px;
    transform: translateX(-50%);
    background: color-mix(in srgb, var(--cream) 40%, transparent);
}

.river-rail span {
    position: absolute;
    left: 50%;
    top: 0;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    background: var(--cyan);
    box-shadow: 0 0 10px var(--cyan);
}

@media (max-width: 600px) {
    .contact.contact-water { --river-leg: 200svh; }
    .river-rail { right: 0.75rem; height: 26vh; }
}
`;

type Line = { text: string; font: string; px: number; color: string };
type Station = { group: THREE.Group; items: THREE.Mesh[]; ph: number };
type Fish = { g: THREE.Group; mat: THREE.ShaderMaterial; d: number; s: number; dir: number; speed: number; ph: number; yaw: number; swim: number; ad: number; as: number };

export default function Contact() {
  const articleRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const hoverEmail = useRef(false);
  const [fallback, setFallback] = useState(reduced);

  useEffect(() => {
    if (fallback) return;
    const host = hostRef.current!, article = articleRef.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: false }); } catch { setFallback(true); return; }
    const dpr = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(dpr);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(FOG, 22, 90);
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
    const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType });
    const disposables: { dispose(): void }[] = [rt];
    let W = 1, H = 1, alive = true, raf = 0;

    /* ---------- path lookup (arc-length table, so per-frame sampling is cheap) ---------- */
    const curve = new THREE.CatmullRomCurve3(RIVER_PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
    const LEN = curve.getLength(), LUT_N = 1500, lut = new Float32Array((LUT_N + 1) * 4);
    { const p = new THREE.Vector3(), tg = new THREE.Vector3();
      for (let i = 0; i <= LUT_N; i++) { curve.getPointAt(i / LUT_N, p); curve.getTangentAt(i / LUT_N, tg); lut.set([p.x, p.z, tg.x, tg.z], i * 4); } }
    const S = { x: 0, z: 0, tx: 0, tz: -1, sx: -1, sz: 0 };
    const sample = (d: number) => {
      const f = clamp(d / LEN, 0, 1) * LUT_N, i = Math.min(LUT_N - 1, Math.floor(f)), s = f - i, a = i * 4, b = a + 4;
      S.x = lerp(lut[a], lut[b], s); S.z = lerp(lut[a + 1], lut[b + 1], s);
      const tx = lerp(lut[a + 2], lut[b + 2], s), tz = lerp(lut[a + 3], lut[b + 3], s), l = Math.hypot(tx, tz) || 1;
      S.tx = tx / l; S.tz = tz / l; S.sx = S.tz; S.sz = -S.tx;
      return S;
    };

    /* ---------- sky ---------- */
    const skyGeo = new THREE.SphereGeometry(400, 48, 24);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(NIGHT) }, uHorizon: { value: new THREE.Color(FOG) }, uGlow: { value: new THREE.Color("#8fd0e4") },
        uMoon: { value: new THREE.Color(CREAM) }, uMoonDir: { value: MOON.clone() }, uTime: { value: 0 } },
    });
    const sky = new THREE.Mesh(skyGeo, skyMat); sky.renderOrder = -10; scene.add(sky); disposables.push(skyGeo, skyMat);

    /* ---------- water (a real planar mirror) ---------- */
    const waterGeo = new THREE.PlaneGeometry(700, 700); disposables.push(waterGeo);
    const water = new Reflector(waterGeo, { clipBias: 0.003, textureWidth: 512, textureHeight: 512, multisample: 0, shader: WaterShader });
    water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -100); water.renderOrder = 1;
    const waterMat = water.material as THREE.ShaderMaterial; waterMat.transparent = true;
    const wU = waterMat.uniforms;
    scene.add(water);

    /* ---------- riverbanks ---------- */
    {
      const prof: [number, number, string][] = [[-0.5, -0.15, "#0d4a6e"], [0.5, 0.16, "#093a5a"], [2.8, 0.5, "#062c47"], [24, 1.1, "#021a2e"]];
      const N = 280, P = prof.length, pos: number[] = [], col: number[] = [], idx: number[] = [], cc = new THREE.Color();
      for (const sgn of [1, -1]) {
        const base = pos.length / 3;
        for (let i = 0; i <= N; i++) {
          sample((i / N) * LEN);
          for (const [off, y, hex] of prof) { const o = (RIVER_HW + off) * sgn; pos.push(S.x + S.sx * o, y, S.z + S.sz * o); cc.set(hex); col.push(cc.r, cc.g, cc.b); }
        }
        for (let i = 0; i < N; i++) for (let j = 0; j < P - 1; j++) { const a = base + i * P + j, c = a + P; idx.push(a, c, a + 1, a + 1, c, c + 1); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
      scene.add(new THREE.Mesh(geo, mat)); disposables.push(geo, mat);
    }

    /* ---------- glyph textures (reeds and the current) ---------- */
    const texCache = new Map<string, THREE.CanvasTexture>();
    const glyphTex = (ch: string) => {
      let t = texCache.get(ch);
      if (!t) {
        const c = document.createElement("canvas"); c.width = c.height = 64;
        const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.font = `700 52px ${MONO}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, 32, 35);
        t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(ch, t); disposables.push(t);
      }
      return t;
    };
    const unit = new THREE.PlaneGeometry(1, 1); disposables.push(unit);
    const dummy = new THREE.Object3D();

    /* ---------- ASCII reeds along both banks, swaying ---------- */
    const reedTime = { value: 0 };
    {
      const reedGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); disposables.push(reedGeo);
      const chars = ["✿", "❀", "❁", "✾", "❃", "⚘"], tones = [MIST, "#2f7fa3", "#1f5f84", CYAN].map((h) => new THREE.Color(h));
      const buckets = chars.map(() => [] as { x: number; y: number; z: number; yaw: number; h: number; c: THREE.Color }[]);
      for (let n = 0; n < 520; n++) {
        const d = Math.random() * LEN, sgn = Math.random() < 0.5 ? 1 : -1, off = 0.15 + Math.pow(Math.random(), 2) * 5;
        sample(d); const o = (RIVER_HW + off) * sgn;
        buckets[Math.floor(Math.random() * chars.length)].push({
          x: S.x + S.sx * o, z: S.z + S.sz * o, y: 0.12 + Math.min(off, 2.8) * 0.12, yaw: Math.atan2(-S.tx, -S.tz) + (Math.random() - 0.5) * 0.7,
          h: 0.5 + Math.random() * 1.2 * (1 - off / 7), c: tones[Math.floor(Math.random() * tones.length)],
        });
      }
      buckets.forEach((list, ci) => {
        const mat = new THREE.MeshBasicMaterial({ map: glyphTex(chars[ci]), alphaTest: 0.35, side: THREE.DoubleSide });
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uTime = reedTime;
          sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>",
            "#include <begin_vertex>\ntransformed.x += sin(uTime * 1.3 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5) * position.y * 0.16;");
        };
        const im = new THREE.InstancedMesh(reedGeo, mat, list.length);
        list.forEach((r, i) => { dummy.position.set(r.x, r.y, r.z); dummy.rotation.set(0, r.yaw, 0); dummy.scale.set(r.h * 0.7, r.h, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, r.c); });
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.frustumCulled = false; scene.add(im); disposables.push(mat);
      });
    }

    /* ---------- the current: little ~ wavelets drifting downstream ---------- */
    const flow = ["~", "≈"].map((ch, k) => {
      const n = 90, mat = new THREE.MeshBasicMaterial({ map: glyphTex(ch), color: k ? CREAM : CYAN, transparent: true, opacity: k ? 0.22 : 0.35, depthWrite: false });
      const im = new THREE.InstancedMesh(unit, mat, n); disposables.push(mat);
      im.renderOrder = 2; im.frustumCulled = false; scene.add(im);
      return { im, n, d: Float32Array.from({ length: n }, () => Math.random() * LEN), s: Float32Array.from({ length: n }, () => (Math.random() * 2 - 1) * (RIVER_HW - 0.6)),
        sp: Float32Array.from({ length: n }, () => 0.7 + Math.random() * 0.8), sz: Float32Array.from({ length: n }, () => 0.35 + Math.random() * 0.45), j: Float32Array.from({ length: n }, () => (Math.random() - 0.5) * 0.5) };
    });

    /* ---------- fireflies (they reflect too) ---------- */
    const glowC = document.createElement("canvas"); glowC.width = glowC.height = 64;
    { const g = glowC.getContext("2d")!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    const glowTex = new THREE.CanvasTexture(glowC); disposables.push(glowTex);
    const FF = 170, ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FF * 3), 3));
    const ffMat = new THREE.PointsMaterial({ map: glowTex, color: CYAN, size: 0.22, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    const fireflies = new THREE.Points(ffGeo, ffMat); fireflies.renderOrder = 3; fireflies.frustumCulled = false; scene.add(fireflies); disposables.push(ffGeo, ffMat);
    const ff = { d: Float32Array.from({ length: FF }, () => 8 + Math.random() * (LEN - 16)), s: Float32Array.from({ length: FF }, () => (Math.random() * 2 - 1) * (RIVER_HW + 2)),
      y: Float32Array.from({ length: FF }, () => 0.4 + Math.random() * 2.6), ph: Float32Array.from({ length: FF }, () => Math.random() * 6.28) };

    /* ---------- koi from koi.txt, swimming just under the surface ---------- */
    const koiGroup = new THREE.Group(); scene.add(koiGroup);
    const fish: Fish[] = [];
    const kc = koiCanvas(KOI_SRC);
    const LIM = RIVER_HW - 1.4;
    if (kc) {
      const tex = new THREE.CanvasTexture(kc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; disposables.push(tex);
      const aspect = kc.width / kc.height;
      const tints = [CREAM, "#ffffff", CYAN, CREAM, "#d9f1f4", CYAN];
      tints.forEach((tint, i) => {
        const len = 3.0 + Math.random() * 1.4;
        const geo = new THREE.PlaneGeometry(len * aspect, len, 1, 28); disposables.push(geo);
        const mat = new THREE.ShaderMaterial({
          vertexShader: KOI_VERT, fragmentShader: KOI_FRAG, transparent: true, depthWrite: false,
          uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uPh: { value: i * 1.9 }, uAmp: { value: 0.14 * len },
            uTint: { value: new THREE.Color(tint) }, uDeep: { value: new THREE.Color("#00304f") }, uFog: { value: new THREE.Color(FOG) },
            uOpacity: { value: 0.95 }, uFogNear: { value: 12 }, uFogFar: { value: 32 } },
        });
        disposables.push(mat);
        const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -Math.PI / 2;   // head (top of the drawing) points along -z
        const g = new THREE.Group(); g.add(mesh); g.renderOrder = 1.5; mesh.renderOrder = 1.5; koiGroup.add(g);
        fish.push({ g, mat, d: 0, s: 0, dir: i % 2 ? 1 : -1, speed: 0.55 + Math.random() * 0.45, ph: Math.random() * 6.28, yaw: 0, swim: Math.random() * 10, ad: 0, as: 0 });
      });
    }
    const spawn = (f: Fish, near: number, spread = 13) => {
      f.d = near + 3 + Math.random() * spread; f.s = (Math.random() * 2 - 1) * LIM; f.dir = Math.random() < 0.5 ? 1 : -1; f.ad = 0; f.as = 0;
      sample(f.d); f.yaw = Math.atan2(-S.tx * f.dir, -S.tz * f.dir);
    };
    fish.forEach((f) => spawn(f, camDist(0)));
    // The koi are under the water: keep them out of the mirror's reflection pass.
    const reflectorBefore = water.onBeforeRender.bind(water);
    water.onBeforeRender = (...args) => { koiGroup.visible = false; reflectorBefore(...args); koiGroup.visible = true; };

    /* ---------- text standing on the water ---------- */
    const PPU = 110, R = 2;
    const mctx = document.createElement("canvas").getContext("2d")!;
    const measure = (font: string, text: string) => { mctx.font = font; return mctx.measureText(text).width; };
    const wrap = (font: string, text: string, maxW: number) => {
      const lines: string[] = []; let line = "";
      text.split(" ").forEach((word) => { const test = line ? `${line} ${word}` : word; if (measure(font, test) > maxW && line) { lines.push(line); line = word; } else line = test; });
      if (line) lines.push(line); return lines;
    };
    const makeLabel = (lines: Line[], gap = 1.3) => {
      const pad = 30, w = Math.ceil(Math.max(...lines.map((l) => measure(l.font, l.text))) + pad * 2);
      const h = Math.ceil(lines.reduce((s, l) => s + l.px * gap, 0) + pad * 2);
      const c = document.createElement("canvas"); c.width = w * R; c.height = h * R;
      const g = c.getContext("2d")!; g.scale(R, R); g.textAlign = "center";
      let y = pad;
      lines.forEach((l) => {
        g.font = l.font; g.fillStyle = l.color; g.shadowColor = "rgba(181,230,237,0.5)"; g.shadowBlur = Math.max(6, l.px * 0.22);
        g.fillText(l.text, w / 2, y + l.px * (gap - 1) * 0.5 + l.px * 0.86); y += l.px * gap;
      });
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w / PPU, h / PPU).translate(0, h / PPU / 2, 0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      mesh.renderOrder = 2; mesh.userData = { w: w / PPU, h: h / PPU, pad: pad / PPU };
      return mesh;
    };
    const stations: Station[] = [];
    let emailMesh: THREE.Mesh | null = null, textScale = 1;
    const clearStations = () => {
      stations.forEach((st) => { st.items.forEach((m) => { const mt = m.material as THREE.MeshBasicMaterial; mt.map?.dispose(); mt.dispose(); m.geometry.dispose(); }); scene.remove(st.group); });
      stations.length = 0; emailMesh = null;
    };
    const addStation = (i: number, labels: THREE.Mesh[]) => {
      const group = new THREE.Group();
      sample(STATIONS[i]); group.position.set(S.x, 0, S.z);
      sample(STATIONS[i] - VIEW); group.lookAt(S.x, 0, S.z);
      let y = -0.22;
      labels.slice().reverse().forEach((m) => { m.userData.y0 = y; m.position.y = y; group.add(m); y += m.userData.h - m.userData.pad * 1.5; });
      group.scale.setScalar(textScale); scene.add(group);
      stations.push({ group, items: labels, ph: i * 1.7 });
    };
    const buildText = () => {
      clearStations();
      addStation(0, [makeLabel([{ text: "CONTACT", font: TF(230), px: 230, color: CREAM }], 1.1), makeLabel([{ text: "let's connect!", font: TF(44), px: 44, color: CYAN }])]);
      emailMesh = makeLabel([{ text: EMAIL, font: TF(118), px: 118, color: CREAM }], 1.2);
      addStation(1, [emailMesh]);
      const para = wrap(TF(44), "I'd love to collaborate on a project, discuss an opportunity, or just chat about all things cats, design, and technology!", 760);
      addStation(2, [makeLabel(para.map((text) => ({ text, font: TF(44), px: 44, color: CREAM })), 1.5), makeLabel([{ text: "scroll up to swim back upstream", font: TF(30), px: 30, color: CYAN }], 1.6)]);
    };
    buildText();
    document.fonts.ready.then(() => { if (alive) buildText(); });

    /* ---------- post pass ---------- */
    const postU = { tDiffuse: { value: rt.texture }, uTime: { value: 0 }, uAb: { value: 1 }, uSpeed: { value: 0 } };
    const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const postGeo = new THREE.PlaneGeometry(2, 2);
    const postMat = new THREE.ShaderMaterial({ vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: POST_FRAG, uniforms: postU });
    postScene.add(new THREE.Mesh(postGeo, postMat)); disposables.push(postGeo, postMat);

    /* ---------- sizing ---------- */
    const resize = () => {
      W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
      renderer.setSize(W, H); rt.setSize(Math.floor(W * dpr), Math.floor(H * dpr));
      water.getRenderTarget().setSize(Math.floor(W * dpr * 0.6), Math.floor(H * dpr * 0.6));
      cam.aspect = W / H; cam.fov = W / H < 0.8 ? 62 : 50; cam.updateProjectionMatrix();
      textScale = clamp(W / H / 1.45, 0.42, 1);
      stations.forEach((st) => st.group.scale.setScalar(textScale));
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(host);

    /* ---------- pointer ---------- */
    const ptrN = new THREE.Vector2(), ptrS = new THREE.Vector2(), ZERO2 = new THREE.Vector2(); let ptrOn = false;
    const ray = new THREE.Raycaster(), surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
    const onMove = (e: PointerEvent) => { const r = host.getBoundingClientRect(); ptrN.set(((e.clientX - r.left) / W) * 2 - 1, -((e.clientY - r.top) / H) * 2 + 1); ptrOn = true; };
    const onOut = (e: MouseEvent) => { if (!e.relatedTarget) ptrOn = false; };
    window.addEventListener("pointermove", onMove); document.addEventListener("mouseout", onOut);

    /* ---------- loop ---------- */
    const look = new THREE.Vector3(), v = new THREE.Vector3();
    const t0 = performance.now(); let last = t0, sp = 0, vel = 0, ab = 1, rippleOn = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;

      // scroll -> position downstream (frame-rate independent glide)
      const ar = article.getBoundingClientRect(), p = clamp(-ar.top / Math.max(1, ar.height - innerHeight), 0, 1);
      const prev = sp; sp += (p - sp) * (1 - Math.exp(-dt * 2.4));
      if (Math.abs(p - sp) < 1e-4) sp = p;
      const camD = camDist(sp), camPrev = camDist(prev);
      vel += (Math.min(1, (Math.abs(camD - camPrev) / Math.max(dt, 1e-3)) * 0.08) - vel) * (1 - Math.exp(-dt * 5));

      ptrS.lerp(ptrOn ? ptrN : ZERO2, 0.05);
      sample(camD); cam.position.set(S.x, CAM_Y + Math.sin(t * 0.6) * 0.04, S.z);
      sample(camD + VIEW); look.set(S.x - S.sx * ptrS.x * 0.9, 1.35 + ptrS.y * 0.3, S.z - S.sz * ptrS.x * 0.9);
      cam.lookAt(look); cam.rotateZ(Math.sin(t * 0.5) * 0.006);
      sky.position.copy(cam.position);

      // pointer ripple on the water
      let onWater = false;
      if (ptrOn) { ray.setFromCamera(ptrN, cam); if (ray.ray.intersectPlane(surface, hit) && hit.distanceTo(cam.position) < 60) onWater = true; }
      rippleOn += ((onWater ? 1 : 0) - rippleOn) * 0.06;
      if (onWater) wU.uPtr.value.set(hit.x, hit.z);

      // koi: wander up and down the river, keep off the banks, dart away from the cursor
      fish.forEach((f) => {
        if (f.d < camD + 0.5 || f.d > camD + 22) spawn(f, camD);
        const wob = Math.sin(t * 0.35 * f.speed + f.ph) * 0.55 + Math.sin(t * 0.9 + f.ph * 2) * 0.15;
        let vd = f.dir * f.speed * Math.cos(wob), vs = f.speed * Math.sin(wob);
        if (Math.abs(f.s) > LIM) vs -= Math.sign(f.s) * (Math.abs(f.s) - LIM) * 2;
        sample(f.d);
        const x = S.x + S.sx * f.s, z = S.z + S.sz * f.s;
        // the cursor nudges a koi away; the push eases in and out instead of snapping
        let tad = 0, tas = 0;
        if (rippleOn > 0.05) {
          const dx = x - hit.x, dz = z - hit.z, dist = Math.hypot(dx, dz);
          if (dist < 3 && dist > 1e-3) {
            const k = Math.pow((3 - dist) / 3, 2) * 1.6 * rippleOn, ux = dx / dist, uz = dz / dist;
            tad = (ux * S.tx + uz * S.tz) * k; tas = (ux * S.sx + uz * S.sz) * k;
          }
        }
        const ease = 1 - Math.exp(-dt * 2.2);
        f.ad += (tad - f.ad) * ease; f.as += (tas - f.as) * ease;
        vd += f.ad; vs += f.as;
        const wx = S.tx * vd + S.sx * vs, wz = S.tz * vd + S.sz * vs;
        if (Math.hypot(wx, wz) > 0.05) {                       // turn smoothly, at a capped rate
          let dy = Math.atan2(-wx, -wz) - f.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          f.yaw += clamp(dy * Math.min(1, dt * 2), -1.6 * dt, 1.6 * dt);
        }
        f.d += vd * dt; f.s += vs * dt;
        f.g.position.set(x, 0.012, z); f.g.rotation.y = f.yaw;
        f.swim += dt * (0.8 + Math.min(1.5, Math.hypot(vd, vs)) * 0.5);   // tail beats a little faster when fleeing
        f.mat.uniforms.uTime.value = f.swim;
      });

      // floating text bobs on the swell
      stations.forEach((st) => st.items.forEach((m, i) => {
        m.position.y = (m.userData.y0 as number) + Math.sin(t * 0.8 + st.ph + i * 0.6) * 0.05;
        m.rotation.z = Math.sin(t * 0.55 + st.ph + i) * 0.012;
        const lift = m === emailMesh && hoverEmail.current ? 1 : 0;
        m.scale.setScalar(lerp(m.scale.x, 1 + lift * 0.04, 0.12));
      }));

      // the current
      flow.forEach((f) => {
        for (let i = 0; i < f.n; i++) {
          f.d[i] += f.sp[i] * dt; if (f.d[i] > LEN - 4) f.d[i] = 4;
          sample(f.d[i]);
          dummy.position.set(S.x + S.sx * f.s[i], 0.03, S.z + S.sz * f.s[i]);
          dummy.rotation.order = "YXZ"; dummy.rotation.set(-Math.PI / 2, Math.atan2(S.tx, S.tz) + f.j[i], 0);
          const breathe = f.sz[i] * (0.85 + 0.15 * Math.sin(t * 1.5 + i)); dummy.scale.set(breathe * 1.6, breathe, 1);
          dummy.updateMatrix(); f.im.setMatrixAt(i, dummy.matrix);
        }
        f.im.instanceMatrix.needsUpdate = true;
      });
      dummy.rotation.order = "XYZ";

      // fireflies
      const fp = ffGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < FF; i++) {
        sample(ff.d[i] + Math.sin(t * 0.13 + ff.ph[i]) * 1.5);
        const s = ff.s[i] + Math.sin(t * 0.21 + ff.ph[i] * 2) * 0.8;
        fp.setXYZ(i, S.x + S.sx * s, ff.y[i] + Math.sin(t * 0.7 + ff.ph[i]) * 0.25, S.z + S.sz * s);
      }
      fp.needsUpdate = true;
      ffMat.opacity = 0.55 + 0.3 * Math.sin(t * 1.3);

      // uniforms
      skyMat.uniforms.uTime.value = t; reedTime.value = t;
      wU.uTime.value = t; wU.uSpeed.value = vel; wU.uPtrOn.value = rippleOn; (wU.uCam.value as THREE.Vector3).copy(cam.position);
      ab += ((hoverEmail.current ? 3 : 1) - ab) * 0.08;
      postU.uTime.value = t; postU.uAb.value = ab; postU.uSpeed.value = vel;

      renderer.setRenderTarget(rt); renderer.render(scene, cam);
      renderer.setRenderTarget(null); renderer.render(postScene, postCam);

      // the real mailto link tracks the email text on screen
      const link = linkRef.current;
      if (link && emailMesh) {
        const { w, h, pad } = emailMesh.userData as { w: number; h: number; pad: number };
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, ok = Math.abs(camD - (STATIONS[1] - VIEW)) < 9;
        for (const [cx, cy] of [[-w / 2 + pad, pad], [w / 2 - pad, pad], [-w / 2 + pad, h - pad], [w / 2 - pad, h - pad]]) {
          v.set(cx, cy, 0).applyMatrix4(emailMesh.matrixWorld).project(cam);
          if (v.z > 1 || v.z < -1) ok = false;
          x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
        }
        link.style.visibility = ok ? "visible" : "hidden";
        if (ok) {
          const L = ((x0 + 1) / 2) * W, T = ((1 - y1) / 2) * H;
          link.style.transform = `translate(${L - 6}px, ${T - 4}px)`;
          link.style.width = `${((x1 - x0) / 2) * W + 12}px`; link.style.height = `${((y1 - y0) / 2) * H + 8}px`;
        }
      }
      if (hintRef.current) hintRef.current.style.opacity = String(clamp(1 - sp * 7, 0, 1));
      if (dotRef.current) dotRef.current.style.top = `${sp * 100}%`;
    };
    raf = requestAnimationFrame(tick);

    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener("pointermove", onMove); document.removeEventListener("mouseout", onOut);
      clearStations(); flow.forEach((f) => f.im.dispose()); water.dispose(); disposables.forEach((d) => d.dispose());
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [fallback]);

  // Keyboard users: focusing the link carries you downstream to it.
  const goToEmail = () => {
    hoverEmail.current = true;
    const el = articleRef.current; if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    window.scrollTo({ top: top + (el.offsetHeight - innerHeight) / (STATIONS.length - 1), behavior: "smooth" });
  };

  if (fallback) {
    return (
      <article className="contact">
        <h1 className="page-title">Contact</h1>
        <p>say hello here! <a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
        <p>I'd love to collaborate on a project, discuss an opportunity, or just chat about all things cats, design, and technology!</p>
      </article>
    );
  }

  return (
    <article
      className="contact contact-water" ref={articleRef}
      // Inline so the scroll length can't be overridden by the shared .contact padding/min-height rules.
      style={{ height: `calc(100svh + ${STATIONS.length - 1} * var(--river-leg, ${LEG}))`, padding: 0, minHeight: 0 }}
    >
      <style>{RIVER_CSS}</style>
      <div className="river-sticky">
        <div className="water-host" ref={hostRef} aria-hidden="true" />
        <a
          ref={linkRef} className="water-link" href={`mailto:${EMAIL}`}
          onMouseEnter={() => { hoverEmail.current = true; }} onMouseLeave={() => { hoverEmail.current = false; }}
          onFocus={goToEmail} onBlur={() => { hoverEmail.current = false; }}
        >
          {EMAIL}
        </a>
        <div className="river-hint" ref={hintRef} aria-hidden="true">scroll to drift downstream</div>
        <div className="river-rail" aria-hidden="true">
          {STATIONS.map((_, i) => <i key={i} style={{ top: `${(i / (STATIONS.length - 1)) * 100}%` }} />)}
          <span ref={dotRef} />
        </div>
      </div>
      <h1 className="sr-only">Contact</h1>
      <p className="sr-only">let's connect!</p>
      <p className="sr-only">I'd love to collaborate on a project, discuss an opportunity, or just chat about all things cats, design, and technology!</p>
    </article>
  );
}