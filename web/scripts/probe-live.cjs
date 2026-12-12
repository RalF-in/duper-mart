const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  for (const u of ["/", "/c/skincare", "/c/makeup", "/c/hair", "/c/clothing", "/deals", "/search?q=serum"]) {
    await p.goto("https://dam-koto.dam-koto-bd.workers.dev" + u, { waitUntil: "networkidle" }).catch(() => {});
    for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 1500); await p.waitForTimeout(500); }
    await p.waitForTimeout(2000);
    const r = await p.evaluate(() => {
      const imgs = [...document.querySelectorAll(".pic img")];
      const bad = imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(0, 120));
      const pending = imgs.filter((i) => !i.complete).length;
      const stand = document.querySelectorAll(".pic .bn").length;
      return { imgs: imgs.length, broken: bad.length, pending, standins: stand, sample: bad.slice(0, 8) };
    });
    console.log(u, JSON.stringify(r));
  }
  await b.close();
})();
