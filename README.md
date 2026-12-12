# Dam Koto (দাম কত)

**Who has it cheapest today?** Dam Koto compares prices for branded cosmetics across shops in Bangladesh. Search in English, Bangla or Banglish, see every shop's price side by side with delivery included, and check whether a "sale" is real.

**Live site:** https://dam-koto.dam-koto-bd.workers.dev

![Dam Koto home page on desktop and on a phone](docs/img/screenshot.jpg)

## What it does

- **Compare one product across shops.** The same item across 11 shops (Shajgoj, Beautybooth, Pixie La Bella, Korean Shop BD, Rupchorcha, Arogga, Shwapno, Yellow, Bata, Kay Kraft, Le Reve), ranked by total cost for Inside Dhaka or Outside Dhaka, cash on delivery or online.
- **Fake-discount check.** Flags a sale where the price was raised shortly before the discount, using stored price history.
- **Price history.** Every nightly crawl is kept, so a product page shows how each shop's price moved.
- **Bangla, English and Banglish search**, tolerant of typos ("sunscrin", "lipstik", "ফেসওয়াশ").
- **Deals feed and price per ml or gram**, so different sizes can be compared fairly.
- Every price links back to the shop's own page. Dam Koto never sells anything.

- **Save and compare.** Keep a saved list and put several products side by side. A premium receipt-and-glass look, in light and dark.

Scope: fixed-price branded retailers only. Cosmetics first, now with a clothing, sarees and shoes section. No bargaining markets, no Facebook scraping.

## How it works

```
Shop sites ──► nightly crawlers ──► Neon Postgres ──► matcher ──► materialized views ──► Next.js site
 (public pages,   GitHub Actions,     raw + parsed      groups the    site_listing,        Cloudflare Workers
  robots.txt OK)  Python              listings,         same product  site_item            (OpenNext)
                                      price history     across shops
```

1. **Crawl.** `scrapers/` has one module per shop (sitemap plus JSON-LD, or the shop's own Shopify or WooCommerce feed). `.github/workflows/crawl.yml` runs them every night at 04:00 Dhaka time, politely and under each shop's robots.txt. Prices are normalized to whole taka and the raw record is kept.
2. **Match.** `scrapers/match.py` pairs listings that are the same product by brand, size, barcode and name. Risky pairs go to a review queue instead of being merged.
3. **Publish.** After each crawl the matcher refreshes two materialized views (`db/refresh_site.sql`) that the website reads.
4. **Serve.** `web/` is a Next.js app on Cloudflare Workers via OpenNext, reading Neon over HTTP. Pushes to `main` that touch `web/` deploy automatically.

## Stack

| Part | Choice |
| --- | --- |
| Website | Next.js (App Router), React, TypeScript |
| Hosting | Cloudflare Workers through OpenNext |
| Database | Neon Postgres |
| Crawlers and matcher | Python (requests, rapidfuzz, psycopg) |
| Automation | GitHub Actions (crawl, match, deploy, checks) |

## Repository layout

| Path | What is there |
| --- | --- |
| `web/` | The website. See [web/README.md](web/README.md). |
| `scrapers/` | Shop crawlers, normalizer, matcher |
| `db/` | SQL migrations and the view refresh |
| `web/public/brand/` | Logo and icons |
| `tests/` | Python tests for normalizing and shop parsers |
| `docs/PLAN.md` | Product plan, decisions, shop survey and roadmap |
| `.github/workflows/` | Crawl, match, deploy and CI workflows |

## Run it locally

**Website** (needs Node 22 and a local Postgres; the script loads synthetic data):

```bash
cd web
npm install
./scripts/local-db.sh
echo 'LOCAL_PG_URL=postgres://dk:dk@localhost:5432/dk' > .env.local
npm run dev
npm test
```

**Crawlers and tests** (Python 3.12):

```bash
pip install requests rapidfuzz "psycopg[binary]" pytest
python -m pytest -q tests
# a real crawl writes to the database in DATABASE_URL (a Postgres connection string)
PYTHONPATH=scrapers DATABASE_URL=... python scrapers/crawl.py pixie --limit 50
```

Crawl shops from your own machine or GitHub Actions; some shop sites block cloud sandboxes.

## Secrets (GitHub Actions)

`DATABASE_URL` for the crawlers and the site, plus `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` for deploys.

## Status

Live and crawling nightly. The roadmap (alerts, basket compare, more categories) is in [docs/PLAN.md](docs/PLAN.md).
