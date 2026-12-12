import re, json, requests
UA = "DamKotoBot/0.1 (price comparison; contact via github.com/RalF-in/dam-koto)"
H = {"User-Agent": UA}
C = {
 "aarong": ["https://www.aarong.com"],
 "yellow": ["https://www.yellowclothing.net", "https://yellowclothing.net"],
 "ecstasy": ["https://www.ecstasybd.com", "https://ecstasybd.com"],
 "sailor": ["https://sailor.com.bd", "https://www.sailor.com.bd"],
 "lereve": ["https://www.lerevecraze.com", "https://lerevecraze.com", "https://lereve.com.bd"],
 "kaykraft": ["https://www.kaykraft.com.bd", "https://kaykraft.com.bd", "https://kaykraft.com"],
 "richman": ["https://www.richmanbd.com", "https://richman.com.bd", "https://richmanbd.com"],
 "infinity": ["https://www.infinitymegamallbd.com", "https://infinitylifestyle.com.bd"],
 "catseye": ["https://www.catseyefashions.com", "https://catseye.com.bd", "https://catseyebd.com"],
 "bata": ["https://www.bata.com.bd", "https://bata.com.bd"],
 "apex": ["https://www.apextrendy.com", "https://apexfootwearbd.com", "https://www.apexfootwearbd.com"],
 "westecs": ["https://westecs.com", "https://www.westecs.com"],
 "ladybird": ["https://www.ladybirdbd.com"],
 "monsoon": ["https://www.monsoonbd.com"],
 "tangail": ["https://www.tangailsareekuthir.com", "https://tangailsareekuthir.com"],
 "kumarika": ["https://www.kumarika.com", "https://kumarika.com"],
}
def get(u, n=400000):
    try:
        r = requests.get(u, headers=H, timeout=25, allow_redirects=True)
        return r.status_code, r.url, r.text[:n]
    except Exception as e:
        return None, u, type(e).__name__ + str(e)[:60]
for name, bases in C.items():
    for b in bases:
        st, url, txt = get(b + "/robots.txt")
        if st is None:
            print(f"== {name} {b}: UNREACHABLE {txt}"); continue
        print(f"== {name} {b}: robots {st} -> {url}")
        if st == 200 and "disallow" in txt.lower():
            lines = [l.strip() for l in txt.splitlines() if re.match(r"(?i)(user-agent|disallow|sitemap|crawl-delay)", l.strip())]
            print("   robots:", " | ".join(lines[:25])[:900])
        st2, _, t2 = get(b + "/products.json?limit=2")
        try:
            p = json.loads(t2)["products"][0]
            print("   SHOPIFY ok;", p["title"], [(v["price"], v.get("compare_at_price")) for v in p["variants"][:3]], p.get("product_type"), p.get("vendor"))
        except Exception:
            print("   products.json", st2, t2[:80].replace("\n", " "))
        st3, _, t3 = get(b + "/sitemap.xml")
        print("   sitemap", st3, re.findall(r"<loc>([^<]+)</loc>", t3)[:6] if st3 == 200 else "")
        st4, _, t4 = get(b + "/")
        lo = t4.lower()
        print("   home", st4, re.findall(r"<title>(.*?)</title>", t4, re.S)[:1], [k for k in ("cloudflare", "woocommerce", "magento", "shopify", "_next/") if k in lo])
        break
