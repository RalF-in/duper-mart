"""Le Reve (lerevecraze.com): Bangladeshi fashion, WooCommerce behind a Next.js front. The older Store API
namespace /wp-json/wc/store/ works. The shop shows prices as "৳ 791 + VAT", so they exclude VAT."""
from woo_store import WooStore

feed = WooStore("lereve", "https://www.lerevecraze.com", "Le Reve", ns="wc/store", extra={"vat_excluded": True})
product_urls, load, parse = feed.product_urls, feed.load, feed.parse
