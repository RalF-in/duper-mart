import "server-only";
import { cache } from "react";
import { q, tx } from "./db";
import { expandQuery, TYPE_WORDS } from "./search";
import { typesIn } from "./categories";
import type { Offer, Delivery } from "./cost";
import type { Day } from "./discount";

/** Shop placeholders ("no image" pictures, a bare site address) count as no photo, so the drawn stand-in shows instead. */
const PLACEHOLDER = /default-product|noimage|no-image|placeholder|^https?:\/\/[^/]+\/?$/i;
export const realImage = (u: string | null | undefined) => (u && !PLACEHOLDER.test(u) ? u : null);
const NO_IMG = `(i.image_url is null or i.image_url ~* '(default-product|noimage|no-image|placeholder|^https?://[^/]+/?$)')`;

export type Item = {
  key: string;
  name: string;
  brand: string | null;
  ptype: string;
  sizeValue: number | null;
  sizeUnit: string | null;
  bestShop: string;
  bestShopName: string;
  bestPrice: number;
  bestWas: number | null;
  image: string | null;
  shopCount: number;
  anyStock: boolean;
  dropAmt: number | null;
  saving: number | null;
  low30: number | null;
  daysTracked: number;
  perUnit: number | null;
};

const num = (v: unknown) => (v == null ? null : Number(v));

const ITEM_COLS = `i.key, i.name, i.brand, i.ptype, i.size_value, i.size_unit, i.best_shop, s.name best_shop_name,
  i.best_price, i.best_was, i.image_url, i.shop_count, i.any_stock, i.drop_amt, i.saving, i.low30, i.days_tracked, i.per_unit`;

function toItem(r: Record<string, unknown>): Item {
  return {
    key: String(r.key),
    name: String(r.name),
    brand: (r.brand as string) ?? null,
    ptype: String(r.ptype),
    sizeValue: num(r.size_value),
    sizeUnit: (r.size_unit as string) ?? null,
    bestShop: String(r.best_shop),
    bestShopName: String(r.best_shop_name),
    bestPrice: Number(r.best_price),
    bestWas: num(r.best_was),
    image: realImage(r.image_url as string | null),
    shopCount: Number(r.shop_count),
    anyStock: Boolean(r.any_stock),
    dropAmt: num(r.drop_amt),
    saving: num(r.saving),
    low30: num(r.low30),
    daysTracked: Number(r.days_tracked ?? 0),
    perUnit: num(r.per_unit),
  };
}

export const getShopCount = cache(async () => {
  const r = await q<{ n: string }>("select count(distinct shop_id) n from site_listing");
  return Number(r[0]?.n ?? 0);
});

export type Sort = "relevance" | "price" | "price_desc" | "unit" | "saving" | "off";
export const SORTS: Sort[] = ["relevance", "price", "price_desc", "unit", "saving", "off"];

export type Filters = {
  shops?: string[]; // sold at any of these shops
  brand?: string; // brand_key (lowercase brand)
  min?: number; // best price at least
  max?: number; // best price at most
  sale?: boolean; // on sale at some shop (at one of `shops` when given)
  stock?: boolean; // in stock somewhere
};

export type SearchArgs = Filters & {
  q?: string;
  group?: string;
  type?: string;
  multi?: boolean;
  sort?: Sort;
  page?: number;
  limit?: number;
};

type Built = { where: string[]; params: unknown[]; scores: string[]; tokens: string[] };

const likeOf = (t: string) => "%" + t.replace(/[%_\\]/g, (c) => "\\" + c) + "%";

/** WHERE clauses for a search; `omit` leaves one filter out (for its own facet counts). */
function build(a: SearchArgs, omit?: "shops" | "brand"): Built {
  const tokens = expandQuery(a.q ?? "");
  const params: unknown[] = [];
  const p = (v: unknown) => (params.push(v), `$${params.length}`);
  const where: string[] = ["i.ptype <> 'nonbeauty'"];
  if (a.type) where.push(`i.ptype = ${p(a.type)}`);
  else if (a.group) where.push(`i.ptype = any(${p(typesIn(a.group))})`);
  if (a.multi) where.push("i.shop_count > 1");
  const shopF = a.shops?.length && omit !== "shops";
  if (shopF) where.push(`i.shops && ${p(a.shops)}::text[]`);
  if (a.brand && omit !== "brand") where.push(`i.brand_key = ${p(a.brand)}`);
  if (a.min) where.push(`i.best_price >= ${p(a.min)}`);
  if (a.max) where.push(`i.best_price <= ${p(a.max)}`);
  if (a.sale) where.push(shopF ? `i.sale_shops && ${p(a.shops)}::text[]` : "cardinality(i.sale_shops) > 0");
  if (a.stock) where.push("i.any_stock");
  const scores: string[] = [];
  for (const t of tokens) {
    // LIKE and <% can both use the trigram index (bitmap OR); ptype uses its btree index
    const k = p(t);
    const like = p(likeOf(t));
    const ty = TYPE_WORDS[t] ? ` or i.ptype = ${p(TYPE_WORDS[t])}` : "";
    where.push(`(i.search_text like ${like} or ${k} <% i.search_text${ty})`);
    scores.push(`(case when i.search_text like ${like} then 1 else word_similarity(${k}, i.search_text) end)`);
  }
  return { where, params, scores, tokens };
}

const TRGM = "select set_config('pg_trgm.word_similarity_threshold', '0.5', true)";
async function run(tokens: string[], text: string, params: unknown[]) {
  return tokens.length ? (await tx([[TRGM, []], [text, params]]))[1] : await q(text, params);
}

/** Search and browse in one query. Fuzzy matching uses pg_trgm word similarity. */
export async function searchItems(a: SearchArgs): Promise<{ items: Item[]; total: number; tokens: string[] }> {
  const { where, params, scores, tokens } = build(a);
  if (tokens.length) {
    params.push(tokens[0] + "%");
    scores.push(`(case when lower(coalesce(i.brand,'')) like $${params.length} then 0.5 else 0 end)`);
  }
  const score = scores.length ? scores.join(" + ") : "0";
  const sort = a.sort ?? (tokens.length ? "relevance" : "price");
  const order =
    sort === "price" ? "i.any_stock desc, i.best_price asc" :
    sort === "price_desc" ? "i.any_stock desc, i.best_price desc" :
    sort === "unit" ? "i.any_stock desc, i.per_unit asc nulls last, i.best_price" :
    sort === "saving" ? "i.saving desc nulls last, i.best_price" :
    sort === "off" ? "i.off_pct desc nulls last, i.saving desc nulls last" :
    tokens.length ? "score desc, i.any_stock desc, i.shop_count desc, i.best_price asc" :
    "i.any_stock desc, i.shop_count desc, i.saving desc nulls last";
  const limit = Math.min(a.limit ?? 24, 60);
  const offset = Math.max(0, ((a.page ?? 1) - 1) * limit);
  const text = `select ${ITEM_COLS}, ${score} score, count(*) over() total
    from site_item i join shops s on s.slug = i.best_shop
    where ${where.join(" and ")}
    order by ${order}, i.key limit ${limit} offset ${offset}`;
  const rows = await run(tokens, text, params);
  return { items: rows.map(toItem), total: Number(rows[0]?.total ?? 0), tokens };
}

export type Facets = {
  shops: { slug: string; name: string; n: number }[];
  brands: { key: string; name: string; n: number }[];
};

/** Counts for the filter panel: each facet ignores its own selection, so you can switch. */
export async function getFacets(a: SearchArgs): Promise<Facets> {
  const s = build(a, "shops");
  const b = build(a, "brand");
  const [shops, brands] = await Promise.all([
    run(s.tokens, `select x.slug, sh.name, count(*) n from site_item i cross join lateral unnest(i.shops) x(slug)
      join shops sh on sh.slug = x.slug where ${s.where.join(" and ")} group by 1, 2 order by 3 desc`, s.params),
    run(b.tokens, `select i.brand_key, max(i.brand) name, count(*) n from site_item i
      where ${b.where.join(" and ")} and i.brand_key is not null group by 1 order by 3 desc, 1 limit 60`, b.params),
  ]);
  const brandList = brands.map((r) => ({ key: String(r.brand_key), name: String(r.name), n: Number(r.n) }));
  // keep the chosen brand in the list even when it is not in the top 60
  if (a.brand && !brandList.some((x) => x.key === a.brand)) brandList.unshift({ key: a.brand, name: a.brand, n: 0 });
  return {
    shops: shops.map((r) => ({ slug: String(r.slug), name: String(r.name), n: Number(r.n) })),
    brands: brandList,
  };
}

type SP = Record<string, string | string[] | undefined>;

/** Reads filters from URL search params (shared by search and category pages). */
export function filtersFrom(sp: SP): Filters & { sort?: Sort } {
  const one = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[])[0] : (sp[k] as string | undefined));
  const all = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[]) : sp[k] ? [sp[k] as string] : []);
  const int = (k: string) => {
    const n = Math.round(Number(one(k)));
    return n > 0 ? n : undefined;
  };
  const sort = one("sort") as Sort | undefined;
  return {
    shops: all("shop").flatMap((x) => x.split(",")).filter((x) => /^[a-z0-9-]{2,30}$/.test(x)).slice(0, 10),
    brand: one("brand")?.toLowerCase().slice(0, 80) || undefined,
    min: int("min"),
    max: int("max"),
    sale: one("sale") === "1",
    stock: one("stock") === "1",
    sort: sort && SORTS.includes(sort) ? sort : undefined,
  };
}

/** "Dropped today": biggest drops since the previous check; falls back to the biggest discounts. */
export async function getDrops(limit = 8): Promise<{ items: Item[]; kind: "drops" | "deals" }> {
  const drops = await q(
    `select ${ITEM_COLS} from site_item i join shops s on s.slug = i.best_shop
     where i.drop_amt > 0 and i.any_stock and i.ptype <> 'nonbeauty'
     order by ${NO_IMG}, i.drop_amt::float / (i.best_price + i.drop_amt) desc, i.drop_amt desc limit $1`,
    [limit],
  );
  if (drops.length >= 3) return { items: drops.map(toItem), kind: "drops" };
  const deals = await q(
    `select ${ITEM_COLS} from site_item i join shops s on s.slug = i.best_shop
     where i.saving > 0 and i.any_stock and i.ptype <> 'nonbeauty' and i.shop_count > 1
     order by ${NO_IMG}, i.saving::float / (i.best_price + i.saving) desc, i.saving desc limit $1`,
    [limit],
  );
  return { items: deals.map(toItem), kind: "deals" };
}

export type Deal = Item & {
  listingId: number;
  shopName: string;
  price: number;
  was: number;
  claimed: number;
  real: number | null; // null until we have a week of history for this listing
  suspect: boolean;
  url: string;
};

/**
 * Deals feed, sorted by real saving: today's price against the shop's usual
 * (median) price over 30 days once we have 7+ days of history; the shop's
 * claimed saving before that. "suspect" mirrors the "raised" rule in lib/discount.ts.
 */
export async function getDeals(a: { group?: string; page?: number; limit?: number }): Promise<{ deals: Deal[]; total: number; verifiedFrom: number }> {
  const params: unknown[] = [];
  const where = ["l.was > l.price", "l.in_stock", "l.ptype not in ('nonbeauty', 'other', 'clothing_other')"];
  if (a.group) { params.push(typesIn(a.group)); where.push(`l.ptype = any($${params.length})`); }
  const limit = Math.min(a.limit ?? 30, 60);
  const offset = Math.max(0, ((a.page ?? 1) - 1) * limit);
  const rows = await q(
    `with d as (
       select l.*, coalesce('p' || l.product_id, 'l' || l.id) key,
         l.was - l.price claimed,
         case when l.days_tracked >= 7 then greatest(l.med30 - l.price, 0) end real,
         (l.days_tracked >= 7 and l.reg_min30 is not null and l.was >= l.reg_min30 * 1.1 and l.price >= l.reg_min30 * 0.97) suspect
       from site_listing l where ${where.join(" and ")}
     )
     select ${ITEM_COLS}, d.id listing_id, d.shop_name, d.price, d.was, d.claimed, d.real, d.suspect, d.url,
       count(*) over() total, (select max(days_tracked) from site_listing) max_days
     from d join site_item i on i.key = d.key join shops s on s.slug = i.best_shop
     order by d.suspect, coalesce(d.real, d.claimed) desc, d.claimed desc, d.id
     limit ${limit} offset ${offset}`,
    params,
  );
  return {
    deals: rows.map((r) => ({
      ...toItem(r),
      listingId: Number(r.listing_id),
      shopName: String(r.shop_name),
      price: Number(r.price),
      was: Number(r.was),
      claimed: Number(r.claimed),
      real: num(r.real),
      suspect: Boolean(r.suspect),
      url: String(r.url),
    })),
    total: Number(rows[0]?.total ?? 0),
    verifiedFrom: Number(rows[0]?.max_days ?? 0),
  };
}

export type ItemDetail = {
  item: Item;
  offers: Offer[];
  sellerStatus: { shop: string; status: string }[];
  history: Record<number, Day[]>; // listing id -> daily prices, oldest first
  firstDay: string | null;
  checkedAt: string | null;
};

export const getItem = cache(async (key: string): Promise<ItemDetail | null> => {
  const m = /^([pl])(\d+)$/.exec(key);
  if (!m) return null;
  const id = Number(m[2]);
  const byProduct = m[1] === "p";
  const [itemRows, offerRows, histRows] = await tx([
    [`select ${ITEM_COLS} from site_item i join shops s on s.slug = i.best_shop where i.key = $1`, [key]],
    [
      `select l.id, l.shop_slug, l.shop_name, l.url, l.price, l.was, l.in_stock, l.free_shipping, l.seller_status,
              l.first_day, l.price_day, d.inside_dhaka, d.outside_dhaka, d.free_over, d.cod, d.cod_fee, d.verified
       from site_listing l left join shop_delivery d on d.shop_id = l.shop_id
       where ${byProduct ? "l.product_id" : "l.id"} = $1 order by l.price`,
      [id],
    ],
    [
      // Snapshots are change-only: each one holds until the next change (or until the listing was last seen).
      `with lod as (
         select distinct on (ps.listing_id, ps.taken_at::date) ps.listing_id, ps.taken_at::date d,
                dk_price(ps.regular_price, ps.sale_price) price, ps.regular_price regular
         from price_snapshots ps
         where ps.listing_id in (select id from site_listing where ${byProduct ? "product_id" : "id"} = $1)
         order by ps.listing_id, ps.taken_at::date, ps.taken_at desc
       ), sp as (
         select lod.*, lead(lod.d) over (partition by lod.listing_id order by lod.d) nd, l.last_seen::date ls
         from lod join listings l on l.id = lod.listing_id
       )
       select sp.listing_id, to_char(greatest(sp.d, current_date - 92) + n, 'YYYY-MM-DD') d, sp.price, sp.regular
       from sp, lateral generate_series(0, (case when sp.nd is null then greatest(sp.ls, sp.d) else sp.nd - 1 end) - greatest(sp.d, current_date - 92)) n
       order by sp.listing_id, 2`,
      [id],
    ],
  ]);
  if (!itemRows.length || !offerRows.length) return null;
  const offers: Offer[] = offerRows.map((r) => {
    const delivery: Delivery = {
      inside: Number(r.inside_dhaka ?? 60),
      outside: Number(r.outside_dhaka ?? 120),
      freeOver: num(r.free_over),
      cod: r.cod == null ? true : Boolean(r.cod),
      codFee: Number(r.cod_fee ?? 0),
      verified: Boolean(r.verified),
    };
    return {
      listingId: Number(r.id),
      shop: String(r.shop_slug),
      shopName: String(r.shop_name),
      url: String(r.url),
      price: Number(r.price),
      was: num(r.was),
      inStock: Boolean(r.in_stock),
      freeShipping: Boolean(r.free_shipping),
      delivery,
    };
  });
  const history: Record<number, Day[]> = {};
  for (const r of histRows) {
    const lid = Number(r.listing_id);
    if (r.price == null) continue;
    (history[lid] ??= []).push({ d: String(r.d), price: Number(r.price), regular: num(r.regular) });
  }
  const firstDays = offerRows.map((r) => r.first_day).filter(Boolean).map((d) => new Date(d as string).toISOString().slice(0, 10)).sort();
  const lastDays = offerRows.map((r) => r.price_day).filter(Boolean).map((d) => new Date(d as string).toISOString().slice(0, 10)).sort();
  return {
    item: toItem(itemRows[0]),
    offers,
    sellerStatus: offerRows.filter((r) => r.seller_status).map((r) => ({ shop: String(r.shop_name), status: String(r.seller_status) })),
    history,
    firstDay: firstDays[0] ?? null,
    checkedAt: lastDays.at(-1) ?? null,
  };
});

/** Similar for less: same product type, cheaper per unit (or cheaper overall), optional budget. */
// Catch-all types group unlike things (henna next to honey), so "similar" would mislead there.
const NO_SIMILAR = new Set(["skincare", "other", "personal", "men", "baby"]);

export async function getSimilar(it: Item, budget?: number | null, limit = 8): Promise<Item[]> {
  if (NO_SIMILAR.has(it.ptype)) return [];
  const params: unknown[] = [it.ptype, it.key];
  const where = ["i.ptype = $1", "i.key <> $2", "i.any_stock"];
  if (budget) {
    params.push(budget);
    where.push(`i.best_price <= $${params.length}`);
  } else if (it.perUnit != null && it.sizeUnit && it.sizeValue) {
    params.push(it.sizeUnit, it.perUnit, it.sizeValue);
    const n = params.length;
    where.push(`i.size_unit = $${n - 2}`, `i.per_unit < $${n - 1}`, `i.size_value between $${n} * 0.4 and $${n} * 2.5`);
    // stand-in for a brand tier until we have one: skip things priced like a different class of product
    params.push(it.bestPrice);
    where.push(`i.best_price >= $${params.length} * 0.3`);
  } else {
    params.push(it.bestPrice);
    where.push(`i.best_price < $${params.length}`);
  }
  if (budget && it.sizeUnit) {
    params.push(it.sizeUnit);
    where.push(`(i.size_unit = $${params.length} or i.size_unit is null)`);
  }
  const rows = await q(
    `select ${ITEM_COLS} from site_item i join shops s on s.slug = i.best_shop
     where ${where.join(" and ")}
     order by ${NO_IMG}, i.shop_count > 1 desc, i.per_unit asc nulls last, i.best_price asc limit ${limit}`,
    params,
  );
  return rows.map(toItem);
}

export const getTypeCounts = cache(async (): Promise<Record<string, number>> => {
  const rows = await q<{ ptype: string; n: string }>("select ptype, count(*) n from site_item group by 1");
  return Object.fromEntries(rows.map((r) => [r.ptype, Number(r.n)]));
});
