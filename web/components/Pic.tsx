"use client";
import { useEffect, useRef, useState } from "react";

export type PicData = { key: string; brand: string | null; name: string; image: string | null; size?: string | null };

/** The shop's own photo, or the prototype's ink-wash stand-in with the brand name when there is none (or it fails to load). */
export default function Pic({ p, className = "", alt = "", eager = false }: { p: PicData; className?: string; alt?: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // a photo that failed before the page became interactive never fires onError; catch it here
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  const b = (p.brand || p.name.split(" ")[0] || "").replace(/^The /, "");
  const seed = [...p.key].reduce((a, c) => a + c.charCodeAt(0), 0) % 7;
  const img = p.image && !failed;
  return (
    <span
      className={`pic${img ? " has-img" : ""} ${className}`}
      style={{ ["--fit" as string]: Math.min(1, 7 / Math.max(b.length, 1)).toFixed(2), ["--seed" as string]: seed }}
    >
      <span className="ink" aria-hidden="true"></span>
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={ref} src={p.image!} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <span className="bn" aria-hidden="true">{b}</span>
      )}
      {p.size && <span className="sz">{p.size}</span>}
    </span>
  );
}
