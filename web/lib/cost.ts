/** Total cost for one shop: price x quantity + delivery (+ cash-on-delivery fee). Pure, shared by server and client. */
export type Delivery = {
  inside: number;
  outside: number;
  freeOver: number | null;
  cod: boolean;
  codFee: number;
  verified: boolean;
};

export type Offer = {
  listingId: number;
  shop: string;      // slug
  shopName: string;
  url: string;
  price: number;     // today's selling price, taka
  was: number | null;
  inStock: boolean;
  freeShipping: boolean; // the shop marks this product as free delivery
  delivery: Delivery;
};

/** area "shop" = the shop's own price only, no delivery or COD fee (the default: people may buy in store). */
export type Opts = { area: "shop" | "in" | "out"; pay: "cod" | "online"; qty: number };

export type Costed = {
  offer: Offer;
  subtotal: number;
  fee: number;
  codFee: number;
  total: number;
  codUnavailable: boolean;
};

export function costFor(o: Offer, opts: Opts): Costed {
  const subtotal = o.price * opts.qty;
  const d = o.delivery;
  const free = o.freeShipping || (d.freeOver != null && subtotal >= d.freeOver);
  if (opts.area === "shop") return { offer: o, subtotal, fee: 0, codFee: 0, total: subtotal, codUnavailable: false };
  const fee = free ? 0 : opts.area === "in" ? d.inside : d.outside;
  const codFee = opts.pay === "cod" && d.cod ? d.codFee : 0;
  return { offer: o, subtotal, fee, codFee, total: subtotal + fee + codFee, codUnavailable: opts.pay === "cod" && !d.cod };
}

/** Shops ranked by total cost (or by shop price alone when area is "shop"). In-stock first; shops without cash on delivery sink when paying cash. */
export function rankOffers(offers: Offer[], opts: Opts): Costed[] {
  return offers
    .map((o) => costFor(o, opts))
    .sort(
      (a, b) =>
        Number(!a.offer.inStock) - Number(!b.offer.inStock) ||
        Number(a.codUnavailable) - Number(b.codUnavailable) ||
        a.total - b.total ||
        a.offer.listingId - b.offer.listingId,
    );
}

/** The shop closest to its free-delivery threshold, and how much more it needs. */
export function nearestFreeDelivery(offers: Offer[], opts: Opts): { shopName: string; more: number } | null {
  if (opts.area === "shop") return null;
  let best: { shopName: string; more: number } | null = null;
  for (const o of offers) {
    if (o.freeShipping || o.delivery.freeOver == null || !o.inStock) continue;
    const more = o.delivery.freeOver - o.price * opts.qty;
    if (more > 0 && (!best || more < best.more)) best = { shopName: o.shopName, more };
  }
  return best;
}

/** Price per unit: per 100 ml/g for normal sizes, per 1 ml/g for tiny ones (kajal, lipstick), per piece for pcs. */
export function perUnit(price: number, size: number | null, unit: string | null): { value: number; label: string } | null {
  if (!size || size <= 0 || !unit) return null;
  if (unit === "ml" || unit === "g") {
    if (size < 20) return { value: price / size, label: `1 ${unit}` };
    return { value: (price * 100) / size, label: `100 ${unit}` };
  }
  return { value: price / size, label: unit === "pcs" ? "piece" : unit };
}
