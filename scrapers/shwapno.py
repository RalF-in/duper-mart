"""Shwapno (shwapno.com): a grocery chain. robots.txt blocks any URL with '?', so only plain product pages are fetched.
The product sitemaps (about 14,000 URLs, mostly food) are cut down to likely beauty items by words in the URL slug; parse()
then confirms the page's first breadcrumb is 'Beauty & Health' and rejects anything else. Product data is the schema.org Product
inside the Next.js page payload."""
import json, re
from common import fetch, sitemap_locs, to_taka, excerpt, new_record

BASE = "https://www.shwapno.com"
KW = re.compile(r"shampoo|conditioner|hair|face|skin|cream|lotion|serum|lip|makeup|mascara|foundation|sunscreen|sun-|"
                r"body-wash|shower|soap|cleanser|toner|perfume|deodorant|nail|kajal|beauty|moistur|scrub|mask|"
                r"vaseline|nivea|dove|ponds|garnier|loreal|himalaya|lakme|revlon|maybelline|oil|talc|wax|shav|razor")


def product_urls(limit=None):
    idx = [u for u in sitemap_locs(fetch(BASE + "/sitemap-products.xml")) if u.endswith(".xml")]
    urls = []
    for s in idx:
        urls += [u for u in sitemap_locs(fetch(s)) if KW.search(u.rsplit("/", 1)[-1])]
    return urls[:limit] if limit else urls


def _flight(html):
    return "".join(re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html, re.S)).replace('\\"', '"')


def _ld(text, typ):
    i = text.find('{"@context":"https://schema.org","@type":"%s"' % typ)
    if i < 0:
        return None
    try:
        return json.JSONDecoder().raw_decode(text[i:])[0]
    except json.JSONDecodeError:
        return None


def parse(url, html):
    f = _flight(html)
    p, bc = _ld(f, "Product"), _ld(f, "BreadcrumbList")
    if not p:
        raise ValueError("no Product data")
    crumbs = [c.get("name", "") for c in (bc or {}).get("itemListElement", [])]
    if not crumbs or not crumbs[0].startswith("Beauty"):
        raise ValueError("not a beauty item")
    offer = p.get("offers") or {}
    # the price object may start with oldPrice/oldPriceValue when discounted, so read keys, not their order
    blk = re.search(r'"price":\{[^{}]*"priceValue":[^{}]*\}', f)
    val = lambda k: (lambda m: to_taka(m.group(1)) if m else None)(re.search(r'"%s":(\d+(?:\.\d+)?)' % k, blk.group(0))) if blk else None
    price = val("priceValue") or to_taka(offer.get("price"))
    if not price:
        raise ValueError("no price")
    old = val("oldPriceValue")
    disc = (old - price) if old and old > price else (val("discountAmountValue") or 0)
    rec = new_record("shwapno", url)
    name = re.sub(r"^Shop\s+|\s+at Shwapno\.com$", "", (p.get("name") or "").strip())
    rec["title"] = name
    rec["sku"] = p.get("sku")
    rec["brand"] = (p.get("brand") or p.get("manufacturer") or "").strip() or (name.split()[0] if name else None)
    rec["category_path"] = [c for c in crumbs[1:] if c]
    img = p.get("image")
    rec["image_url"] = None if not img or "default-product" in img else img  # Shwapno's "no photo" picture
    rec["description_excerpt"] = None
    rec["sale_price"] = price
    rec["regular_price"] = price + disc if disc and disc > 0 else price
    rec["in_stock"] = "InStock" in str(offer.get("availability", ""))
    rec["attributes"] = {}
    rec["raw"] = {"shwapno": {"sku": p.get("sku"), "crumbs": crumbs, "discount": disc}}
    if not name:
        raise ValueError("no title")
    return rec
