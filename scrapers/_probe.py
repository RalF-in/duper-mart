import re, json, requests, time
UA = "DamKotoBot/0.1 (price comparison; contact via github.com/RalF-in/dam-koto)"
H = {"User-Agent": UA}
def get(u, n=600000, **kw):
    time.sleep(2)
    try:
        r = requests.get(u, headers=H, timeout=25, allow_redirects=True, **kw)
        return r.status_code, r.url, r.text[:n]
    except Exception as e:
        return None, u, type(e).__name__ + str(e)[:80]
def sec(t): print("\n=====", t)

sec("yellow products.json: size and sale share")
tot = sale = 0
for pg in (1, 2):
    st, _, t = get(f"https://www.yellowclothing.net/products.json?limit=250&page={pg}")
    try: ps = json.loads(t)["products"]
    except Exception: print("fail", st, t[:100]); break
    for p in ps:
        tot += 1
        v = p["variants"][0]
        if v.get("compare_at_price") and float(v["compare_at_price"]) > float(v["price"]): sale += 1
        if tot <= 3: print(p["title"], p["product_type"], p["tags"][:6], v["price"], v.get("compare_at_price"), p["vendor"])
    print("page", pg, len(ps))
print("total", tot, "on sale", sale)

for name, base in [("lereve", "https://www.lerevecraze.com"), ("kaykraft", "https://www.kaykraft.com"), ("monsoon", "https://monsoonbd.com")]:
    sec(name + " woo store api")
    st, _, t = get(base + "/wp-json/wc/store/v1/products?per_page=3")
    print(st, t[:1200].replace("\n", " "))
    sec(name + " product sitemap")
    st, _, t = get(base + "/product-sitemap.xml")
    locs = re.findall(r"<loc>([^<]+)</loc>", t)
    print(st, len(locs), locs[:4])
    prods = [l for l in locs if "/product/" in l or "/products/" in l]
    if prods:
        st, _, h = get(prods[len(prods)//2])
        print("sample", prods[len(prods)//2], st, len(h))
        for b in re.findall(r'<script[^>]+ld\+json[^>]*>(.*?)</script>', h, re.S)[:4]:
            print("   LD:", b[:900].replace("\n", " "))

sec("aarong")
st, u, t = get("https://www.aarong.com/bgd/robots.txt"); print(st, u, t[:1500])
for p in ("/sitemap.xml", "/bgd/sitemap.xml", "/sitemap_index.xml", "/bgd/sitemap_index.xml"):
    st, u, t = get("https://www.aarong.com" + p); print(p, st, t[:200].replace("\n", " "))
st, u, h = get("https://www.aarong.com/bgd/women/saree")
print("saree list", st, u, len(h), re.findall(r"<title>(.*?)</title>", h, re.S)[:1])
print(re.findall(r'href="(/bgd/[^"]*?)"', h)[:15])
m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', h, re.S)
print("NEXT_DATA", bool(m), (m.group(1)[:600] if m else ""))
for b in re.findall(r'<script[^>]+ld\+json[^>]*>(.*?)</script>', h, re.S)[:3]: print("LD:", b[:600])

sec("ecstasy")
st, u, h = get("https://www.ecstasybd.com/")
print(st, len(h)); print(sorted(set(re.findall(r'href="(https://www\.ecstasybd\.com/[^"#?]*)"', h)))[:40])
for p in ("/sitemap.xml", "/product-sitemap.xml", "/feed", "/wp-json/wc/store/v1/products?per_page=2", "/api/products"):
    st, u, t = get("https://www.ecstasybd.com" + p); print(p, st, t[:150].replace("\n", " "))

sec("other hostnames")
for b in ("https://sailorbd.com", "https://www.sailorbd.com", "http://sailor.com.bd", "https://sailor.com", "https://www.bata.com.bd", "https://batabd.com", "https://www.apexfootwear.com.bd", "https://www.aarong.com/bgd", "https://www.infinitymegamall.com", "https://kayakraft.com"):
    st, u, t = get(b + "/robots.txt"); print(b, st, u, t[:120].replace("\n", " "))
