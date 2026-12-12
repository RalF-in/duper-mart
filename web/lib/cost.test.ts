import { test } from "node:test";
import assert from "node:assert/strict";
import { rankOffers, nearestFreeDelivery, perUnit, type Offer } from "./cost.ts";

const d = (inside: number, outside: number, freeOver: number | null = null, cod = true) =>
  ({ inside, outside, freeOver, cod, codFee: 0, verified: false });
const offer = (shop: string, price: number, delivery = d(60, 120), extra: Partial<Offer> = {}): Offer =>
  ({ listingId: price, shop, shopName: shop, url: "", price, was: null, inStock: true, freeShipping: false, delivery, ...extra });

test("ranks by total including delivery, not by sticker price", () => {
  const r = rankOffers([offer("a", 1000, d(150, 200)), offer("b", 1050, d(60, 120))], { area: "in", pay: "cod", qty: 1 });
  assert.deepEqual(r.map((x) => [x.offer.shop, x.total]), [["b", 1110], ["a", 1150]]);
});
test("free delivery threshold and quantity", () => {
  const r = rankOffers([offer("a", 800, d(60, 120, 1500))], { area: "out", pay: "cod", qty: 2 });
  assert.equal(r[0].fee, 0);
  assert.equal(r[0].total, 1600);
  assert.deepEqual(nearestFreeDelivery([offer("a", 800, d(60, 120, 1500))], { area: "in", pay: "cod", qty: 1 }), { shopName: "a", more: 700 });
});
test("out of stock and no-COD shops sink", () => {
  const r = rankOffers(
    [offer("a", 100, d(60, 120), { inStock: false }), offer("b", 500, d(60, 120, null, false)), offer("c", 900)],
    { area: "in", pay: "cod", qty: 1 },
  );
  assert.deepEqual(r.map((x) => x.offer.shop), ["c", "b", "a"]);
});
test("price per unit", () => {
  assert.deepEqual(perUnit(1450, 250, "ml"), { value: 580, label: "100 ml" });
  assert.deepEqual(perUnit(450, 0.35, "g")?.label, "1 g");
  assert.deepEqual(perUnit(220, 16, "pcs"), { value: 13.75, label: "piece" });
  assert.equal(perUnit(100, null, null), null);
});
test("shop price mode ignores delivery and COD", () => {
  const r = rankOffers([offer("a", 1000, d(150, 200)), offer("b", 1050, d(60, 120))], { area: "shop", pay: "cod", qty: 1 });
  assert.deepEqual(r.map((x) => [x.offer.shop, x.total, x.fee]), [["a", 1000, 0], ["b", 1050, 0]]);
  assert.equal(nearestFreeDelivery([offer("a", 800, d(60, 120, 1500))], { area: "shop", pay: "cod", qty: 1 }), null);
});
