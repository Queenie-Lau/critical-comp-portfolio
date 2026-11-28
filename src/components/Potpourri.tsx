import { useRef, useState, type PointerEvent } from "react";

const PIECES = [
  { shape: "flower", x: 8, y: 20, size: 90 },
  { shape: "circle", x: 78, y: 12, size: 64 },
  { shape: "star", x: 76, y: 48, size: 110 },
  { shape: "petal", x: 16, y: 70, size: 80 },
  { shape: "flower", x: 90, y: 78, size: 60 },
  { shape: "petal", x: 46, y: 0, size: 54 },
];

function Piece({ shape, x, y, size, index }: (typeof PIECES)[number] & { index: number }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const start = useRef<{ x: number; y: number } | null>(null);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (start.current) {
      setOffset({ x: e.clientX - start.current.x, y: e.clientY - start.current.y });
    }
  };
  const up = () => (start.current = null);

  return (
    <div
      className="piece"
      style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, translate: `${offset.x}px ${offset.y}px` }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div className={`shape ${shape}`} style={{ animationDelay: `${index * -1.3}s` }} />
    </div>
  );
}

export default function Potpourri() {
  return (
    <div className="potpourri" aria-hidden="true">
      {PIECES.map((piece, i) => (
        <Piece key={i} index={i} {...piece} />
      ))}
    </div>
  );
}
