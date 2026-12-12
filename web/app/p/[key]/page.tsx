import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLang } from "@/lib/lang";
import { dict, digits, fmtDate, tk } from "@/lib/i18n";
import { getItem, getSimilar } from "@/lib/data";
import { checkDiscount } from "@/lib/discount";
import { itemHref, keyFromParam, sizeLabel } from "@/lib/format";
import { TYPES, typeName } from "@/lib/categories";
import Pic from "@/components/Pic";
import Morph from "@/components/Morph";
import Compare from "@/components/Compare";
import PhotoZoom from "@/components/PhotoZoom";
import HistoryChart from "@/components/HistoryChart";
import BudgetBox from "@/components/BudgetBox";
import SaveButton from "@/components/SaveButton";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ key: string }>; searchParams: Promise<{ budget?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const key = keyFromParam((await params).key);
  const d = key ? await getItem(key) : null;
  if (!d) return { title: "Not found" };
  return {
    title: `${d.item.name} price in Bangladesh`,
    description: `${d.item.name}: ${d.offers.length} shop${d.offers.length > 1 ? "s" : ""}, from ৳${d.item.bestPrice}. Compare total cost with delivery in Dhaka.`,
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const raw = (await params).key;
  const key = keyFromParam(raw);
  if (!key) notFound();
  const lang = await getLang();
  const t = dict(lang);
  const d = await getItem(key);
  if (!d) notFound();
  const { item, offers } = d;
  const budget = Number((await searchParams).budget) || null;
  const similar = await getSimilar(item, budget);
  const today = d.checkedAt ?? new Date().toISOString().slice(0, 10);

  // 30-day low across shops, from the daily best price
  const days = new Map<string, number>();
  for (const h of Object.values(d.history)) for (const x of h) days.set(x.d, Math.min(days.get(x.d) ?? Infinity, x.price));
  const tracked = days.size;
  const cutoff = new Date(today); cutoff.setUTCDate(cutoff.getUTCDate() - 30);
  const last30 = [...days.entries()].filter(([day]) => new Date(day) > cutoff).map(([, v]) => v);
  const low30 = last30.length ? Math.min(...last30) : item.bestPrice;
  const badge =
    tracked >= 7 ? (
      item.bestPrice <= low30 ? <span className="badge">{t.low30}</span> : <span className="badge soft">{t.lowWas(tk(low30, lang))}</span>
    ) : d.firstDay ? (
      <span className="badge soft">{t.tracking(fmtDate(d.firstDay, lang))}</span>
    ) : null;

  // fake-discount notes, one per shop at most, from our own history
  const notes = offers
    .map((o) => ({ o, n: checkDiscount(d.history[o.listingId] ?? [], o.price, o.was, new Date(today)) }))
    .filter((x) => x.n);

  const series = offers.map((o) => ({ name: o.shopName, days: (d.history[o.listingId] ?? []).map(({ d, price }) => ({ d, price })) }));
  const size = sizeLabel(item.sizeValue, item.sizeUnit, lang);
  const authorized = d.sellerStatus.filter((s) => s.status === "authorized");
  const importer = d.sellerStatus.filter((s) => s.status === "importer");
  const href = itemHref(item);

  return (
    <main className="prod">
      <div className="p-head">
        <PhotoZoom p={{ key: item.key, brand: item.brand, name: item.name, image: item.image, size }} alt={t.imgAlt(item.name)} lang={lang} shop={item.bestShopName} />
        <div>
          <h1>{item.name}</h1>
          <p className="pmeta">
            {[item.brand, size, offers.length === 1 ? t.onlyAt(offers[0].shopName) : t.soldBy(digits(offers.length, lang))].filter(Boolean).join(", ")}
            {" · "}
            <Link href={`/c/${TYPES[item.ptype]?.group ?? "personal"}?type=${item.ptype}`}>
              {typeName(item.ptype, lang)}
            </Link>
          </p>
          <SaveButton lang={lang} item={{ key: item.key, name: item.name, brand: item.brand, image: item.image, price: item.bestPrice, shop: item.bestShopName, href }} />
        </div>
      </div>

      <Compare offers={offers} lang={lang} badge={badge} sizeValue={item.sizeValue} sizeUnit={item.sizeUnit} />

      {notes.map(({ o, n }) => (
        <p className="fake" key={o.listingId}>
          <b>{n!.kind === "raised"
            ? t.fakeRaised(o.shopName, tk(n!.from, lang), tk(n!.to, lang), fmtDate(n!.on, lang))
            : t.fakeRare(o.shopName, tk(o.was!, lang), digits(n!.days, lang))}</b>
        </p>
      ))}

      <div className="barcode" aria-hidden="true"></div>
      {tracked >= 2 ? (
        <HistoryChart series={series} lang={lang} today={today} />
      ) : (
        <section className="hist reveal">
          <h2>{t.over}</h2>
          <p className="note" style={{ marginTop: "var(--space-xs)" }}>{t.histShort(fmtDate(d.firstDay ?? today, lang))}</p>
        </section>
      )}

      <p className="official">
        {authorized.length
          ? authorized.map((s) => t.sellerAuthorized(s.shop, item.brand ?? "")).join(" ")
          : importer.length
          ? importer.map((s) => t.sellerImporter(s.shop)).join(" ")
          : t.sellerUnstated}{" "}
        {d.checkedAt && t.checked(fmtDate(d.checkedAt, lang))}
      </p>

      {(similar.length > 0 || budget || !["skincare", "other", "personal", "men", "baby"].includes(item.ptype)) && (<>
      <div className="head reveal" id="similar">
        <div><h2>{t.similar}</h2><p className="note">{t.similarNote}</p></div>
      </div>
      <div style={{ height: "var(--space-sm)" }} />
      <BudgetBox lang={lang} budget={budget} action={href} />
      {similar.length ? (
        <div className="similar">
          {similar.map((x) => (
            <Link key={x.key} className="glass lift" href={itemHref(x)}>
              <Morph id={x.key}><Pic p={{ key: x.key, brand: x.brand, name: x.name, image: x.image }} /></Morph>
              <span className="pname" style={{ fontSize: "1rem" }}>{x.name}</span>
              <span className="pmeta"><span className="num">{tk(x.bestPrice, lang)}</span> {t.at(x.bestShopName)}</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="notice">{budget ? t.budgetNone : "—"}</p>
      )}
      </>)}
      <p className="foot">{t.foot}</p>
    </main>
  );
}
