"""Generic Shopify shop via the public /products.json feed (same approach as Pixie La Bella).
One request returns up to 250 products, so no product page is fetched. A shop module is three lines:
    feed = ShopifyFeed("slug", "https://example.com"); product_urls, load, parse = feed.product_urls, feed.load, feed.parse"""
import json
from common import fetch, to_taka, excerpt, new_record
from pixie import brand_from


class ShopifyFeed:
    def __init__(self, slug, base, keep=None, brand=None, category="cosmetics"):
        """brand: optional function(product dict) -> brand, for shops whose products all carry the shop's own brand."""
        self.slug, self.base, self.keep, self.cache = slug, base.rstrip("/"), keep, {}
        self.brand, self.category = brand, category

    def product_urls(self, limit=None):
        page = 1
        while True:
            batch = json.loads(fetch(f"{self.base}/products.json?limit=250&page={page}"))["products"]
            for p in batch:
                if self.keep is None or self.keep(p):
                    self.cache[f"{self.base}/products/{p['handle']}"] = json.dumps(p)
            if len(batch) < 250 or (limit and len(self.cache) >= limit):
                break
            page += 1
        urls = list(self.cache)
        return urls[:limit] if limit else urls

    def load(self, url):
        return self.cache[url]

    def parse(self, url, text):
        p = json.loads(text)
        vs = p.get("variants") or []
        if not vs:
            raise ValueError("no variants")
        avail = [v for v in vs if v.get("available")]
        rep = min(avail or vs, key=lambda v: float(v["price"]))
        price, cmp_ = to_taka(rep["price"]), to_taka(rep.get("compare_at_price"))
        if not price:
            raise ValueError("no price")
        rec = new_record(self.slug, url)
        rec["title"] = p["title"].strip()
        rec["sku"] = str(p["id"])
        vendor = (p.get("vendor") or "").strip()
        rec["brand"] = brand_from(rec["title"], p.get("tags") or [])
        if vendor and vendor.lower() in rec["title"].lower()[: len(vendor) + 2]:
            rec["brand"] = vendor
        if self.brand:
            rec["brand"] = self.brand(p)
        rec["category"] = self.category
        ptype = p.get("product_type") or ""
        rec["category_path"] = [ptype] if ptype else []
        imgs = p.get("images") or []
        rec["image_url"] = imgs[0]["src"] if imgs else None
        rec["description_excerpt"] = excerpt(p.get("body_html"))
        rec["regular_price"] = cmp_ if cmp_ and cmp_ > price else price
        rec["sale_price"] = price
        rec["in_stock"] = bool(avail)
        rec["attributes"] = {"tags": p.get("tags"), "vendor": vendor, "updated_at": p.get("updated_at"),
                             "variants": [{"title": v["title"], "price": to_taka(v["price"]),
                                           "compare_at": to_taka(v.get("compare_at_price")),
                                           "available": v.get("available")} for v in vs][:60]}
        rec["raw"] = {"shopify": {k: p.get(k) for k in ("id", "handle", "title", "vendor", "product_type", "tags", "updated_at")}}
        return rec
