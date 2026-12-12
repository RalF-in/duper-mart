import re, json, requests, time
H = {"User-Agent": "DamKotoBot/0.1 (price comparison; contact via github.com/RalF-in/dam-koto)"}
def get(u):
    time.sleep(1.5)
    try:
        r = requests.get(u, headers=H, timeout=30); return r.status_code, r.text
    except Exception as e: return None, str(e)[:80]
def sec(t): print("\n=====", t)
sec("kaykraft sale page")
st, t = get("https://www.kaykraft.com/product-category/sale/")
items = re.findall(r'<li class="[^"]*product[^"]*".*?</li>', t, re.S)
print(len(items))
n = 0
for it in items:
    if "<del" in it:
        link = re.findall(r'href="(https://www\.kaykraft\.com/product/[^"]+)"', it)[:1]
        print("ITEM", link, re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", it))[:200])
        n += 1
        if n >= 3: break
        slug = link[0].rstrip("/").split("/")[-1] if link else None
        if slug:
            st2, t2 = get(f"https://www.kaykraft.com/wp-json/wc/store/v1/products?slug={slug}")
            try:
                p = json.loads(t2)[0]; print("   API", p["type"], p["on_sale"], p["prices"]["price"], p["prices"]["regular_price"], p["prices"]["sale_price"], p["prices"]["price_range"], p.get("price_html","")[:200])
            except Exception: print("   API fail", st2, t2[:150])
sec("yellow 50-off")
st, t = get("https://www.yellowclothing.net/collections/50-off/products.json?limit=3")
try:
    ps = json.loads(t)["products"]; print(len(ps), [(p["title"], p["variants"][0]["price"], p["variants"][0]["compare_at_price"], p["handle"]) for p in ps])
    for p in ps[:2]:
        st, h = get("https://www.yellowclothing.net/products/" + p["handle"])
        print(p["handle"], st, re.findall(r"<s[ >][^<]*(?:<[^/][^>]*>[^<]*)*</s>", h)[:2], re.findall(r'class="[^"]*price[^"]*"[^>]*>[^<]{0,80}', h)[:6], re.findall(r"(?i)[^<>]{0,60}% ?off[^<>]{0,40}", h)[:4])
except Exception: print(st, t[:200])
sec("yellow js of a product")
st, t = get("https://www.yellowclothing.net/collections/50-off/products.json?limit=1")
try:
    h = json.loads(t)["products"][0]["handle"]
    st, t = get(f"https://www.yellowclothing.net/products/{h}.js"); j = json.loads(t); print(j["price"], j.get("compare_at_price"), j.get("tags"))
except Exception: print("x")
sec("yellow whole-site compare count via collections/all pages")
tot = cmp_ = 0
for pg in range(1, 8):
    st, t = get(f"https://www.yellowclothing.net/products.json?limit=250&page={pg}")
    try: ps = json.loads(t)["products"]
    except Exception: break
    for p in ps:
        tot += 1; cmp_ += any(v.get("compare_at_price") for v in p["variants"])
    if len(ps) < 250: break
print("yellow total", tot, "with compare_at", cmp_)
