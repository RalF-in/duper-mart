"""Match the same product across shops. Run after a crawl.
Steps: (1) fill size, brand and clean-title columns, (2) pair listings of two shops by brand,
name similarity and guards (same numbers, same size, same pack), (3) store pairs, auto-accept the safest.
Usage: python scrapers/match.py [shopA shopB]"""
import sys
from collections import defaultdict
from rapidfuzz import fuzz, process
import db
from normalize import parse_size, pack_count, clean_title, number_tokens, norm_brand

AUTO, REVIEW = 93, 80

# Spelling variants, so "moisturising" and "moisturizer" compare equal.
SPELL = {"moisturising": "moisturizing", "moisturiser": "moisturizer", "reparing": "repairing", "nomal": "normal",
         "colour": "color", "lipcolour": "lipcolor", "matt": "matte", "johnsons": "johnson", "lipliner": "lip liner"}
# Words that do not change which product it is.
FILLER = {"variant", "usa", "poland", "facial", "face", "hair", "body", "the"}
# Shade and colour names. If each title has a different one, they are different products.
# Words that mark a variant. If only one title has one, a person must decide.
DISTINCT = {"mini", "travel", "refill", "low", "oily", "dry", "sensitive", "kit", "set", "combo", "pack", "sachet", "jar",
            "tube", "men", "women", "unscented", "scented", "light", "dark", "mild", "intense", "extra", "plus"}
SHADES = set("""honey nude sand golden shell porcelain almond acron peach fair butterscotch buttercream pecan hazelnut
henna rio paris milano monaco vienna york purple pink rose rice aloe blue black brown red ivory beige""".split())


def canon(title_clean):
    out = []
    for w in title_clean.split():
        out += SPELL.get(w, w).split()
    return out


def fill_normalized(conn):
    rows = conn.execute("select id,title,brand,attributes from listings where title_clean is null").fetchall()
    for batch_start in range(0, len(rows), 500):
        params = []
        for id_, title, brand, attrs in rows[batch_start:batch_start + 500]:
            val, unit = parse_size(title)
            if val is None and isinstance(attrs, dict) and attrs.get("size"):
                val, unit = parse_size(str(attrs["size"]))
            params.append((val, unit, pack_count(title), norm_brand(brand), clean_title(title, brand), id_))
        with conn.cursor() as cur:
            cur.executemany("update listings set size_value=%s,size_unit=%s,pack_count=%s,brand_norm=%s,title_clean=%s where id=%s", params)
    print(f"normalized {len(rows)} listings")


def same_size(a, b):
    if a["size_value"] is None or b["size_value"] is None:
        return True            # unknown size: let a human decide
    if a["size_unit"] != b["size_unit"]:
        return False
    x, y = float(a["size_value"]), float(b["size_value"])
    return abs(x - y) <= 0.01 * max(x, y)


def load(conn, slug):
    cur = conn.execute("""select l.id,l.title,l.brand_norm,l.title_clean,l.size_value,l.size_unit,l.pack_count
                          from listings l join shops s on s.id=l.shop_id where s.slug=%s and l.title_clean is not null
                          and l.category_id=(select id from categories where slug='cosmetics')""", (slug,))   # clothing is browsed within a shop, not matched across shops
    cols = [c.name for c in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def pair(conn, slug_a, slug_b):
    A, B = load(conn, slug_a), load(conn, slug_b)
    by_brand = defaultdict(list)
    for a in A:
        if a["brand_norm"]:
            by_brand[a["brand_norm"]].append(a)
    best_for_a = {}          # a.id -> (score, b.id) best partner among b
    best_for_b = {}          # b.id -> (score, a.id)
    found = []               # (a, b, score, guards_ok)
    for b in B:
        pool = by_brand.get(b["brand_norm"], [])
        if not pool:
            continue
        cb = canon(b["title_clean"])
        for _, score, idx in process.extract(" ".join(sorted(cb)), [" ".join(sorted(canon(a["title_clean"]))) for a in pool], scorer=fuzz.ratio, limit=4):
            a = pool[idx]
            ca = canon(a["title_clean"])
            ua, ub = set(ca) - set(cb), set(cb) - set(ca)
            if ua <= FILLER and ub <= FILLER:
                score = max(score, 95)                      # only filler words differ
            elif ua & SHADES and ub & SHADES:
                continue                                    # different shades: different products
            if score < REVIEW:
                continue
            ok = number_tokens(a["title_clean"]) == number_tokens(b["title_clean"]) and same_size(a, b) and a["pack_count"] == b["pack_count"]
            if ok:
                exact = a["size_value"] is not None and b["size_value"] is not None
                rank = score + (2 if exact else 0)          # an exact known size wins ties
                found.append((a, b, score, bool((ua | ub) & DISTINCT)))
                if rank > best_for_a.get(a["id"], (0, 0))[0]:
                    best_for_a[a["id"]] = (rank, b["id"])
                if rank > best_for_b.get(b["id"], (0, 0))[0]:
                    best_for_b[b["id"]] = (rank, a["id"])
    stats = {"auto": 0, "review": 0}
    samples = {"auto": [], "review": []}
    conn.execute("""delete from match_candidates where status in ('auto','review')
                    and listing_a in (select id from listings where shop_id=(select id from shops where slug=%s))
                    and listing_b in (select id from listings where shop_id=(select id from shops where slug=%s))""", (slug_a, slug_b))
    risky_ids = set()
    for a, b, score, risky in found:
        mutual = best_for_a[a["id"]][1] == b["id"] and best_for_b[b["id"]][1] == a["id"]
        status = "auto" if (score >= AUTO and mutual and not risky) else "review"
        if risky:
            risky_ids |= {a["id"], b["id"]}
        conn.execute("insert into match_candidates(listing_a,listing_b,score,status) values (%s,%s,%s,%s) on conflict do nothing", (a["id"], b["id"], score, status))
        stats[status] += 1
        if len(samples[status]) < 20 and len(samples[status]) * 7 <= stats[status]:
            samples[status].append((a["title_clean"], b["title_clean"], round(score)))
    # earlier auto matches that the new variant guard would not accept go back to review
    if risky_ids:
        conn.execute("delete from matches where confirmed_by='auto' and listing_id = any(%s)", (list(risky_ids),))
        conn.execute("delete from products where id not in (select product_id from matches)")
    return stats, samples, len(A), len(B)


def promote(conn):
    """Turn 'auto' pairs into canonical products and matches. With three or more shops a listing may already
    belong to a product (from an earlier shop pair); then the other listing joins that product."""
    n = 0
    for la, lb, in conn.execute("select listing_a,listing_b from match_candidates where status='auto' order by score desc").fetchall():
        pa = conn.execute("select product_id from matches where listing_id=%s", (la,)).fetchone()
        pb = conn.execute("select product_id from matches where listing_id=%s", (lb,)).fetchone()
        if pa and pb:
            continue                                   # both placed already; conflicts need a human
        if pa or pb:
            pid, joiner = (pa[0], lb) if pa else (pb[0], la)
            # one listing per shop per product: skip if that shop is already in the product
            if conn.execute("""select 1 from matches m join listings l on l.id=m.listing_id
                               where m.product_id=%s and l.shop_id=(select shop_id from listings where id=%s)""", (pid, joiner)).fetchone():
                continue
            conn.execute("insert into matches(listing_id,product_id,confidence,confirmed_by,confirmed_at) values (%s,%s,%s,'auto',now())", (joiner, pid, 0.93))
            continue
        brand, title, sv, su, cat = conn.execute("select brand,title,size_value,size_unit,category_id from listings where id=%s", (la,)).fetchone()
        pid = conn.execute("insert into products(category_id,brand,name,size_value,size_unit) values (%s,%s,%s,%s,%s) returning id", (cat, brand, title, sv, su)).fetchone()[0]
        for l in (la, lb):
            conn.execute("insert into matches(listing_id,product_id,confidence,confirmed_by,confirmed_at) values (%s,%s,%s,'auto',now())", (l, pid, 0.93))
        n += 1
    return n


if __name__ == "__main__":
    conn = db.connect()
    db.migrate(conn)
    fill_normalized(conn)
    if len(sys.argv) > 2:
        pairs = [(sys.argv[1], sys.argv[2])]
    else:   # every pair of shops that has listings, oldest shop first so new shops join existing products
        slugs = [r[0] for r in conn.execute("select s.slug from shops s where exists (select 1 from listings l where l.shop_id=s.id) order by s.id")]
        pairs = [(a, b) for i, a in enumerate(slugs) for b in slugs[i + 1:]]
    for a, b in pairs:
        stats, samples, na, nb = pair(conn, a, b)
        made = promote(conn)
        print(f"RESULT {a}={na} {b}={nb} auto={stats['auto']} review={stats['review']} products_created={made}")
        for k in ("auto", "review"):
            for s in samples[k]:
                print(k.upper(), s)
    db.refresh_site(conn)
