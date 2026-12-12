import re, json, requests, time
H = {"User-Agent": "DamKotoBot/0.1 (price comparison; contact via github.com/RalF-in/dam-koto)"}
def get(u):
    time.sleep(1.5)
    try:
        r = requests.get(u, headers=H, timeout=30); return r.status_code, r.text
    except Exception as e: return None, str(e)[:80]
def txt(s): return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s)).strip()
st, t = get("https://www.yellowclothing.net/collections/50-off/products.json?limit=250")
ps = json.loads(t)["products"]; print("50-off collection size", len(ps))
for p in ps[:3]:
    st, h = get("https://www.yellowclothing.net/products/" + p["handle"])
    i = h.find('class="price"'); print("\n", p["handle"], "json", p["variants"][0]["price"], p["variants"][0]["compare_at_price"])
    print(" block:", txt(h[i:i+2500])[:400])
    print(" ld:", [b[:500] for b in re.findall(r'<script[^>]+ld\+json[^>]*>(.*?)</script>', h, re.S) if '"offers"' in b][:1])
    print(" other:", re.findall(r'(?:price__sale|price__last|show_saved_price)[^>]*>(.{0,300})', h, re.S)[:2])
st, h = get("https://www.yellowclothing.net/collections/50-off")
print("\ncollection page:", re.findall(r'(?i)[^<>]{0,50}(?:% ?off|save|sale)[^<>]{0,50}', txt(h))[:6])
i = h.find("card-price"); print(txt(h[i:i+1500])[:300])
