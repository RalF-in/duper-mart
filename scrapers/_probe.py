import re, json, requests, time
UA = "DamKotoBot/0.1 (price comparison; contact via github.com/RalF-in/dam-koto)"
H = {"User-Agent": UA}
def get(u, n=3000000):
    time.sleep(1.5)
    try:
        r = requests.get(u, headers=H, timeout=30); return r.status_code, r.text[:n], r.headers
    except Exception as e: return None, str(e)[:80], {}
B = "https://www.lerevecraze.com"
for p in ("/wp-json/wc/store/products?per_page=2", "/wp-json/wc/store/v1/products?per_page=2", "/wp-json/wc/store/v1/products/572382", "/wp-json/lrv/v1", "/product/lsf14051/"):
    st, t, h = get(B + p); print(p, st, h.get("X-WP-Total") if h else "", t[:600].replace("\n", " "))
st, t, _ = get(B + "/product/lsf14051/")
for b in re.findall(r'<script[^>]+ld\+json[^>]*>(.*?)</script>', t, re.S): print("LD:", b[:1200])
i = t.find('class="price"'); print("PRICEBLOCKS", [m[:200] for m in re.findall(r'<div class="price">.*?</div>', t, re.S)[:6]])
# a product on sale? scan 30 product pages for del/ins
st, x, _ = get(B + "/product-sitemap.xml")
urls = [l for l in re.findall(r"<loc>([^<]+)</loc>", x) if "/product/" in l][::33][:30]
for u in urls:
    st, t, _ = get(u)
    m = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
    pr = re.findall(r'<(?:del|ins|s)[^>]*>.*?</(?:del|ins|s)>', t[t.find('<main'):][:60000], re.S)[:2]
    amounts = re.findall(r'class="amount">([^<]+)<', t)[:3]
    print(u.split('/')[-2], st, amounts, pr[:1])
