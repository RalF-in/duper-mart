import re, requests
UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Mobile Safari/537.36"
for u in ["https://www.shwapno.com/vaseline-healthy-white-lotion-local-100m-2", "https://www.shwapno.com/vaseline-aloe-soothe-blotion-400ml-za-2"]:
    h = requests.get(u, headers={"User-Agent": UA}, timeout=30).text
    imgs = sorted(set(re.findall(r'https://[^"\'\s\\)]+\.(?:webp|jpe?g|png)', h)))
    print(u, len(h)); [print("  ", i) for i in imgs[:30]]
    for m in re.finditer(r'.{80}default-product.{80}', h): print("  CTX", m.group(0))
