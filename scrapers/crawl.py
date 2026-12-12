"""Crawl one shop into Postgres. Skips listings seen recently, stops at the time budget.
Usage: python scrapers/crawl.py <shajgoj|beautybooth> [--limit N] [--budget-minutes M]"""
import argparse, sys, time
import common
import db, shajgoj, beautybooth, pixie, koreanshop, rupchorcha, arogga, shwapno, yellow, bata, kaykraft, lereve

MODS = {"shajgoj": shajgoj, "beautybooth": beautybooth, "pixie": pixie, "koreanshop": koreanshop, "rupchorcha": rupchorcha, "arogga": arogga, "shwapno": shwapno,
        "yellow": yellow, "bata": bata, "kaykraft": kaykraft, "lereve": lereve}

ap = argparse.ArgumentParser()
ap.add_argument("shop", choices=MODS)
ap.add_argument("--limit", type=int, default=0)
ap.add_argument("--budget-minutes", type=float, default=300)
ap.add_argument("--delay", type=float, default=1.0)
ap.add_argument("--fresh-hours", type=float, default=20, help="skip pages fetched this recently (0 = refetch all)")
a = ap.parse_args()
common.DELAY = a.delay

mod = MODS[a.shop]
conn = db.connect()
db.migrate(conn)
sid = db.shop_id(conn, a.shop)
urls = mod.product_urls()
done = db.fresh_urls(conn, sid, a.fresh_hours) if a.fresh_hours > 0 else set()
todo = [u for u in urls if u not in done]
if a.limit:
    todo = todo[: a.limit]
print(f"{a.shop}: {len(urls)} in sitemap, {len(done)} fresh, {len(todo)} to fetch", flush=True)

start, ok, bad = time.time(), 0, 0
for i, u in enumerate(todo):
    if time.time() - start > a.budget_minutes * 60:
        print("time budget reached", flush=True)
        break
    try:
        db.save(conn, sid, mod.parse(u, getattr(mod, "load", common.fetch)(u)))
        ok += 1
    except Exception as e:
        bad += 1
        print("FAIL", u, str(e)[:100], flush=True)
    if (i + 1) % 200 == 0:
        print(f"progress {i+1}/{len(todo)} ok={ok} fail={bad}", flush=True)
print(f"SUMMARY shop={a.shop} ok={ok} fail={bad} remaining={len(todo) - ok - bad}")
n = conn.execute("select count(*) from listings where shop_id=%s", (sid,)).fetchone()[0]
print(f"listings in db for {a.shop}: {n}")
sys.exit(0 if ok or not todo else 1)
