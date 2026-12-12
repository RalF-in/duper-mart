import re, json, requests, time
UA = "DamKotoBot/0.1 (price comparison; contact via github.com/RalF-in/dam-koto)"
H = {"User-Agent": UA}
def get(u, n=3000000, **kw):
    time.sleep(1.5)
    try:
        r = requests.get(u, headers=H, timeout=30, allow_redirects=True, **kw)
        return r.status_code, r.url, r.text[:n], r.headers
    except Exception as e:
        return None, u, type(e).__name__ + str(e)[:80], {}
def sec(t): print("\n=====", t)

sec("batabd identity")
st, u, t, _ = get("https://www.batabd.com/")
print(st, re.findall(r"<title>(.*?)</title>", t, re.S)[:1], re.findall(r'<meta[^>]+(?:description|og:site_name)[^>]+>', t)[:3])
print([x for x in re.findall(r'href="([^"]*)"', t) if any(k in x for k in ("bata.com", "facebook", "instagram", "about", "contact"))][:10])
print(re.findall(r"(?i)(bata[^<]{0,80}(?:bangladesh|limited|ltd)[^<]{0,60})", t)[:4])

sec("kaykraft sale and variable")
tot = osale = 0; ex = []
for pg in range(1, 12):
    st, _, t, _ = get(f"https://www.kaykraft.com/wp-json/wc/store/v1/products?per_page=100&page={pg}")
    try: ps = json.loads(t)
    except Exception: print("fail", pg, st, t[:80]); continue
    for p in ps:
        tot += 1
        pr = p["prices"]
        if p.get("on_sale") or pr["sale_price"] != pr["regular_price"]:
            osale += 1
            if len(ex) < 3: ex.append((p["name"], pr["price"], pr["regular_price"], pr["sale_price"], p["on_sale"], p["permalink"]))
        if p["type"] == "variable" and len(ex) < 5: ex.append(("VAR", p["name"], pr["price"], pr["price_range"], p["is_in_stock"]))
print("total", tot, "sale", osale); [print(e) for e in ex]

sec("lereve product page data")
st, _, t, _ = get("https://www.lerevecraze.com/product/lsf14051/")
print(st, len(t), re.findall(r"<title>(.*?)</title>", t, re.S)[:1])
for k in ("regular_price", "sale_price", '"price"', "product:price", "og:price", "priceCurrency", "woocommerce-Price", "BDT", "৳"):
    i = t.find(k); print(k, i, t[max(0, i-150):i+200].replace("\n", " ") if i >= 0 else "")
print("scripts ld+json:", len(re.findall("ld\\+json", t)))
sec("lereve api")
for p in ("/wp-json/wp/v2/product?per_page=2", "/wp-json/", "/wp-json/wc/v3/products", "/?wc-ajax=get_refreshed_fragments"):
    st, _, t, _ = get("https://www.lerevecraze.com" + p); print(p, st, t[:250].replace("\n", " "))

sec("aarong")
st, _, t, _ = get("https://www.aarong.com/bgd/sitemap.xml")
locs = re.findall(r"<loc>([^<]+)</loc>", t); print(st, len(locs), locs[:8])
subs = [l for l in locs if l.endswith(".xml")]; print("subs", subs[:5])
prods = [l for l in locs if re.search(r"\.html$|/product", l)]; print("prod-like", len(prods), prods[:3])
tgt = (prods or [l for l in locs if l.count("/") > 5])[:1]
if tgt:
    u = tgt[0].replace("https://https://", "https://")
    st, _, t, _ = get(u); print(u, st, len(t))
    for b in re.findall(r'<script[^>]+ld\+json[^>]*>(.*?)</script>', t, re.S)[:3]: print("LD:", b[:1200])
    for k in ("regular_price", "special_price", "final_price", '"price"', "priceCurrency"):
        i = t.find(k); print(k, i, t[max(0, i-100):i+200].replace("\n", " ") if i >= 0 else "")
