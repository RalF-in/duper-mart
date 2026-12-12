// Screenshots of the live site at phone width, for checking real-data layout.
// Usage: node scripts/shots.mjs https://dam-koto.example.workers.dev outdir
import { chromium } from "playwright";
const [base, out = "shots"] = process.argv.slice(2);
const pages = [
  ["home", "/"], ["home-bn", "/", "bn"], ["search-typo", "/search?q=sunscrin"], ["search-bn", "/search?q=ফেসওয়াশ"],
  ["category", "/c/makeup"], ["deals", "/deals"],
];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 1 });
const pg = await ctx.newPage();
const errs = [];
pg.on("console", (m) => m.type() === "error" && errs.push(`${pg.url()}: ${m.text()}`));
pg.on("pageerror", (e) => errs.push(`${pg.url()}: ${e}`));
const shoot = async (name, path, lang) => {
  await ctx.clearCookies();
  if (lang) await ctx.addCookies([{ name: "dk-lang", value: lang, url: base }]);
  await pg.goto(base + path, { waitUntil: "networkidle", timeout: 60000 });
  for (let y = 0; y < 7000; y += 400) { await pg.evaluate((v) => scrollTo(0, v), y); await pg.waitForTimeout(100); }
  await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForTimeout(1200);
  await pg.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  console.log("shot", name);
};
for (const [n, p, l] of pages) await shoot(n, p, l);
// two product pages: a multi-shop one and the first deal
await pg.goto(base + "/c/skincare?multi=1", { waitUntil: "networkidle" });
const multi = await pg.$eval(".result a", (a) => a.getAttribute("href"));
await shoot("product-multi", multi);
await shoot("product-multi-bn", multi, "bn");
await pg.goto(base + "/deals", { waitUntil: "networkidle" });
const deal = await pg.$eval(".result a", (a) => a.getAttribute("href"));
await shoot("product-deal", deal);
await shoot("wishcare", "/p/p414-wishcare-hair-growth-serum-concentrate");
// desktop: first screen only, at a common laptop width
await pg.setViewportSize({ width: 1366, height: 900 });
for (const [n, p] of [["desk-home", "/"], ["desk-category", "/c/makeup"], ["desk-product", "/p/p414-wishcare-hair-growth-serum-concentrate"]]) {
  await ctx.clearCookies();
  await pg.goto(base + p, { waitUntil: "networkidle", timeout: 60000 }); await pg.waitForTimeout(1200);
  await pg.screenshot({ path: `${out}/${n}.png` });
  console.log("shot", n);
}
console.log(errs.length ? "CONSOLE ERRORS:\n" + errs.join("\n") : "no console errors");
await b.close();
