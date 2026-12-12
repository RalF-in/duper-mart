"use client";
import Link from "next/link";
import SavedLink from "./SavedLink";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { dict, digits, LANG_COOKIE, type Lang } from "@/lib/i18n";
import { GROUPS } from "@/lib/categories";
import { vt } from "@/lib/vt";
import Logo, { LogoMark } from "./Logo";
import { BACKGROUNDS, DEFAULT_BG, readBg, setBg, type BgId } from "./Backdrop";

const SIZES = [0.875, 1, 1.125, 1.25, 1.5];
const store = {
  get: (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} },
};

export default function Header({ lang }: { lang: Lang }) {
  const t = dict(lang);
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [si, setSi] = useState(1);
  const [hc, setHc] = useState(true);
  const [still, setStill] = useState(false);
  const [dark, setDark] = useState(false);
  const [bg, setBgState] = useState<BgId>(DEFAULT_BG);
  const menuRef = useRef<HTMLDivElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);

  // read saved preferences once mounted (the inline script already applied them)
  useEffect(() => {
    setSi(+store.get("dk-ts", "1"));
    setHc(store.get("dk-hc", "1") === "1");
    setStill(store.get("dk-still", "0") === "1");
    setBgState(readBg());
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const paint = () => {
      const d = document.documentElement.dataset.theme;
      setDark(d === "dark");
    };
    paint();
    mq.addEventListener("change", paint);
    return () => mq.removeEventListener("change", paint);
  }, []);

  // close the menu on a tap outside, on Escape, and on navigation
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const el = e.target as Element;
      if (!el.closest("#menu,#burger")) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); burgerRef.current?.focus(); }
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    const bar = document.getElementById("bar");
    bar?.classList.remove("hide");
    // keep the whole menu on screen: it may scroll inside, never past the window
    const menu = document.getElementById("menu");
    if (bar && menu) menu.style.setProperty("--menu-top", Math.max(0, bar.getBoundingClientRect().bottom) + 8 + "px");
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  useEffect(() => setOpen(false), [path]);

  const setSize = (i: number) => {
    const n = Math.max(0, Math.min(SIZES.length - 1, i));
    vt(() => {
      document.documentElement.style.setProperty("--ts", String(SIZES[n]));
      setSi(n);
    });
    store.set("dk-ts", String(n));
    window.dispatchEvent(new Event("dk-resize"));
  };
  const setContrast = (on: boolean) => {
    vt(() => { document.documentElement.dataset.contrast = on ? "high" : "normal"; setHc(on); });
    store.set("dk-hc", on ? "1" : "0");
  };
  const setMotion = (on: boolean) => {
    document.documentElement.classList.toggle("still-pref", on);
    setStill(on);
    store.set("dk-still", on ? "1" : "0");
  };
  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const root = document.documentElement;
    root.style.setProperty("--cx", r.left + r.width / 2 + "px");
    root.style.setProperty("--cy", r.top + r.height / 2 + "px");
    const next = dark ? "light" : "dark";
    vt(() => { root.dataset.theme = next; setDark(!dark); }, "vt-theme");
    store.set("dk-theme", next);
  };
  const setLang = (l: Lang) => {
    if (l === lang) return;
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    vt(() => router.refresh());
  };
  const isHome = path === "/";

  return (
    <header className="bar" id="bar">
      {!isHome && (
        <button
          className="icon back lift"
          type="button"
          aria-label={t.back}
          onClick={() => (history.length > 1 ? router.back() : router.push("/"))}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      )}
      <Link className="mark" href="/" aria-label={`${t.brand} ${t.home}`}>
        <Logo />
        <LogoMark size={40} />
        <b className="sr">{t.brand}</b>
        {isHome && <span lang="bn">দাম কত</span>}
      </Link>
      {/* desktop only: categories and a search box right in the bar */}
      <nav className="desknav" aria-label={t.browse}>
        <Link href="/deals" aria-current={path === "/deals" ? "page" : undefined}>{t.deals}</Link>
        {GROUPS.map((g) => (
          <Link key={g.slug} href={`/c/${g.slug}`} aria-current={path === `/c/${g.slug}` ? "page" : undefined}>{g[lang]}</Link>
        ))}
      </nav>
      {!isHome && path !== "/search" && (
        <form className="barsearch" role="search" action="/search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input name="q" type="search" placeholder={t.placeholder} aria-label={t.searchlabel} enterKeyHint="search" />
        </form>
      )}
      <div className="langs" role="group" aria-label="Language" style={{ ["--k" as string]: lang === "bn" ? 1 : 0 }}>
        <span className="thumb" aria-hidden="true"></span>
        <button type="button" aria-pressed={lang === "en"} lang="en" onClick={() => setLang("en")}>EN</button>
        <button type="button" aria-pressed={lang === "bn"} lang="bn" onClick={() => setLang("bn")}>বাং</button>
      </div>
      <button className={`icon lift${dark ? " isdark" : ""}`} id="theme" type="button" aria-label={dark ? t.toLight : t.toDark} onClick={toggleTheme}>
        <svg className="sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></svg>
        <svg className="moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>
      </button>
      <SavedLink lang={lang} label={t.saved} />
      <button ref={burgerRef} className="icon burger lift" id="burger" type="button" aria-expanded={open} aria-controls="menu" aria-label={t.menu} onClick={() => setOpen(!open)}>
        <i></i><i></i>
      </button>
      <div className={`menu${open ? " open" : ""}`} id="menu" role="region" aria-label={t.menu} ref={menuRef}>
        <div className="grp">
          <h2>{t.browse}</h2>
          <div className="catlist">
            <Link className="chip lift" href="/deals">{t.deals}</Link>
            <Link className="chip lift" href="/saved">{t.saved}</Link>
            {GROUPS.map((g) => (
              <Link key={g.slug} className="chip lift" href={`/c/${g.slug}`} aria-current={path === `/c/${g.slug}` ? "page" : undefined}>
                {g[lang]}
              </Link>
            ))}
          </div>
        </div>
        <div className="grp">
          <h2>{lang === "bn" ? "ব্যাকগ্রাউন্ড" : "Background"}</h2>
          <div className="bgs">
            {BACKGROUNDS.map((b) => (
              <button key={b.id} type="button" className="lift" data-bg={b.id} aria-pressed={bg === b.id}
                onClick={() => { vt(() => { setBg(b.id); setBgState(b.id); }); try { navigator.vibrate?.(6); } catch {} }}>
                {b[lang]}
              </button>
            ))}
          </div>
        </div>
        <div className="grp">
          <h2>{t.textsize}</h2>
          <div className="sizer">
            <button className="ts small" type="button" aria-label={t.smaller} disabled={si === 0} onClick={() => setSize(si - 1)}>A</button>
            <output className="num">{digits(Math.round(SIZES[si] * 100), lang)}%</output>
            <button className="ts big" type="button" aria-label={t.larger} disabled={si === SIZES.length - 1} onClick={() => setSize(si + 1)}>A</button>
          </div>
        </div>
        <div className="grp">
          <label className="check"><input type="checkbox" checked={hc} onChange={(e) => setContrast(e.target.checked)} /><span>{t.contrast}</span></label>
          <label className="check"><input type="checkbox" checked={still} onChange={(e) => setMotion(e.target.checked)} /><span>{t.still}</span></label>
        </div>
      </div>
    </header>
  );
}
