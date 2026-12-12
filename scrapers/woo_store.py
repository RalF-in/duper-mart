"""Generic WooCommerce shop through its public Store API (/wp-json/wc/store/...), no page is fetched.
Prices come as integers in the currency's minor unit (Kay Kraft: 245000 = ৳2,450; Le Reve: whole taka).
Variations are listed as separate rows with a parent id; we keep only parent products."""
import html, json, re
from common import fetch, to_taka, excerpt, new_record


class WooStore:
    def __init__(self, slug, base, brand, ns="wc/store/v1", category="clothing", extra=None, max_pages=700):
        self.slug, self.base, self.brand, self.ns = slug, base.rstrip("/"), brand, ns
        self.category, self.extra, self.max_pages, self.cache = category, extra or {}, max_pages, {}

    def product_urls(self, limit=None):
        for page in range(1, self.max_pages + 1):
            batch = json.loads(fetch(f"{self.base}/wp-json/{self.ns}/products?per_page=100&page={page}"))
            for p in batch:
                if not p.get("parent") and p.get("type") != "variation" and p.get("permalink"):
                    self.cache[p["permalink"]] = json.dumps(p)
            if len(batch) < 100 or (limit and len(self.cache) >= limit):
                break
        urls = list(self.cache)
        return urls[:limit] if limit else urls

    def load(self, url):
        return self.cache[url]

    @staticmethod
    def money(prices, key):
        v = prices.get(key)
        if v in (None, ""):
            return None
        return to_taka(float(v) / 10 ** int(prices.get("currency_minor_unit", 0)))

    @staticmethod
    def shown(fragment):
        """First taka amount in a price_html fragment, e.g. '৳ 2,050.00'."""
        m = re.search(r"\d[\d,]*(?:\.\d+)?", html.unescape(re.sub(r"<[^>]+>", " ", fragment)))
        return to_taka(m.group(0)) if m else None

    def parse(self, url, text):
        p = json.loads(text)
        pr = p.get("prices") or {}
        price = self.money(pr, "price")
        if not price and pr.get("price_range"):
            price = self.money(pr["price_range"], "min_amount")
        if not price:
            raise ValueError("no price")
        regular = self.money(pr, "regular_price")      # the price without the shop's current sale
        # Variable products: the Store API keeps the parent's list price, but price_html carries the live
        # "<del>old</del><ins>new</ins>" pair the shop shows (Kay Kraft's 50% sales are only there).
        m = re.search(r"<del[^>]*>(.*?)</del>.*?<ins[^>]*>(.*?)</ins>", p.get("price_html") or "", re.S)
        if m:
            old, new = (self.shown(m.group(1)), self.shown(m.group(2)))
            if old and new and new < old:
                regular, price = old, new
        rec = new_record(self.slug, url)
        rec["category"] = self.category
        rec["title"] = html.unescape(p["name"]).strip()
        rec["sku"] = p.get("sku") or str(p["id"])
        rec["brand"] = self.brand
        rec["category_path"] = [html.unescape(c["name"]) for c in p.get("categories", [])]
        imgs = p.get("images") or []
        rec["image_url"] = imgs[0]["src"] if imgs else None
        rec["description_excerpt"] = excerpt(html.unescape(p.get("short_description") or p.get("description") or ""))
        rec["regular_price"] = regular if regular and regular > price else price
        rec["sale_price"] = price
        rec["in_stock"] = bool(p.get("is_in_stock", True))
        rec["attributes"] = {"type": p.get("type"), "on_sale": p.get("on_sale"), **self.extra}
        rec["raw"] = {"woo": {k: p.get(k) for k in ("id", "name", "sku", "type", "permalink", "on_sale", "is_in_stock")}}
        return rec
