import os, random, requests, psycopg
from collections import Counter
c = psycopg.connect(os.environ["DATABASE_URL"])
rows = c.execute("""select shop_slug, image_url from (select shop_slug, image_url, row_number() over (partition by shop_slug order by random()) r
  from site_listing where image_url is not null) x where r <= 25""").fetchall()
UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Mobile Safari/537.36"
stats = {}
for shop, u in rows:
    try:
        r = requests.get(u, headers={"User-Agent": UA, "Accept": "image/avif,image/webp,image/*,*/*", "Referer": "https://dam-koto.dam-koto-bd.workers.dev/"}, timeout=20)
        k = f"{r.status_code} {r.headers.get('content-type','?').split(';')[0]} {'small' if len(r.content) < 2000 else 'ok'}"
    except Exception as e:
        k = "ERR " + type(e).__name__
    stats.setdefault(shop, Counter())[k] += 1
    if not k.startswith("200 image") or "small" in k:
        print("BAD", shop, k, u[:140])
for s, v in sorted(stats.items()):
    print(s, dict(v))
