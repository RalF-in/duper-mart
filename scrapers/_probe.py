import re, json, requests, time
UA = "DamKotoBot/0.1 (price comparison; contact via github.com/RalF-in/dam-koto)"
H = {"User-Agent": UA}
def get(u, n=3000000, **kw):
    time.sleep(2)
    try:
        r = requests.get(u, headers=H, timeout=30, allow_redirects=True, **kw)
        return r.status_code, r.url, r.text[:n], r.headers
    except Exception as e:
        return None, u, type(e).__name__ + str(e)[:80], {}
def sec(t): print("\n=====", t)

for name, base in [("yellow", "https://www.yellowclothing.net"), ("sailorbd", "https://sailorbd.com"), ("batabd", "https://www.batabd.com")]:
    sec(name)
    st, u, t, _ = get(base + "/robots.txt"); print("robots", st, u, t[:700])
    tot = sale = 0; types = {}
    for pg in (1, 2, 3):
        st, _, t, _ = get(f"{base}/products.json?limit=250&page={pg}")
        try: ps = json.loads(t)["products"]
        except Exception: print("products.json fail", st, t[:100]); break
        for p in ps:
            tot += 1; types[p["product_type"]] = types.get(p["product_type"], 0) + 1
            for v in p["variants"]:
                if v.get("compare_at_price") and float(v["compare_at_price"]) > float(v["price"]): sale += 1; break
            if tot <= 2: print(p["title"], "|", p["product_type"], p["tags"][:5], [(v["title"], v["price"], v.get("compare_at_price"), v["available"]) for v in p["variants"][:3]])
        if len(ps) < 250: break
    print("products", tot, "with a sale variant", sale, "types", sorted(types.items(), key=lambda x: -x[1])[:15])

sec("kaykraft store api")
st, u, t, h = get("https://www.kaykraft.com/wp-json/wc/store/v1/products?per_page=100&page=1")
print(st, h.get("X-WP-Total"), h.get("X-WP-TotalPages"))
ps = json.loads(t)
onsale = [p for p in ps if p.get("on_sale")]
print("page1", len(ps), "on_sale", len(onsale))
for p in (onsale[:2] or ps[:2]):
    print(p["name"], p["prices"], p["is_in_stock"] if "is_in_stock" in p else "", [c["name"] for c in p["categories"]], p["images"][0]["src"] if p["images"] else "", p["type"])

sec("lereve product pages")
for u in ("https://www.lerevecraze.com/product/alnr14154/", "https://www.lerevecraze.com/product/lsf14051/"):
    st, _, t, _ = get(u); print(u, st, len(t))
    for b in re.findall(r'<script[^>]+ld\+json[^>]*>(.*?)</script>', t, re.S)[:5]: print("  LD:", b[:1500].replace("\n", " "))
    print("  price html:", re.findall(r'<p class="price">.*?</p>', t, re.S)[:2])
st, _, t, _ = get("https://www.lerevecraze.com/product-sitemap.xml")
locs = [l for l in re.findall(r"<loc>([^<]+)</loc>", t) if "/product/" in l]
print("lereve product-sitemap.xml products:", len(locs))
for n in (2, 3, 4, 5, 6): 
    st, _, t, _ = get(f"https://www.lerevecraze.com/product-sitemap{n}.xml"); print(n, st, len(re.findall("<loc>", t)))

sec("content signals robots")
for b in ("https://www.infinitymegamall.com", "https://sailor.com"):
    st, u, t, _ = get(b + "/robots.txt"); print(b, st, t[:1500])
