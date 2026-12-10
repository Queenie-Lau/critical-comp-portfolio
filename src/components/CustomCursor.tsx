import { useEffect, useRef } from "react";
import cursorImg from "../assets/cursor-flower.png";

export default function CustomCursor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Disable custom cursor on touch/coarse pointers or reduced motion
    if (
      window.matchMedia("(pointer: coarse)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      el.style.display = "none";
      return;
    }

    let x = -100, y = -100, curX = -100, curY = -100, raf = 0;

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
    };

    const onDown = () => el.classList.add("is-down");
    const onUp = () => el.classList.remove("is-down");

    const tick = () => {
      raf = requestAnimationFrame(tick);
      curX += (x - curX) * 0.25;
      curY += (y - curY) * 0.25;
      el.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <div ref={ref} className="custom-cursor" aria-hidden="true">
      <img src={cursorImg} alt="" />
    </div>
  );
}