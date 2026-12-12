import re, json, requests, time
H = {"User-Agent": "DamKotoBot/0.1 (price comparison; contact via github.com/RalF-in/dam-koto)"}
def get(u):
    time.sleep(1.5)
    try:
        r = requests.get(u, headers=H, timeout=30); return r.status_code, r.text
    except Exception as e: return None, str(e)[:80]
def sec(t): print("\n=====", t)
sec("bata page")
for u in ("https://www.batabd.com/products/adidas-alphaboost-v2-international-sports-sneaker", "https://www.batabd.com/products/floatz-watson-sandal-for-kids"):
    st, t = get(u + ".js"); 
    try: j = json.loads(t); print(u, "JS price", j["price"], "compare", j.get("compare_at_price"), [(v["price"], v.get("compare_at_price")) for v in j["variants"][:2]])
    except Exception: print(u, st, t[:100])
    st, t = get(u)
    print("html", st, len(t))
    for pat in (r'(?:price|compare)[^<>]{0,40}(?:sale|compare|was|regular)[^<>]{0,80}', r'<s[^>]*>.{0,80}</s>', r'<del[^>]*>.{0,80}</del>', r'Save[^<]{0,40}', r'\d+% ?off', r'itemprop="price"[^>]*', r'"price":\s*"?\d+'):
        print("  ", pat[:30], re.findall(pat, t, re.S)[:4])
    i = t.find("Tk"); print("  Tk ctx:", re.sub(r"\s+", " ", t[max(0, i-200):i+300]) if i >= 0 else "none")
sec("bata collection sale")
st, t = get("https://www.batabd.com/collections/sale/products.json?limit=3"); print(st, t[:200])
st, t = get("https://www.batabd.com/collections.json?limit=50"); 
try: print([c["handle"] for c in json.loads(t)["collections"]])
except Exception: print(st, t[:100])
sec("kaykraft sale markup")
st, t = get("https://www.kaykraft.com/wp-json/wc/store/v1/products?per_page=100&orderby=popularity&on_sale=true"); 
try: print("on_sale filter:", len(json.loads(t)), [ (p["name"], p["prices"]["price"], p["prices"]["regular_price"]) for p in json.loads(t)[:3]])
except Exception: print(st, t[:100])
st, t = get("https://www.kaykraft.com/product-category/sale/"); print("sale cat", st, len(t), re.findall(r"<del[^>]*>.{0,100}", t, re.S)[:3], re.findall(r'class="onsale[^>]*>[^<]*', t)[:3])
st, t = get("https://www.kaykraft.com/shop/"); print("shop", st, re.findall(r"<del[^>]*>.{0,100}", t, re.S)[:3], re.findall(r'onsale[^>]*>[^<]*', t)[:3])
sec("yellow sale")
for u in ("https://www.yellowclothing.net/collections/sale/products.json?limit=5", "https://www.yellowclothing.net/collections/all/products.json?limit=250&page=1"):
    st, t = get(u)
    try:
        ps = json.loads(t)["products"]; print(u, len(ps), sum(1 for p in ps for v in p["variants"] if v.get("compare_at_price")))
    except Exception: print(u, st, t[:100])
st, t = get("https://www.yellowclothing.net/collections.json?limit=60")
try: print([c["handle"] for c in json.loads(t)["collections"]])
except Exception: print(st)
st, t = get("https://www.yellowclothing.net/"); print("home sale words:", re.findall(r"(?i)[^<>]{0,40}(?:sale|% off|discount)[^<>]{0,40}", t)[:8])
