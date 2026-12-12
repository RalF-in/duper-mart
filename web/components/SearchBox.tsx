"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import Pic from "./Pic";
import { dict, digits, tk, type Lang } from "@/lib/i18n";

const TRIES = ["sunscrin", "ফেসওয়াশ", "lipstik"];
const TRIES_FOR_MS = 3 * 60 * 1000;
type Sug = { key: string; name: string; brand: string | null; image: string | null; price: number; shop: string; shops: number; href: string };

/**
 * Search as you type. Results under the box are rendered on the server (?q= kept in step);
 * the dropdown shows the top matches with photo and best price, and works with arrow keys.
 */
export default function SearchBox({ lang, tries = true }: { lang: Lang; tries?: boolean }) {
  const t = dict(lang);
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get("q") ?? "");
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [sug, setSug] = useState<{ q: string; items: Sug[]; total: number }>({ q: "", items: [], total: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const abort = useRef<AbortController>(undefined);
  const lid = useId();
  const listsResults = path === "/" || path === "/search";
  const [triesGone, setTriesGone] = useState(false);

  // the "typos are fine" hint: a small x hides it for good, and it fades by itself once the
  // visitor has spent a few minutes on the site (time counted across visits)
  useEffect(() => {
    if (!tries) return;
    const KEY = "dk-tries-ms";
    const id = setInterval(() => {
      if (document.hidden) return;
      try {
        const ms = +(localStorage.getItem(KEY) || 0) + 15000;
        localStorage.setItem(KEY, String(ms));
        if (ms >= TRIES_FOR_MS) hideTries();
      } catch {}
    }, 15000);
    return () => clearInterval(id);
  }, [tries]);
  const hideTries = () => {
    setTriesGone(true);
    try { localStorage.setItem("dk-tries-off", "1"); } catch {}
    setTimeout(() => document.documentElement.classList.add("tries-off"), 400);
  };

  useEffect(() => {
    document.getElementById("list")?.classList.toggle("pending", pending);
  }, [pending]);

  // close when tapping anywhere else
  useEffect(() => {
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, []);

  const fetchSug = async (q: string) => {
    abort.current?.abort();
    if (q.trim().length < 2) { setSug({ q, items: [], total: 0 }); return; }
    const ac = new AbortController();
    abort.current = ac;
    try {
      const r = await fetch(`/api/suggest?q=${encodeURIComponent(q.trim())}`, { signal: ac.signal });
      if (!r.ok) return;
      const j = await r.json();
      setSug({ q, items: j.items ?? [], total: j.total ?? 0 });
      setActive(-1);
    } catch {}
  };

  const go = (q: string, delay = 320) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      fetchSug(q);
      if (!listsResults) return;
      const u = new URLSearchParams();
      if (q.trim()) u.set("q", q.trim());
      start(() => router.replace(`${path}${u.size ? "?" + u : ""}`, { scroll: false }));
    }, delay);
  };

  const demo = (s: string) => {
    input.current?.focus();
    setOpen(true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setValue(s); go(s, 0); return; }
    let i = 0;
    const typ = () => {
      i++;
      setValue(s.slice(0, i));
      if (i < [...s].length) setTimeout(typ, 60);
      else go(s, 0);
    };
    setValue("");
    typ();
  };

  const pick = (s: Sug) => {
    setOpen(false);
    input.current?.blur();
    start(() => router.push(s.href));
  };

  const show = open && value.trim().length >= 2 && sug.items.length > 0;

  return (
    <div className="searchwrap" ref={box}>
      <form
        className="search"
        role="search"
        action="/search"
        onSubmit={(e) => {
          e.preventDefault();
          if (show && active >= 0) { pick(sug.items[active]); return; }
          input.current?.blur();
          setOpen(false);
          clearTimeout(timer.current);
          if (value.trim()) start(() => router.push(`/search?q=${encodeURIComponent(value.trim())}`));
        }}
      >
        <label className="sr" htmlFor="q">{t.searchlabel}</label>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input
          ref={input} id="q" name="q" type="search" autoComplete="off" enterKeyHint="search"
          placeholder={t.placeholder} value={value}
          role="combobox" aria-expanded={show} aria-controls={lid} aria-autocomplete="list"
          aria-activedescendant={show && active >= 0 ? `${lid}-${active}` : undefined}
          onFocus={() => { setOpen(true); if (sug.q !== value) fetchSug(value); }}
          onChange={(e) => { setValue(e.target.value); setOpen(true); go(e.target.value); }}
          onKeyDown={(e) => {
            if (!show) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % sug.items.length); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? sug.items.length - 1 : a - 1)); }
            else if (e.key === "Escape") { setOpen(false); }
          }}
        />
        {show && (
          <div className="suggest glass" id={lid} role="listbox" aria-label={t.suggest}>
            {sug.items.map((s, i) => (
              <a
                key={s.key} id={`${lid}-${i}`} role="option" aria-selected={i === active} href={s.href}
                className="sug" style={{ ["--i" as string]: i }}
                onPointerEnter={() => setActive(i)}
                onClick={(e) => { e.preventDefault(); pick(s); }}
              >
                <Pic p={{ key: s.key, brand: s.brand, name: s.name, image: s.image }} />
                <span className="sname">{s.name}</span>
                <span className="sprice"><b>{tk(s.price, lang)}</b><small>{s.shops > 1 ? t.shopsN(digits(s.shops, lang)) : s.shop}</small></span>
              </a>
            ))}
            {sug.total > sug.items.length && (
              <a className="sugall" href={`/search?q=${encodeURIComponent(value.trim())}`}
                onClick={(e) => { e.preventDefault(); setOpen(false); start(() => router.push(`/search?q=${encodeURIComponent(value.trim())}`)); }}>
                {t.seeAll(digits(sug.total.toLocaleString("en-IN"), lang))} →
              </a>
            )}
          </div>
        )}
      </form>
      {tries && (
        <div className={`tries${triesGone ? " gone" : ""}`}>
          <span>{t.try}</span>
          {TRIES.map((s) => (
            <button key={s} className="chip lift" type="button" onClick={() => demo(s)}>“{s}”</button>
          ))}
          <button className="triesx" type="button" aria-label={t.hideTip} onClick={hideTries}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      )}
    </div>
  );
}
