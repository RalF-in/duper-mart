"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Flap from "./Flap";
import { dict, digits, tk, type Lang } from "@/lib/i18n";
import { nearestFreeDelivery, perUnit, rankOffers, type Offer, type Opts } from "@/lib/cost";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

function Seg<T extends string>({ items, value, label, onPick }: { items: [T, string][]; value: T; label: string; onPick: (v: T) => void }) {
  const k = items.findIndex((i) => i[0] === value);
  return (
    <div className="seg" role="group" aria-label={label} style={{ ["--n" as string]: items.length, ["--k" as string]: k }}>
      <span className="thumb" aria-hidden="true"></span>
      {items.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{l}</button>
      ))}
    </div>
  );
}

/** The receipt slip, the delivery/payment/quantity controls and the hanging shop tags that re-rank by total cost. */
export default function Compare({ offers, lang, badge, sizeValue, sizeUnit }: {
  offers: Offer[]; lang: Lang; badge: React.ReactNode; sizeValue: number | null; sizeUnit: string | null;
}) {
  const t = dict(lang);
  const [opt, setOpt] = useState<Opts>({ area: "shop", pay: "cod", qty: 1 });
  const ranked = rankOffers(offers, opt);
  const win = ranked[0];
  const race = useRef<HTMLOListElement>(null);
  const [rowH, setRowH] = useState(92);
  const lastWin = useRef<string>("");
  const slip = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  // the sticky best-deal bar appears once the receipt slip has scrolled up out of view
  useEffect(() => {
    const el = slip.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [stampKey, setStampKey] = useState(0);

  // rows are absolutely positioned; measure the tallest so they never overlap at any text size
  useIso(() => {
    const measure = () => {
      const rows = [...(race.current?.children ?? [])] as HTMLElement[];
      if (rows.length) setRowH(Math.max(...rows.map((r) => r.offsetHeight)) + 10);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (race.current) ro.observe(race.current);
    addEventListener("dk-resize", measure);
    document.fonts?.ready.then(measure);
    return () => { ro.disconnect(); removeEventListener("dk-resize", measure); };
  }, []);

  useEffect(() => {
    if (lastWin.current && lastWin.current !== win.offer.shop) {
      setStampKey((k) => k + 1);
      try { navigator.vibrate?.(12); } catch {}
    }
    lastWin.current = win.offer.shop;
  }, [win.offer.shop]);

  const near = nearestFreeDelivery(offers, opt);
  const pu = perUnit(win.offer.price, sizeValue, sizeUnit);
  const unitLabel = (l: string) => (lang === "bn" ? l.replace("piece", "পিস").replace(/\d+/, (n) => digits(n, "bn")) : l);
  const anyEstimate = offers.some((o) => !o.delivery.verified);
  const multi = offers.length > 1;

  return (
    <>
      <div className="slipwrap reveal" ref={slip}>
        <div className="verdict glass slip">
          <div style={{ flexBasis: "100%" }} className="lead"><span>{t.cheapest}</span><span>{t.receipt}</span></div>
          <div><Flap value={win.total} lang={lang} /></div>
          <div className="who"><b>{win.offer.shopName}</b>{opt.area === "shop" ? t.noDel : opt.pay === "cod" ? t.cod : t.online}</div>
          <div className="badges">{badge}</div>
        </div>
      </div>

      <div className="controls">
        <div className="ctl"><span>{t.deliver}</span>
          <Seg items={[["shop", t.noDelB], ["in", t.inD], ["out", t.outD]]} value={opt.area} label={t.deliver} onPick={(area) => setOpt({ ...opt, area })} />
        </div>
        {opt.area !== "shop" && <div className="ctl"><span>{t.pay}</span>
          <Seg items={[["cod", t.codB], ["online", t.onB]]} value={opt.pay} label={t.pay} onPick={(pay) => setOpt({ ...opt, pay })} />
        </div>}
        <div className="ctl"><span>{t.howmany}</span>
          <div className="step">
            <button className="lift" type="button" aria-label={t.fewer} disabled={opt.qty <= 1} onClick={() => setOpt({ ...opt, qty: opt.qty - 1 })}>−</button>
            <output>{digits(opt.qty, lang)}</output>
            <button className="lift" type="button" aria-label={t.more} disabled={opt.qty >= 5} onClick={() => setOpt({ ...opt, qty: opt.qty + 1 })}>+</button>
            <span className="note">{near ? t.freeHint(tk(near.more, lang), near.shopName) : ""}</span>
          </div>
        </div>
      </div>

      <ol className="race" ref={race} aria-label={t.ranked} style={{ ["--row-h" as string]: rowH + "px", height: rowH * offers.length - 10 }}>
        {offers.map((o) => {
          const i = ranked.findIndex((r) => r.offer.listingId === o.listingId);
          const r = ranked[i];
          const isWin = i === 0;
          const fees = [
            r.fee ? t.plusDel(tk(r.fee, lang)) : t.freeDel,
            r.codFee ? t.plusCod(tk(r.codFee, lang)) : "",
          ].filter(Boolean).join(" + ");
          return (
            <li key={o.listingId} className={`row${isWin ? " win" : ""}`} style={{ ["--rank" as string]: i }} aria-posinset={i + 1}>
              {isWin && <span key={stampKey} className="stamp" aria-hidden="true">{t.best}</span>}
              <div className="tag">
                <span className="hole" aria-hidden="true"></span>
                <div className="who2">
                  <div className="shop">{o.shopName}</div>
                  <div className="math">
                    {tk(o.price, lang)}{opt.qty > 1 ? ` × ${digits(opt.qty, lang)}` : ""}{opt.area === "shop" ? "" : ` + ${fees}`}
                  </div>
                  {!o.inStock && <div className="oos">{t.outOfStock}</div>}
                </div>
                <div className="tot">
                  <span>
                    <Flap value={r.total} lang={lang} />
                    <small>
                      {isWin && multi ? t.saves(tk(ranked.at(-1)!.total - r.total, lang)) : isWin ? t.only : `+${tk(r.total - win.total, lang)}`}
                    </small>
                  </span>
                  <a className="go lift" href={o.url} target="_blank" rel="noopener nofollow" aria-label={t.open(o.shopName)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                  </a>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <dl className="facts reveal">
        {pu && (
          <div><dt>{t.per(unitLabel(pu.label))}</dt><dd>{tk(pu.value, lang)}</dd></div>
        )}
        {opt.area !== "shop" && <div>
          <dt>{t.delCounted}</dt>
          <dd>
            {tk(win.fee, lang)}{" "}
            <small>
              {win.fee ? (opt.area === "in" ? t.toD : t.toOut) : win.offer.delivery.freeOver ? t.freeOver(tk(win.offer.delivery.freeOver, lang)) : t.freeDel}
            </small>
          </dd>
        </div>}
      </dl>
      <div className={`dealbar glass${stuck ? " show" : ""}`} aria-hidden={!stuck} inert={!stuck}>
        <span className="dl">
          <small>{t.bestNow}</small>
          <b>{win.offer.shopName}</b>
        </span>
        <span className="dt num">{tk(win.total, lang)}</span>
        <a className="chip primary lift" href={win.offer.url} target="_blank" rel="noopener nofollow" onClick={() => { try { navigator.vibrate?.(8); } catch {} }}>
          {t.buyAt(win.offer.shopName)} ↗
        </a>
      </div>
      {anyEstimate && opt.area !== "shop" && <p className="official" style={{ marginTop: "var(--space-xs)" }}>{t.feeEstimate}</p>}
    </>
  );
}
