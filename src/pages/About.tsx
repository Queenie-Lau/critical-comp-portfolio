import { useEffect, useRef, type CSSProperties } from "react";
import { ABOUT, EMAIL } from "../content";

/* Each line is a "print" you can pick up and move. A single rAF loop eases them around,
   throws them with a little inertia, and lights the ones near your cursor like a UV lamp. */

type Item = {
  el: HTMLElement; x: number; y: number; tx: number; ty: number; vx: number; vy: number;
  lift: number; tilt: number; drag: boolean; home: { x: number; y: number } | null;
};
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const pad = (n: number) => String(n).padStart(2, "0");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Words rise and sharpen one after another, like a print developing. */
function Words({ text, base }: { text: string; base: number }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i}><span className="w" style={{ animationDelay: `${base + i * 28}ms` }}>{w}</span>{" "}</span>
      ))}
    </>
  );
}

export default function About() {
  const stageRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  const api = useRef({ scatter: () => {}, tidy: () => {} });

  useEffect(() => {
    const stage = stageRef.current!, light = lightRef.current!;
    const noMotion = reduced();
    const items: Item[] = Array.from(stage.querySelectorAll<HTMLElement>(".slip")).map((el, i) => ({
      el, x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, lift: 0, tilt: ((i * 37) % 7 - 3) * 0.45, drag: false, home: null,
    }));

    let z = 10, raf = 0, moved = 0, active: { it: Item; px: number; py: number } | null = null, justDragged = false;
    const ptr = { x: -9999, y: -9999 }, lamp = { x: -9999, y: -9999 };

    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      const el = t.closest<HTMLElement>(".slip");
      if (!el || (e.pointerType === "touch" && !t.closest(".slip-grip"))) return;   // touch drags only from the grip, so scrolling stays easy
      const it = items.find((i) => i.el === el)!;
      it.drag = true; it.home = null; it.vx = it.vy = 0; it.tx = it.x; it.ty = it.y;
      active = { it, px: e.clientX, py: e.clientY }; moved = 0;
      el.setPointerCapture(e.pointerId); el.style.zIndex = String(++z); el.classList.add("is-dragging");
    };
    const onMove = (e: PointerEvent) => {
      if (!active) return;
      const dx = e.clientX - active.px, dy = e.clientY - active.py;
      active.px = e.clientX; active.py = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      active.it.tx = clamp(active.it.tx + dx, -innerWidth * 0.7, innerWidth * 0.7);
      active.it.ty = clamp(active.it.ty + dy, -700, 700);
    };
    const onUp = () => {
      if (!active) return;
      active.it.drag = false; active.it.el.classList.remove("is-dragging");
      justDragged = moved > 5; active = null;
    };
    const onClickCapture = (e: MouseEvent) => { if (justDragged) { e.preventDefault(); e.stopPropagation(); justDragged = false; } };
    const onWinMove = (e: PointerEvent) => { ptr.x = e.clientX; ptr.y = e.clientY; light.classList.add("on"); };

    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("click", onClickCapture, true);
    window.addEventListener("pointermove", onWinMove);

    const tick = () => {
      raf = requestAnimationFrame(tick);
      lamp.x += (ptr.x - lamp.x) * (noMotion ? 1 : 0.08); lamp.y += (ptr.y - lamp.y) * (noMotion ? 1 : 0.08);
      light.style.transform = `translate3d(${lamp.x}px, ${lamp.y}px, 0)`;

      items.forEach((it) => {
        if (it.drag) {                                                   // glide after the cursor
          const px = it.x, py = it.y;
          it.x += (it.tx - it.x) * 0.28; it.y += (it.ty - it.y) * 0.28;
          it.vx = it.x - px; it.vy = it.y - py;
        } else if (it.home) {                                            // spring to a target (tidy / scatter)
          it.vx += (it.home.x - it.x) * 0.06; it.vy += (it.home.y - it.y) * 0.06;
          it.vx *= 0.78; it.vy *= 0.78; it.x += it.vx; it.y += it.vy; it.tx = it.x; it.ty = it.y;
        } else {                                                         // let go: soft toss that settles
          it.x += it.vx; it.y += it.vy; it.vx *= 0.92; it.vy *= 0.92; it.tx = it.x; it.ty = it.y;
        }
        it.lift += ((it.drag ? 1 : 0) - it.lift) * 0.15;
        const lean = clamp(it.vx * 0.35, -8, 8);
        it.el.style.transform = `translate3d(${it.x.toFixed(2)}px, ${it.y.toFixed(2)}px, 0) rotate(${(it.tilt + lean).toFixed(2)}deg) scale(${(1 + it.lift * 0.035).toFixed(4)})`;

        // lamp light: text near the cursor "exposes" brighter
        const r = it.el.getBoundingClientRect();
        const d = Math.hypot(r.left + r.width / 2 - lamp.x, r.top + r.height / 2 - lamp.y);
        it.el.style.setProperty("--lit", clamp(1 - d / 520, 0, 1).toFixed(3));
      });
    };
    raf = requestAnimationFrame(tick);

    api.current = {
      scatter: () => items.forEach((it) => { it.home = { x: (Math.random() - 0.5) * innerWidth * 0.45, y: (Math.random() - 0.5) * 360 }; }),
      tidy: () => items.forEach((it) => { it.home = { x: 0, y: 0 }; }),
    };

    return () => {
      cancelAnimationFrame(raf);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("click", onClickCapture, true);
      window.removeEventListener("pointermove", onWinMove);
    };
  }, []);

  const lines = [...ABOUT, null];                                          // last slip holds the email

  return (
    <article className="about">
      <div className="about-light" ref={lightRef} aria-hidden="true" />

      <header className="about-head">
        <h1 className="page-title" aria-label="About">
          {"About".split("").map((c, i) => (
            <span key={i} className="dev" aria-hidden="true" style={{ animationDelay: `${i * 90}ms` }}>{c}</span>
          ))}
        </h1>
        <div className="wedge" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ background: `color-mix(in srgb, var(--cream) ${i * 12.5}%, var(--blue))`, animationDelay: `${400 + i * 60}ms` }} />
          ))}
        </div>
      </header>

      <div className="about-tools">
        <button className="pill" onClick={() => api.current.scatter()}>Scatter</button>
        <button className="pill" onClick={() => api.current.tidy()}>Tidy up</button>
        <span className="about-hint">drag any line</span>
      </div>

      <div className="about-stage" ref={stageRef}>
        {lines.map((text, i) => (
          <div className={`slip-wrap s${i + 1}${i === 0 ? " lead" : ""}`} key={text ?? "email"} style={{ "--i": i } as CSSProperties}>
            <div className="slip">
              <span className="slip-no">{pad(i + 1)}</span>
              <span className="slip-grip" aria-hidden="true" />
              <p>
                {text ? (
                  <Words text={text} base={500 + i * 170} />
                ) : (
                  <>
                    <Words text="say hello here!" base={500 + i * 170} />{" "}
                    <a className="w" style={{ animationDelay: `${500 + i * 170 + 3 * 28}ms` }} href={`mailto:${EMAIL}`}>{EMAIL}</a>
                  </>
                )}
              </p>
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}