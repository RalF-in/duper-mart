"""Postgres access: apply migrations, upsert listings, append price snapshots."""
import os, json, glob
import psycopg
from psycopg.types.json import Jsonb

SHOPS = {
    "shajgoj": ("Shajgoj", "https://shop.shajgoj.com"),
    "beautybooth": ("Beautybooth BD", "https://beautybooth.com.bd"),
    "pixie": ("Pixie La Bella", "https://pixielabellabangladesh.com"),
    "koreanshop": ("Korean Shop BD", "https://koreanshopbd.com"),
    "rupchorcha": ("Rupchorcha", "https://rupchorcha.com"),
    "arogga": ("Arogga", "https://www.arogga.com"),
    "shwapno": ("Shwapno", "https://www.shwapno.com"),
    "yellow": ("Yellow", "https://www.yellowclothing.net"),
    "bata": ("Bata", "https://www.batabd.com"),
    "kaykraft": ("Kay Kraft", "https://www.kaykraft.com"),
    "lereve": ("Le Reve", "https://www.lerevecraze.com"),
}


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], autocommit=True)


def migrate(conn):
    conn.execute("create table if not exists schema_migrations (name text primary key, applied_at timestamptz default now())")
    done = {r[0] for r in conn.execute("select name from schema_migrations")}
    for path in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "..", "db", "migrations", "*.sql"))):
        name = os.path.basename(path)
        if name not in done:
            conn.execute(open(path).read())
            conn.execute("insert into schema_migrations(name) values (%s)", (name,))
            print("applied", name)
    for slug, (name, base) in SHOPS.items():
        conn.execute("insert into shops(slug,name,base_url) values (%s,%s,%s) on conflict (slug) do nothing", (slug, name, base))
    conn.execute("insert into categories(slug,name) values ('cosmetics','Cosmetics & Beauty') on conflict (slug) do nothing")
    conn.execute("insert into categories(slug,name) values ('clothing','Clothing, sarees & shoes') on conflict (slug) do nothing")


def shop_id(conn, slug):
    return conn.execute("select id from shops where slug=%s", (slug,)).fetchone()[0]


def save(conn, sid, rec):
    """Upsert the listing and append a price snapshot. Returns listing id."""
    cat = conn.execute("select id from categories where slug=%s", (rec.get("category", "cosmetics"),)).fetchone()[0]
    row = conn.execute(
        """insert into listings (shop_id,url,sku,title,brand,category_id,shop_category_path,image_url,description_excerpt,attributes,raw)
           values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
           on conflict (url) do update set sku=excluded.sku,title=excluded.title,brand=excluded.brand,
             shop_category_path=excluded.shop_category_path,image_url=excluded.image_url,
             description_excerpt=excluded.description_excerpt,attributes=excluded.attributes,raw=excluded.raw,last_seen=now()
           returning id""",
        (sid, rec["url"], rec["sku"], rec["title"], rec["brand"], cat, rec["category_path"], rec["image_url"],
         rec["description_excerpt"], Jsonb(rec["attributes"]), Jsonb(rec["raw"], dumps=lambda o: json.dumps(o, default=str))),
    ).fetchone()
    conn.execute("insert into price_snapshots(listing_id,regular_price,sale_price,in_stock) values (%s,%s,%s,%s)",
                 (row[0], rec["regular_price"], rec["sale_price"], rec["in_stock"]))
    return row[0]


def fresh_urls(conn, sid, hours=20):
    return {r[0] for r in conn.execute(
        "select url from listings where shop_id=%s and last_seen > now() - make_interval(hours => %s)", (sid, hours))}


def refresh_site(conn):
    """Rebuild the website's read models (db/refresh_site.sql) so the site shows tonight's prices."""
    path = os.path.join(os.path.dirname(__file__), "..", "db", "refresh_site.sql")
    conn.execute(open(path).read())
    print("refreshed site_listing and site_item")
