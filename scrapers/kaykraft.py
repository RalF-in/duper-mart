"""Kay Kraft (kaykraft.com): Bangladeshi ethnic and everyday clothing, WooCommerce. Store API prices are in paisa."""
from woo_store import WooStore

feed = WooStore("kaykraft", "https://www.kaykraft.com", "Kay Kraft")
product_urls, load, parse = feed.product_urls, feed.load, feed.parse
