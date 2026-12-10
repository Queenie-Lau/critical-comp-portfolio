import { useEffect, useState } from "react";
import { NAME } from "../content";

export const LOADER_SEEN = "ql-loaded";

/** Full-screen intro: the name rises from below, holds, rises out, then the curtain lifts. */
export default function Loader({ onExit, onDone }: { onExit: () => void; onDone: () => void }) {
  const [pct, setPct] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });

    const t0 = performance.now(), MIN = 2200;
    let raf = 0, fontsReady = false, finished = false;
    document.fonts.ready.then(() => { fontsReady = true; });

    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / MIN);
      setPct(Math.round((1 - Math.pow(1 - k, 3)) * 100));
      if (k >= 1 && fontsReady && !finished) {
        finished = true;
        setLeaving(true);
        onExit();
        window.setTimeout(() => {
          document.body.style.overflow = prev;
          try { sessionStorage.setItem(LOADER_SEEN, "1"); } catch { /* ignore */ }
          onDone();
        }, 1500);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); document.body.style.overflow = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`loader${leaving ? " is-leaving" : ""}`} role="status" aria-label="Loading">
      <h2 className="loader-name" aria-label={`${NAME.first} ${NAME.last}`}>
        {[NAME.first, NAME.last].map((word, w) => (
          <span className="loader-word" key={word} aria-hidden="true">
            {word.toUpperCase().split("").map((ch, i) => (
              <span className="loader-mask" key={i}>
                <span className="loader-char" style={{ "--d": `${(w * 7 + i) * 45}ms` } as React.CSSProperties}>{ch}</span>
              </span>
            ))}
          </span>
        ))}
      </h2>
      <span className="loader-count" aria-hidden="true">{String(pct).padStart(3, "0")}</span>
    </div>
  );
}