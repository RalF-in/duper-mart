import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLang } from "@/lib/lang";
import { dict, digits, tk } from "@/lib/i18n";
import { getItem } from "@/lib/data";
import { rankOffers, perUnit } from "@/lib/cost";
import { itemHref, sizeLabel } from "@/lib/format";
import Pic from "@/components/Pic";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Compare side by side", robots: { index: false } };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const keys = [...new Set(((await searchParams).k ?? "").split(",").filter((k) => /^[pl]\d+$/.test(k)))].slice(0, 20);
  if (keys.length < 1) notFound();
  const lang = await getLang();
  const t = dict(lang);
  const found = (await Promise.all(keys.map((k) => getItem(k)))).filter((d) => d != null);
  if (!found.length) notFound();
  const cols = found.map((d) => {
    const ranked = rankOffers(d.offers, { area: "shop", pay: "cod", qty: 1 });
    const pu = perUnit(ranked[0].offer.price, d.item.sizeValue, d.item.sizeUnit);
    return { d, ranked, best: ranked[0], pu };
  });
  const cheapest = Math.min(...cols.map((c) => c.best.total));
  const dearest = Math.max(...cols.map((c) => c.best.total));
  const unitOf = (l: string) => (lang === "bn" ? l.replace("piece", "পিস").replace(/\d+/, (n) => digits(n, "bn")) : l);

  return (
    <main>
      <div className="head">
        <div><h1 className="h2">{t.compareTitle}</h1><p className="note">{t.compareNote}</p></div>
      </div>
      <div className="cmp" style={{ ["--cols" as string]: cols.length }}>
        {cols.map(({ d, ranked, best, pu }) => {
          const win = best.total === cheapest && cols.length > 1;
          const size = sizeLabel(d.item.sizeValue, d.item.sizeUnit, lang);
          return (
            <article key={d.item.key} className={`cmpcol glass${win ? " win" : ""}`}>
              <Link href={itemHref(d.item)} className="cmphead">
                <Pic p={{ key: d.item.key, brand: d.item.brand, name: d.item.name, image: d.item.image, size }} />
                <span className="pname">{d.item.name}</span>
              </Link>
              <div className="cmptotal">
                <span className="num">{tk(best.total, lang)}</span>
                <small>{t.at(best.offer.shopName)}</small>
                {win && dearest > cheapest && <span className="badge">{t.cheaperBy(tk(dearest - cheapest, lang))}</span>}
              </div>
              <dl className="cmpfacts">
                {pu && <div><dt>{t.perU(unitOf(pu.label))}</dt><dd>{tk(pu.value, lang)}</dd></div>}
                <div><dt>{t.shopsN(digits(ranked.length, lang))}</dt><dd>{d.item.anyStock ? "" : t.outOfStock}</dd></div>
              </dl>
              <ol className="cmpshops">
                {ranked.map((r) => (
                  <li key={r.offer.listingId}>
                    <a href={r.offer.url} target="_blank" rel="noopener nofollow">{r.offer.shopName}</a>
                    <span className="num">{tk(r.total, lang)}</span>
                  </li>
                ))}
              </ol>
            </article>
          );
        })}
      </div>
      <p className="foot">{t.foot}</p>
    </main>
  );
}
