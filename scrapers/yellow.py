"""Yellow (yellowclothing.net): Bangladeshi fashion brand on Shopify. The public /products.json feed lists everything."""
from shopify_feed import ShopifyFeed

feed = ShopifyFeed("yellow", "https://www.yellowclothing.net", brand=lambda p: "Yellow", category="clothing")
product_urls, load, parse = feed.product_urls, feed.load, feed.parse
