import { useEffect, useRef } from "react";
import { NAME } from "../content";

export default function BigName() {
  const heading = useRef<HTMLHeadingElement>(null);
  let order = 0;

  useEffect(() => {
    const el = heading.current!;
    const fit = () => {
      const size = parseFloat(getComputedStyle(el).fontSize);
      const widths = Array.from(el.children, (word) => (word as HTMLElement).offsetWidth);
      const stacked = getComputedStyle(el).flexDirection === "column";
      const needed = stacked
        ? Math.max(...widths)
        : widths.reduce((total, width) => total + width, size * 0.3);
      el.style.fontSize = `${(size * el.clientWidth * 0.97) / needed}px`;
    };
    const refit = () => {
      el.style.fontSize = "";
      fit();
    };
    refit();
    document.fonts.ready.then(refit);
    document.fonts.addEventListener("loadingdone", refit);
    window.addEventListener("resize", refit);
    return () => {
      document.fonts.removeEventListener("loadingdone", refit);
      window.removeEventListener("resize", refit);
    };
  }, []);

  return (
    <h1 ref={heading} className="big-name" aria-label={`${NAME.first} ${NAME.last}`}>
      {[NAME.first, NAME.last].map((word) => (
        <span className="word" key={word} aria-hidden="true">
          {word.split("").map((letter, i) => (
            <span className="letter-wrap" key={i}>
              <span className="letter" style={{ animationDelay: `${order++ * 60}ms` }}>
                {letter}
              </span>
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}
