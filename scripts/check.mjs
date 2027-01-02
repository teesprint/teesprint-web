import fs from "node:fs";
import path from "node:path";

const ulasan = JSON.parse(fs.readFileSync("src/data/ulasan-google.json", "utf8"));
const ratingLabel = `${String(ulasan.rating).replace(".", ",")} dari ${ulasan.totalReviews} ulasan Google`;

const dist = path.resolve("dist");
const required = [
  "index.html",
  "sitemap.xml",
  "robots.txt",
  "harga/index.html",
  "penawaran/index.html",
  "portofolio/index.html",
  "artikel/index.html",
  "health.json",
  "layanan/index.html",
  "area/index.html",
  "favicon.ico"
];

let failed = 0;
function fail(msg) {
  failed++;
  console.error("FAIL", msg);
}

for (const file of required) {
  if (!fs.existsSync(path.join(dist, file))) fail("missing " + file);
}

const sitemap = fs.readFileSync(path.join(dist, "sitemap.xml"), "utf8");
const robots = fs.readFileSync(path.join(dist, "robots.txt"), "utf8");
if (!robots.includes("https://teesprint.id/sitemap.xml")) fail("robots missing sitemap");
if (!sitemap.includes("https://teesprint.id/")) fail("sitemap missing home");
if (sitemap.includes("www.teesprint") || sitemap.includes("vercel.app")) fail("sitemap has non-canonical host");

const pages = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (entry.name.endsWith(".html")) pages.push(p);
  }
}
walk(dist);

for (const file of pages) {
  const html = fs.readFileSync(file, "utf8");
  const rel = path.relative(dist, file);
  if (!html.includes('rel="canonical"')) fail(rel + " missing canonical");
  if (!html.includes("https://teesprint.id")) fail(rel + " missing absolute canonical host");
  if (!html.includes('property="og:title"')) fail(rel + " missing og");
  if (!html.includes("application/ld+json")) fail(rel + " missing json-ld");
  if (html.includes("Taman Senopati")) fail(rel + " has old address");
  if (html.includes("—")) fail(rel + " has em dash");
  if (html.includes("cdn.tailwindcss.com")) fail(rel + " still uses Tailwind CDN");
  if (!html.includes("https://g.page/r/CWR_5SxfEspeEBM/review")) fail(rel + " missing Google review link");
  if (!html.includes("Beri ulasan di Google")) fail(rel + " missing review button text");
  const imgs = [...html.matchAll(/<img\b[^>]*>/g)];
  for (const img of imgs) {
    if (!/\balt="[^"]+"/.test(img[0])) fail(rel + " image missing alt");
  }
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  for (const ld of lds) {
    try { JSON.parse(ld[1]); } catch { fail(rel + " invalid JSON-LD"); }
  }
}

const home = fs.readFileSync(path.join(dist, "index.html"), "utf8");
if (!home.includes('"@type":"LocalBusiness"') && !home.includes('"@type": "LocalBusiness"')) fail("home missing LocalBusiness");
if (!home.includes("PT Printwear Labs Indonesia")) fail("home missing parent org");
if (!home.includes("Villa Permata Raya")) fail("home missing current address");
if (!home.includes("FAQPage")) fail("home missing FAQ schema");
if (!home.includes("https://g.page/r/CWR_5SxfEspeEBM")) fail("home missing Google profile in schema or links");
if (!home.includes("ulasan-google")) fail("home missing review section");
if (!home.includes("Apa kata mereka")) fail("home missing testimonials heading");
if (!home.includes(ratingLabel)) fail("home missing rating badge from data");
if (!home.includes("Lihat semua ulasan di Google Maps")) fail("home missing Google Maps reviews link");
if (home.includes("aggregateRating") || home.includes('"@type":"Review"') || home.includes('"@type": "Review"')) fail("home must not include self-serving review schema");

const articleCount = fs.readdirSync(path.join(dist, "artikel")).filter((n) => n !== "index.html").length;
if (articleCount < 5) fail("need at least 5 articles");
if (![...sitemap.matchAll(/<loc>/g)].length) fail("empty sitemap");

if (failed) {
  console.error(failed + " checks failed");
  process.exit(1);
}
console.log("All checks passed for", pages.length, "HTML pages");
