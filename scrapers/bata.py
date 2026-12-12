"""Bata Bangladesh (batabd.com, the brand's own Shopify store): shoes and bags. Titles start with the sub-brand
(Floatz, Power, Hush Puppies ...), which becomes the brand."""
from shopify_feed import ShopifyFeed

feed = ShopifyFeed("bata", "https://www.batabd.com", category="clothing")
product_urls, load, parse = feed.product_urls, feed.load, feed.parse
