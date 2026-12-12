"use client";
import { useEffect, useState } from "react";

/** The page background. Visitors pick one in the menu; taka coins is the default.
 *  Every option is drawn from the subject: money, receipts, price tags. */
export const BACKGROUNDS = [
  { id: "guilloche", en: "Banknote lines", bn: "নোটের নকশা" },
  { id: "drift", en: "Colour drift", bn: "রঙের ঢেউ" },
  { id: "paper", en: "Receipt paper", bn: "রসিদের কাগজ" },
  { id: "silk", en: "Gold silk", bn: "সোনালি সিল্ক" },
  { id: "tags", en: "Price tags", bn: "দামের ট্যাগ" },
  { id: "coins", en: "Taka coins", bn: "টাকার কয়েন" },
  { id: "barcode", en: "Barcodes", bn: "বারকোড" },
  { id: "roll", en: "Receipt roll", bn: "রসিদের রোল" },
] as const;
export type BgId = (typeof BACKGROUNDS)[number]["id"];
export const BG_KEY = "dk-bg";
export const DEFAULT_BG: BgId = "coins";

function rng(seed: string) {
  let x = 0;
  for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function rosette(R0: number, rings: number, n: number, amp: number) {
  const out: string[] = [];
  for (let j = 0; j < rings; j++) {
    let d = "";
    for (let i = 0; i <= 360; i += 2) {
      const a = (i / 180) * Math.PI;
      const r = R0 + j * 7 + amp * Math.sin(n * a + j * 0.22) + amp * 0.4 * Math.sin(n * 3 * a - j * 0.1);
      d += (i ? "L" : "M") + (r * Math.cos(a)).toFixed(1) + "," + (r * Math.sin(a)).toFixed(1);
    }
    out.push(d + "Z");
  }
  return out;
}
function band(y: number, k: number) {
  const out: string[] = [];
  for (let j = 0; j < k; j++) {
    let d = "";
    for (let x = 0; x <= 1000; x += 8) d += (x ? "L" : "M") + x + "," + (y + j * 5 + 14 * Math.sin(x / 38 + j * 0.5) * Math.sin(x / 160)).toFixed(1);
    out.push(d);
  }
  return out;
}

function Guilloche() {
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
      <g transform="translate(860 170)"><g className="ros">{rosette(120, 22, 12, 26).map((d, i) => <path key={i} d={d} />)}</g></g>
      <g transform="translate(120 860)"><g className="ros r2">{rosette(90, 18, 9, 22).map((d, i) => <path key={i} d={d} />)}</g></g>
      <g className="band">{band(470, 8).map((d, i) => <path key={i} d={d} />)}</g>
    </svg>
  );
}
function Silk() {
  const C = ["var(--goldhi)", "var(--b2)", "var(--b1)", "var(--goldhi)", "var(--b4)"];
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
      <defs>
        {C.map((c, i) => (
          <linearGradient key={i} id={`sk${i}`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor={c} stopOpacity="0" /><stop offset=".45" stopColor={c} stopOpacity=".85" />
            <stop offset=".55" stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopColor={c} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {C.map((_, i) => {
        const y = 120 + i * 190, h = 90 + i * 14;
        return <path key={i} className="rib" fill={`url(#sk${i})`} d={`M-100 ${y}C250 ${y - 160} 600 ${y + 200} 1100 ${y - 40}L1100 ${y - 40 + h}C620 ${y + 200 + h} 260 ${y - 140 + h} -100 ${y + h}Z`} />;
      })}
    </svg>
  );
}
function Tags() {
  const r = rng("tags");
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 16 }, (_, i) => {
        const x = (i % 4) * 260 + 40 + r() * 90, y = Math.floor(i / 4) * 260 + 30 + r() * 80, a = -25 + r() * 50, sc = 0.7 + r() * 0.6, dl = -r() * 12, v = (1 + Math.floor(r() * 19)) * 50;
        return (
          <g key={i} transform={`translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${sc.toFixed(2)})`}>
            <g className="sw2" style={{ animationDelay: `${dl.toFixed(1)}s` }}>
              <g transform={`rotate(${a.toFixed(0)})`}>
                <path d="M0 0 L0 40" className="str" />
                <path d="M-20 40 L20 40 L34 60 L34 150 L-34 150 L-34 60 Z" className="tg" />
                <circle cx="0" cy="52" r="5" className="tg" />
                <text x="0" y="112" textAnchor="middle" className="tt">৳{v}</text>
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
function Coins() {
  const r = rng("coins");
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="cg" cx=".35" cy=".3"><stop offset="0" stopColor="var(--goldhi)" stopOpacity=".55" /><stop offset="1" stopColor="var(--gold)" stopOpacity=".12" /></radialGradient>
      </defs>
      {Array.from({ length: 12 }, (_, i) => {
        const x = r() * 1000, y = r() * 1000, R = 34 + r() * 46, dl = -r() * 40, du = 36 + r() * 30;
        return (
          <g key={i} className="coin" style={{ animationDelay: `${dl.toFixed(1)}s`, animationDuration: `${du.toFixed(0)}s` }}>
            <g transform={`translate(${x.toFixed(0)} ${y.toFixed(0)})`}>
              <circle r={R.toFixed(0)} className="c1" />
              <circle r={(R * 0.84).toFixed(0)} className="c2" />
              <circle r={(R * 0.78).toFixed(0)} className="c2" strokeDasharray="2 3" />
              <text y={(R * 0.3).toFixed(0)} textAnchor="middle" fontSize={(R * 0.9).toFixed(0)} className="ct">৳</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
function Roll() {
  const r = rng("roll");
  const names = ["Cleanser", "Sunscreen SPF50", "Lip colour", "Night cream", "Shampoo", "Hair oil", "Body lotion", "Toner", "Serum", "Face mask", "Perfume", "Kajal"];
  const lines = Array.from({ length: 40 }, (_, i) => {
    if (i % 8 === 7) return { tot: true, n: "Total", v: (20 + Math.floor(r() * 60)) * 50 };
    return { tot: false, n: names[Math.floor(r() * names.length)], v: (2 + Math.floor(r() * 36)) * 50 };
  });
  const block = (k: string) =>
    lines.map((l, i) => (
      <div key={k + i}>
        <p className={l.tot ? "tot" : undefined}><span>{l.n}</span><i></i><b>৳{l.v.toLocaleString("en-IN")}</b></p>
        {l.tot && <hr />}
      </div>
    ));
  return <div className="roll"><div className="paper">{block("a")}{block("b")}</div></div>;
}

function Art({ bg }: { bg: BgId }) {
  switch (bg) {
    case "drift": return <div className="liquid"><i></i><i></i><i></i><i></i></div>;
    case "paper": return <div className="fold"></div>;
    case "silk": return <Silk />;
    case "tags": return <Tags />;
    case "coins": return <Coins />;
    case "barcode": return <><div className="bars b1"></div><div className="bars b2"></div><div className="bars b3"></div></>;
    case "roll": return <Roll />;
    default: return <Guilloche />;
  }
}

export function readBg(): BgId {
  try {
    const v = localStorage.getItem(BG_KEY);
    if (v && BACKGROUNDS.some((b) => b.id === v)) return v as BgId;
  } catch {}
  return DEFAULT_BG;
}
export function setBg(id: BgId) {
  try { localStorage.setItem(BG_KEY, id); } catch {}
  document.documentElement.dataset.bg = id;
  window.dispatchEvent(new CustomEvent("dk-bg", { detail: id }));
}

export default function Backdrop() {
  const [bg, setState] = useState<BgId | null>(null);
  useEffect(() => {
    setState(readBg());
    const on = (e: Event) => setState((e as CustomEvent<BgId>).detail);
    addEventListener("dk-bg", on);
    return () => removeEventListener("dk-bg", on);
  }, []);
  return <div className="bgx" aria-hidden="true">{bg && <Art bg={bg} />}</div>;
}
