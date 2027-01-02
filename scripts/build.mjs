import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const site = JSON.parse(fs.readFileSync(path.join(root, "src/data/site.json"), "utf8"));
const pricelist = JSON.parse(fs.readFileSync(path.join(root, "src/data/pricelist.json"), "utf8"));
const pages = JSON.parse(fs.readFileSync(path.join(root, "src/data/pages.json"), "utf8"));
const captions = JSON.parse(fs.readFileSync(path.join(root, "src/gallery/captions.json"), "utf8"));
const ulasan = JSON.parse(fs.readFileSync(path.join(root, "src/data/ulasan-google.json"), "utf8"));

const WA = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Halo Teesprint, saya ingin tanya dan pesan custom apparel. [Kode: WEB]")}`;
const REVIEW = site.googleReview;

function rp(n) {
  return "Rp" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function abs(p) {
  if (!p) return site.url + "/";
  return site.url + (p.startsWith("/") ? p : "/" + p);
}
function ensureDir(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
}
function write(file, content) {
  ensureDir(file);
  fs.writeFileSync(file, content);
}
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

function parseFrontMatter(raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const meta = {};
  for (const line of match[1].split("\n")) {
    const i = line.indexOf(":");
    if (i === -1) continue;
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: match[2].trim() };
}
function mdToHtml(md) {
  const lines = md.split("\n");
  const out = [];
  let list = false;
  const closeList = () => {
    if (list) {
      out.push("</ul>");
      list = false;
    }
  };
  for (const line of lines) {
    if (line.startsWith("## ")) {
      closeList();
      out.push(`<h2>${esc(line.slice(3))}</h2>`);
    } else if (line.startsWith("- ")) {
      if (!list) {
        out.push("<ul>");
        list = true;
      }
      out.push(`<li>${esc(line.slice(2))}</li>`);
    } else if (!line.trim()) {
      closeList();
    } else {
      closeList();
      out.push(`<p>${esc(line)}</p>`);
    }
  }
  closeList();
  return out.join("\n");
}

function loadArticles() {
  const dir = path.join(root, "content/artikel");
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const { meta, body } = parseFrontMatter(fs.readFileSync(path.join(dir, file), "utf8"));
      const slug = meta.slug || file.replace(/\.md$/, "");
      return {
        slug,
        title: meta.title,
        description: meta.description,
        date: meta.date || "",
        body,
        html: mdToHtml(body),
        url: `/artikel/${slug}`
      };
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function loadGallery() {
  const dir = path.join(root, "src/gallery");
  return fs.readdirSync(dir)
    .filter((f) => /\.(webp|jpg|jpeg|png)$/i.test(f))
    .sort()
    .map((file) => {
      const cap = captions[file] || {};
      const fallback = file.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
      return {
        file,
        src: `/assets/gallery/${file}`,
        alt: cap.alt || `Foto produksi Teesprint: ${fallback}`,
        caption: cap.caption || fallback
      };
    });
}

function localBusinessLd() {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "Teesprint",
    legalName: site.legalName,
    parentOrganization: { "@type": "Organization", name: site.legalName },
    url: site.url + "/",
    image: abs("/assets/img/toko-depan.webp"),
    logo: abs("/assets/img/logo.webp"),
    telephone: "+6281586775147",
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street,
      addressLocality: site.address.locality,
      addressRegion: site.address.region,
      postalCode: site.address.postalCode,
      addressCountry: site.address.country
    },
    areaServed: site.areaServed.map((name) => ({ "@type": "Place", name })),
    sameAs: [site.instagram, site.googleProfile],
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "08:00", closes: "19:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "08:00", closes: "17:00" }
    ]
  };
}

function faqLd(faqs) {
  if (!faqs || !faqs.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a }
    }))
  };
}

function layout({ title, description, canonical, body, jsonLd = [], extraHead = "", scripts = [] }) {
  const url = abs(canonical);
  const ogImage = abs("/assets/img/toko-depan.webp");
  const ld = [localBusinessLd(), ...jsonLd.filter(Boolean)];
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(url)}">
  <meta name="theme-color" content="#0F2A4A">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="id_ID">
  <meta property="og:site_name" content="Teesprint">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(url)}">
  <meta property="og:image" content="${esc(ogImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(ogImage)}">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="preload" href="/assets/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/css/site.css">
  ${extraHead}
  ${ld.map((item) => `<script type="application/ld+json">${JSON.stringify(item)}</script>`).join("\n  ")}
</head>
<body>
  <a class="skip" href="#konten">Langsung ke konten</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/" aria-label="Teesprint beranda">
        <img src="/assets/img/logo.webp" alt="Logo Teesprint" width="320" height="128">
      </a>
      <nav class="nav" aria-label="Navigasi utama">
        <a href="/layanan">Layanan</a>
        <a href="/portofolio">Portofolio</a>
        <a href="/harga">Harga</a>
        <a href="/artikel">Artikel</a>
        <a href="/penawaran">Penawaran B2B</a>
        <a class="btn btn-primary" href="${WA}" target="_blank" rel="noopener">Chat WhatsApp</a>
      </nav>
      <button class="menu-btn" id="menu-btn" type="button" aria-expanded="false" aria-controls="mobile-nav">Menu</button>
    </div>
    <div class="wrap mobile-nav" id="mobile-nav">
      <a href="/layanan">Layanan</a>
      <a href="/portofolio">Portofolio</a>
      <a href="/harga">Harga</a>
      <a href="/artikel">Artikel</a>
      <a href="/penawaran">Penawaran B2B</a>
      <a href="/area/cikampek">Area layanan</a>
    </div>
  </header>
  <main id="konten">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div>
        <div class="footer-logo"><img src="/assets/img/logo.webp" alt="Logo Teesprint" width="320" height="128"></div>
        <h2>Teesprint</h2>
        <p>${esc(site.address.full)}</p>
        <p>WhatsApp: <a class="wa-number" href="${WA}">${esc(site.whatsappDisplay)}</a></p>
        <p>Instagram: <a href="${site.instagram}" target="_blank" rel="noopener">${esc(site.instagramHandle)}</a></p>
        <p><a class="btn btn-review" href="${REVIEW}" target="_blank" rel="noopener">Beri ulasan di Google</a></p>
        <p>Brand dari ${esc(site.legalName)}</p>
      </div>
      <div>
        <h2>Layanan</h2>
        <p><a href="/layanan/seragam-kerja-pabrik-karawang">Seragam kerja pabrik Karawang</a></p>
        <p><a href="/layanan/kaos-sablon-cikampek">Kaos sablon Cikampek</a></p>
        <p><a href="/layanan/jersey-custom-karawang">Jersey custom Karawang</a></p>
        <p><a href="/layanan/polo-bordir-perusahaan">Polo bordir perusahaan</a></p>
        <p><a href="/layanan/kaos-event-komunitas">Kaos event dan komunitas</a></p>
      </div>
      <div>
        <h2>Area</h2>
        <p><a href="/area/cikampek">Cikampek</a></p>
        <p><a href="/area/karawang">Karawang</a></p>
        <p><a href="/area/purwakarta">Purwakarta</a></p>
        <p><a href="/area/bekasi">Bekasi</a></p>
        <p><a href="/area/kirim-seluruh-indonesia">Kirim seluruh Indonesia</a></p>
        <p><a href="/artikel">Artikel</a></p>
      </div>
    </div>
    <div class="wrap" style="margin-top:24px">
      <p>Jam operasional: Senin sampai Jumat 08.00 sampai 19.00 WIB, Sabtu 08.00 sampai 17.00 WIB, Minggu tutup.</p>
      <p>Kalkulator harga dan formulir B2B menyusun pesan WhatsApp di perangkat Anda. Data formulir tidak disimpan di server Teesprint.</p>
      <p>&copy; ${new Date().getFullYear()} Teesprint. Cikampek, Karawang, Jawa Barat.</p>
    </div>
  </footer>
  <div class="sticky-wa"><a class="btn btn-primary btn-block" href="${WA}" target="_blank" rel="noopener">Tanya dan pesan via WA</a></div>
  <script src="/assets/js/nav.js" defer></script>
  ${scripts.map((src) => `<script src="${src}" defer></script>`).join("\n  ")}
</body>
</html>`;
}

function galleryHtml(items, limit) {
  const list = limit ? items.slice(0, limit) : items;
  return `<div class="gallery">${list.map((item) => `
    <figure>
      <img src="${item.src}" alt="${esc(item.alt)}" width="600" height="800" loading="lazy" decoding="async">
      <figcaption>${esc(item.caption)}</figcaption>
    </figure>`).join("")}</div>`;
}

function faqHtml(faqs) {
  if (!faqs || !faqs.length) return "";
  return `<section class="section"><div class="wrap faq"><h2>Pertanyaan yang sering diajukan</h2>${faqs.map((item) => `
    <details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join("")}</div></section>`;
}

function formatRating(n) {
  return String(n).replace(".", ",");
}

function reviewTextHtml(text) {
  return esc(text).replace(/\n/g, "<br>");
}

function reviewCard(review) {
  const initial = esc((review.name || "?").trim().charAt(0).toUpperCase() || "?");
  return `<article class="card review-item">
    <div class="review-head">
      <span class="review-avatar" aria-hidden="true">${initial}</span>
      <div>
        <p class="review-name">${esc(review.name)}</p>
        <p class="review-stars" aria-label="5 dari 5 bintang">★★★★★</p>
      </div>
    </div>
    <p class="review-text">${reviewTextHtml(review.text)}</p>
    <p class="review-source">Ulasan dari Google</p>
  </article>`;
}

function matchingReviews(keywords) {
  if (!keywords || !keywords.length) return [];
  return ulasan.reviews.filter((review) => {
    const text = String(review.text || "").toLowerCase();
    return keywords.some((word) => text.includes(String(word).toLowerCase()));
  });
}

function testimonialsSection({ limit = 9, reviews = ulasan.reviews, more = true } = {}) {
  const shown = reviews.slice(0, limit);
  if (!shown.length) return "";
  const ratingLabel = `${formatRating(ulasan.rating)} dari ${ulasan.totalReviews} ulasan Google`;
  return `<section class="section" id="apa-kata-mereka">
    <div class="wrap">
      <p class="eyebrow">Ulasan dari Google</p>
      <h2>Apa kata mereka</h2>
      <p class="review-badge">${esc(ratingLabel)}</p>
      <p class="lead">Ulasan bintang 5 dari pelanggan di Google Maps. Teks ditampilkan apa adanya.</p>
      <div class="review-grid" id="review-grid" data-limit="${limit}">
        ${shown.map(reviewCard).join("")}
      </div>
      ${more && reviews.length > limit ? `<p style="margin-top:16px"><button class="btn btn-secondary" type="button" id="review-more">Lihat lebih banyak</button></p>` : ""}
      <div class="hero-actions">
        <a class="btn btn-secondary" href="${esc(ulasan.placeUrl)}" target="_blank" rel="noopener">Lihat semua ulasan di Google Maps</a>
        <a class="btn btn-primary" href="${REVIEW}" target="_blank" rel="noopener">Beri ulasan di Google</a>
      </div>
    </div>
  </section>`;
}

function reviewSection() {
  return `<section class="section" id="ulasan-google"><div class="wrap"><div class="card review-card">
    <p class="eyebrow">Ulasan pelanggan</p>
    <h2>Sudah pernah pesan di Teesprint?</h2>
    <p class="lead">Kalau hasil kaos, jersey, atau seragamnya sesuai, bantu calon pemesan lain dengan ulasan singkat di Google.</p>
    <p style="margin-top:16px"><a class="btn btn-primary" href="${REVIEW}" target="_blank" rel="noopener">Beri ulasan di Google</a></p>
  </div></div></section>`;
}

function ctaBand() {
  return `<section class="section"><div class="wrap"><div class="cta-band">
    <h2>Siap hitung atau minta penawaran?</h2>
    <p>Chat WhatsApp <span class="wa-number">${esc(site.whatsappDisplay)}</span> atau isi formulir B2B.</p>
    <p style="margin-top:16px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
      <a class="btn btn-primary" href="${WA}" target="_blank" rel="noopener">Chat WhatsApp</a>
      <a class="btn btn-secondary" href="/penawaran">Formulir B2B</a>
    </p>
  </div></div></section>`;
}

function calculatorSection() {
  const dtf = pricelist.calculator.dtf;
  return `<section class="section" id="kalkulator-harga">
    <div class="wrap">
      <p class="eyebrow">Estimasi harga</p>
      <h2>Kalkulator estimasi harga resmi</h2>
      <p class="lead">Pilih produk, jumlah, dan opsi. Estimasi memakai pricelist resmi ${esc(pricelist.version)}. Harga final dikonfirmasi admin setelah cek desain.</p>
      <div class="calc-layout" style="margin-top:20px">
        <form id="form-kalkulator-harga" class="card">
          <label for="kh-produk">Jenis produk</label>
          <select id="kh-produk">
            <option value="dtf">Kaos Combed + Sablon DTF</option>
            <option value="plastisol">Sablon Plastisol (minimal 24 pcs)</option>
            <option value="jersey-atasan">Jersey Atasan</option>
            <option value="jersey-setelan">Jersey Setelan</option>
            <option value="jersey-baseball">Jersey Baseball</option>
            <option value="polo">Polo Shirt</option>
            <option value="kemeja">Kemeja PDH (minimal 12 pcs)</option>
            <option value="polos">Kaos Polos</option>
          </select>
          <div style="margin-top:14px">
            <label for="kh-jumlah">Jumlah (pcs)</label>
            <input id="kh-jumlah" type="number" min="1" step="1" value="1" inputmode="numeric">
            <p id="kh-jumlah-note" class="error hidden"></p>
          </div>
          <div id="kh-opsi-dtf" class="kh-opsi" style="margin-top:14px">
            <p class="note">Rentang resmi sablon DTF ${rp(dtf.rangeMin)} sampai ${rp(dtf.rangeMax)} per pcs, tergantung area sablon.</p>
            <label for="kh-dtf-area">Area sablon</label>
            <select id="kh-dtf-area"></select>
            <div class="form-grid two" style="margin-top:14px">
              <div><label for="kh-dtf-bahan">Bahan</label><select id="kh-dtf-bahan"><option value="30s">Combed 30s</option><option value="24s">Combed 24s (+${rp(dtf.addon24s)})</option></select></div>
              <div><label for="kh-dtf-lengan">Lengan</label><select id="kh-dtf-lengan"><option value="pendek">Pendek</option><option value="panjang">Panjang (+${rp(dtf.addonLenganPanjang)})</option></select></div>
            </div>
          </div>
          <div id="kh-opsi-plastisol" class="kh-opsi hidden" style="margin-top:14px">
            <p class="note">Harga dasar memakai Combed 30s. Minimal 24 pcs.</p>
            <label for="kh-plastisol-warna">Warna sablon</label>
            <select id="kh-plastisol-warna"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select>
            <div class="form-grid two" style="margin-top:14px">
              <div><label for="kh-plastisol-bahan">Bahan</label><select id="kh-plastisol-bahan"><option value="30s">Combed 30s</option><option value="24s">Combed 24s</option></select></div>
              <div><label for="kh-plastisol-lengan">Lengan</label><select id="kh-plastisol-lengan"><option value="pendek">Pendek</option><option value="panjang">Panjang</option></select></div>
            </div>
          </div>
          <div id="kh-opsi-jersey-atasan" class="kh-opsi hidden" style="margin-top:14px">
            <p class="note">Desain di luar katalog ${rp(pricelist.calculator.jerseyAtasan.desainLuarKatalog)} untuk satuan, gratis mulai 6 pcs.</p>
            <div class="form-grid two">
              <div><label for="kh-ja-lengan">Lengan</label><select id="kh-ja-lengan"><option value="pendek">Pendek</option><option value="panjang">Panjang</option></select></div>
              <div><label for="kh-ja-kerah">Kerah</label><select id="kh-ja-kerah"><option value="standar">Standar</option><option value="v-wangki">Kerah V Wangki</option><option value="wangki-kancing">Wangki Kancing</option></select></div>
            </div>
            <p><label><input id="kh-ja-embos" type="checkbox"> Dryfit Embos</label></p>
            <p><label><input id="kh-ja-desain-luar" type="checkbox"> Desain di luar katalog</label></p>
          </div>
          <div id="kh-opsi-jersey-setelan" class="kh-opsi hidden" style="margin-top:14px">
            <label for="kh-js-lengan">Lengan</label>
            <select id="kh-js-lengan"><option value="pendek">Pendek</option><option value="panjang">Panjang</option></select>
            <p><label><input id="kh-js-embos" type="checkbox"> Dryfit Embos Setelan</label></p>
            <p><label><input id="kh-js-boxy" type="checkbox"> Cuttingan Boxy/Oversize</label></p>
          </div>
          <div id="kh-opsi-jersey-baseball" class="kh-opsi hidden" style="margin-top:14px">
            <label for="kh-jb-bahan">Bahan</label>
            <select id="kh-jb-bahan"><option value="milano">Milano / Brazil</option><option value="lotto24">Lotto 24s</option><option value="lotto20">Lotto 20s</option></select>
            <p><label><input id="kh-jb-embos" type="checkbox"> Dryfit Embos</label></p>
          </div>
          <div id="kh-opsi-polo" class="kh-opsi hidden" style="margin-top:14px">
            <div class="form-grid two">
              <div><label for="kh-polo-jenis">Aplikasi</label><select id="kh-polo-jenis"><option value="sablon">Sablon</option><option value="bordir">Bordir (minimal 12 pcs)</option></select></div>
              <div><label for="kh-polo-titik">Titik</label><select id="kh-polo-titik"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></div>
            </div>
          </div>
          <div id="kh-opsi-kemeja" class="kh-opsi hidden" style="margin-top:14px">
            <p class="note">Minimal 12 pcs. Harga sudah termasuk 3 titik bordir.</p>
            <label for="kh-kemeja-lengan">Lengan</label>
            <select id="kh-kemeja-lengan"><option value="pendek">Pendek</option><option value="panjang">Panjang</option></select>
            <label for="kh-kemeja-titik" style="margin-top:14px">Tambahan titik bordir (0 sampai 5)</label>
            <input id="kh-kemeja-titik" type="number" min="0" max="5" value="0">
            <p><label><input id="kh-kemeja-strip" type="checkbox"> Strip reflektif</label></p>
          </div>
          <div id="kh-opsi-polos" class="kh-opsi hidden" style="margin-top:14px">
            <p class="note">Harga ecer di bawah 12 pcs. Mulai 12 pcs memakai harga grosir.</p>
            <div class="form-grid two">
              <div><label for="kh-polos-bahan">Bahan</label><select id="kh-polos-bahan"><option value="30s">Combed 30s</option><option value="24s">Combed 24s</option></select></div>
              <div><label for="kh-polos-lengan">Lengan</label><select id="kh-polos-lengan"><option value="pendek">Pendek</option><option value="panjang">Panjang</option></select></div>
            </div>
          </div>
        </form>
        <aside class="card">
          <p class="eyebrow">Hasil estimasi</p>
          <h3 id="kh-produk-label">Kaos Combed + Sablon DTF</h3>
          <p>Harga per pcs<br><strong id="kh-harga-pcs">${rp(dtf.areas[0].harga)}</strong></p>
          <p>Tier aktif<br><strong id="kh-tier">Harga satuan / custom</strong></p>
          <p>Estimasi total<br><strong id="kh-total">${rp(dtf.areas[0].harga)}</strong></p>
          <div class="result-box"><strong>Rincian</strong><ul id="kh-breakdown"></ul></div>
          <p style="margin-top:16px"><a class="btn btn-primary btn-block" id="kh-kirim-wa" href="${WA}" target="_blank" rel="noopener">Kirim estimasi ke WhatsApp</a></p>
          <p><button class="btn btn-ghost btn-block" type="button" id="kh-salin">Salin rincian</button></p>
          <p id="kh-salin-status" class="note hidden"></p>
        </aside>
      </div>
    </div>
  </section>`;
}

function b2bSection() {
  return `<section class="section section-alt" id="penawaran-b2b">
    <div class="wrap">
      <p class="eyebrow">Penawaran cepat</p>
      <h2>Minta penawaran B2B dan seragam pabrik</h2>
      <p class="lead">Untuk HRD, purchasing, instansi, dan panitia. Isi data, lalu kirim ke WhatsApp Teesprint ${esc(site.whatsappDisplay)}.</p>
      <form id="form-penawaran-b2b" class="card" style="margin-top:20px" novalidate>
        <div class="form-grid two">
          <div>
            <label for="b2b-nama-pic">Nama PIC</label>
            <input id="b2b-nama-pic" name="namaPic" required aria-describedby="b2b-error-nama-pic">
            <p id="b2b-error-nama-pic" class="error hidden"></p>
          </div>
          <div>
            <label for="b2b-perusahaan">Nama perusahaan / pabrik / komunitas</label>
            <input id="b2b-perusahaan" name="perusahaan" required aria-describedby="b2b-error-perusahaan">
            <p id="b2b-error-perusahaan" class="error hidden"></p>
          </div>
          <div>
            <label for="b2b-jenis-produk">Jenis produk</label>
            <select id="b2b-jenis-produk" required aria-describedby="b2b-error-jenis-produk">
              <option value="">Pilih jenis produk</option>
              <option>Seragam Kerja / Kaos Karyawan</option>
              <option>Kaos Polo / Berkerah</option>
              <option>Jersey Custom Fullprint</option>
              <option>Kaos Event / Komunitas</option>
              <option>Sablon Satuan / Lusinan</option>
              <option>Lainnya</option>
            </select>
            <p id="b2b-error-jenis-produk" class="error hidden"></p>
          </div>
          <div>
            <label for="b2b-jumlah">Estimasi jumlah (pcs)</label>
            <input id="b2b-jumlah" name="jumlah" type="number" min="1" required aria-describedby="b2b-error-jumlah">
            <p id="b2b-error-jumlah" class="error hidden"></p>
          </div>
          <div>
            <label for="b2b-tanggal">Target tanggal selesai (opsional)</label>
            <input id="b2b-tanggal" type="date">
          </div>
          <div>
            <label for="b2b-catatan">Catatan tambahan (opsional)</label>
            <textarea id="b2b-catatan"></textarea>
          </div>
        </div>
        <p class="note">Data ini hanya dipakai untuk menyusun pesan WhatsApp di perangkat Anda. Tidak ada data yang dikirim ke server Teesprint.</p>
        <p><button class="btn btn-primary" type="submit">Kirim permintaan via WhatsApp</button></p>
      </form>
      <div id="b2b-konfirmasi" class="card hidden" style="margin-top:16px">
        <h3>Pesan penawaran sudah disiapkan</h3>
        <p>WhatsApp akan terbuka di tab baru. Jika tertahan, gunakan tombol di bawah.</p>
        <p><a class="btn btn-primary" id="b2b-buka-wa" href="${WA}" target="_blank" rel="noopener">Buka WhatsApp sekarang</a></p>
        <p><button class="btn btn-ghost" type="button" id="b2b-salin">Salin teks pesan</button></p>
        <p id="b2b-salin-status" class="note hidden"></p>
      </div>
    </div>
  </section>`;
}

function homeFaqs() {
  return [
    { q: "Di mana lokasi Teesprint?", a: site.address.full },
    { q: "Apakah bisa pesan kaos satuan?", a: "Bisa. Sablon DTF kaos Combed bisa dipesan satuan. Plastisol minimal 24 pcs." },
    { q: "Area mana yang dilayani?", a: "Teesprint melayani Cikampek, Karawang, Purwakarta, Bekasi, dan pengiriman ke seluruh Indonesia." },
    { q: "Bagaimana cara minta penawaran seragam pabrik?", a: "Isi formulir penawaran B2B di situs ini atau chat WhatsApp 0815-8677-5147." }
  ];
}

function build() {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });
  copyDir(path.join(root, "src/css"), path.join(dist, "assets/css"));
  copyDir(path.join(root, "src/js"), path.join(dist, "assets/js"));
  copyDir(path.join(root, "src/fonts"), path.join(dist, "assets/fonts"));
  copyDir(path.join(root, "src/assets"), path.join(dist, "assets/img"));
  fs.copyFileSync(path.join(root, "src/assets/favicon.ico"), path.join(dist, "favicon.ico"));
  copyDir(path.join(root, "src/gallery"), path.join(dist, "assets/gallery"));
  fs.copyFileSync(path.join(root, "src/data/pricelist.json"), path.join(dist, "assets/pricelist.json"));

  const articles = loadArticles();
  const gallery = loadGallery();
  const urls = [];

  const homeFaq = homeFaqs();
  const homeBody = `
    <section class="hero"><div class="wrap hero-grid">
      <div>
        <p class="eyebrow">Cikampek, Karawang, Jawa Barat</p>
        <h1>Kaos, jersey, dan seragam custom yang siap dipakai kerja atau tampil kompak</h1>
        <p class="lead">Teesprint mengerjakan sablon DTF, plastisol, jersey printing, polo bordir, dan seragam kerja dari workshop di Cikampek. Konsultasi langsung lewat WhatsApp.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="${WA}" target="_blank" rel="noopener">Tanya dan pesan via WA</a>
          <a class="btn btn-secondary" href="/harga">Hitung harga</a>
          <a class="btn btn-ghost" href="/penawaran">Minta penawaran B2B</a>
        </div>
      </div>
      <aside class="card nap">
        <p class="eyebrow">Informasi bisnis</p>
        <dl>
          <dt>Nama</dt><dd>Teesprint</dd>
          <dt>Alamat</dt><dd>${esc(site.address.full)}</dd>
          <dt>WhatsApp</dt><dd><a href="${WA}">${esc(site.whatsappDisplay)}</a></dd>
          <dt>Jam operasional</dt><dd>Senin sampai Jumat 08.00 sampai 19.00 WIB. Sabtu 08.00 sampai 17.00 WIB. Minggu tutup.</dd>
        </dl>
      </aside>
    </div></section>
    <section class="section"><div class="wrap">
      <h2>Layanan utama</h2>
      <div class="grid-2" style="margin-top:16px">
        ${pages.layanan.map((item) => `<a class="card service-card" href="/layanan/${item.slug}"><h3>${esc(item.title)}</h3><p class="muted">${esc(item.description)}</p></a>`).join("")}
      </div>
    </div></section>
    <section class="section section-alt"><div class="wrap">
      <h2>Portofolio</h2>
      <p class="lead">Foto asli dari produksi Teesprint di Cikampek.</p>
      <div style="margin-top:16px">${galleryHtml(gallery, 8)}</div>
      <p style="margin-top:16px"><a class="btn btn-secondary" href="/portofolio">Lihat semua foto</a></p>
    </div></section>
    ${testimonialsSection({ limit: 9 })}
    ${reviewSection()}
    ${calculatorSection()}
    ${b2bSection()}
    <section class="section"><div class="wrap">
      <h2>Area layanan</h2>
      <div class="grid-3" style="margin-top:16px">
        ${pages.area.map((item) => `<a class="card link-card" href="/area/${item.slug}"><h3>${esc(item.title)}</h3><p class="muted">${esc(item.description)}</p></a>`).join("")}
      </div>
    </div></section>
    <section class="section section-alt"><div class="wrap">
      <h2>Artikel untuk pemesan</h2>
      <div class="article-list" style="margin-top:16px">
        ${articles.map((item) => `<a class="card link-card" href="${item.url}"><h3>${esc(item.title)}</h3><p class="muted">${esc(item.description)}</p></a>`).join("")}
      </div>
    </div></section>
    ${faqHtml(homeFaq)}
    ${ctaBand()}
  `;

  write(path.join(dist, "index.html"), layout({
    title: "Teesprint | Kaos, Jersey, dan Seragam Custom Cikampek Karawang",
    description: "Vendor kaos, jersey, sablon DTF, plastisol, bordir, dan seragam kerja di Cikampek, Karawang. Chat WhatsApp 0815-8677-5147.",
    canonical: "/",
    body: homeBody,
    jsonLd: [faqLd(homeFaq)],
    extraHead: `<script>window.TEESPRINT_PRICELIST=${JSON.stringify(pricelist)};</script><script>window.TEESPRINT_ULASAN=${JSON.stringify(ulasan.reviews)};</script>`,
    scripts: ["/assets/js/calculator.js", "/assets/js/b2b.js", "/assets/js/ulasan.js"]
  }));
  urls.push("/");

  write(path.join(dist, "harga/index.html"), layout({
    title: "Harga dan Kalkulator Resmi Teesprint",
    description: "Hitung estimasi harga kaos, jersey, polo, kemeja, dan sablon berdasarkan pricelist resmi Teesprint Juni 2026.",
    canonical: "/harga",
    body: `<section class="hero"><div class="wrap"><p class="eyebrow">Pricelist resmi</p><h1>Harga dan kalkulator resmi Teesprint</h1><p class="lead">Hitung estimasi sebelum chat admin. Angka mengikuti pricelist resmi ${esc(pricelist.version)}.</p></div></section>` + calculatorSection() + ctaBand(),
    extraHead: `<script>window.TEESPRINT_PRICELIST=${JSON.stringify(pricelist)};</script>`,
    scripts: ["/assets/js/calculator.js"]
  }));
  urls.push("/harga");

  write(path.join(dist, "penawaran/index.html"), layout({
    title: "Penawaran B2B Seragam Pabrik | Teesprint",
    description: "Formulir penawaran B2B untuk seragam pabrik, polo, dan kaos karyawan. Kirim ke WhatsApp Teesprint 0815-8677-5147.",
    canonical: "/penawaran",
    body: `<section class="hero"><div class="wrap"><p class="eyebrow">Pengadaan</p><h1>Penawaran B2B dan seragam pabrik</h1><p class="lead">Isi data kebutuhan, lalu kirim ke WhatsApp Teesprint.</p></div></section>` + b2bSection() + ctaBand(),
    scripts: ["/assets/js/b2b.js"]
  }));
  urls.push("/penawaran");

  write(path.join(dist, "portofolio/index.html"), layout({
    title: "Portofolio Produksi Teesprint",
    description: "Galeri foto asli kaos, polo, jersey, rompi, dan tempat produksi Teesprint di Cikampek.",
    canonical: "/portofolio",
    body: `<section class="section"><div class="wrap"><p class="eyebrow">Portofolio</p><h1>Hasil produksi Teesprint</h1><p class="lead">Foto diambil dari pekerjaan dan tempat produksi Teesprint.</p><div style="margin-top:20px">${galleryHtml(gallery)}</div></div></section>${reviewSection()}${ctaBand()}`,
  }));
  urls.push("/portofolio");

  write(path.join(dist, "layanan/index.html"), layout({
    title: "Layanan Kaos, Jersey, dan Seragam | Teesprint",
    description: "Daftar layanan Teesprint: seragam kerja pabrik, kaos sablon, jersey custom, polo bordir, dan kaos event.",
    canonical: "/layanan",
    body: `<section class="section"><div class="wrap"><p class="eyebrow">Layanan</p><h1>Layanan custom apparel Teesprint</h1><div class="grid-2" style="margin-top:20px">${pages.layanan.map((item) => `<a class="card link-card" href="/layanan/${item.slug}"><h2>${esc(item.title)}</h2><p class="muted">${esc(item.description)}</p></a>`).join("")}</div></div></section>${ctaBand()}`
  }));
  urls.push("/layanan");

  write(path.join(dist, "area/index.html"), layout({
    title: "Area Layanan Teesprint | Cikampek, Karawang, Purwakarta, Bekasi",
    description: "Teesprint melayani Cikampek, Karawang, Purwakarta, Bekasi, dan pengiriman ke seluruh Indonesia.",
    canonical: "/area",
    body: `<section class="section"><div class="wrap"><p class="eyebrow">Area</p><h1>Area layanan Teesprint</h1><div class="grid-2" style="margin-top:20px">${pages.area.map((item) => `<a class="card link-card" href="/area/${item.slug}"><h2>${esc(item.title)}</h2><p class="muted">${esc(item.description)}</p></a>`).join("")}</div></div></section>${ctaBand()}`
  }));
  urls.push("/area");

  write(path.join(dist, "artikel/index.html"), layout({
    title: "Artikel Kaos, Seragam, dan Jersey | Teesprint",
    description: "Tips memilih bahan seragam, beda sablon DTF dan plastisol, ukuran kaos, dan cara order jersey custom.",
    canonical: "/artikel",
    body: `<section class="section"><div class="wrap"><p class="eyebrow">Artikel</p><h1>Panduan order kaos dan seragam</h1><div class="article-list" style="margin-top:20px">${articles.map((item) => `<a class="card link-card" href="${item.url}"><h2>${esc(item.title)}</h2><p class="muted">${esc(item.description)}</p></a>`).join("")}</div></div></section>`,
    jsonLd: [{
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Artikel Teesprint",
      url: abs("/artikel")
    }]
  }));
  urls.push("/artikel");

  for (const article of articles) {
    write(path.join(dist, `artikel/${article.slug}/index.html`), layout({
      title: `${article.title} | Teesprint`,
      description: article.description,
      canonical: article.url,
      body: `<article class="section"><div class="wrap article-body"><p class="breadcrumbs"><a href="/">Beranda</a> / <a href="/artikel">Artikel</a></p><h1>${esc(article.title)}</h1><p class="muted">${esc(article.date)}</p>${article.html}<p style="margin-top:24px"><a href="/artikel">Kembali ke daftar artikel</a></p></div></article>${ctaBand()}`,
      jsonLd: [{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: article.title,
        description: article.description,
        datePublished: article.date,
        author: { "@type": "Organization", name: "Teesprint" },
        publisher: { "@type": "Organization", name: "Teesprint", logo: { "@type": "ImageObject", url: abs("/assets/img/logo.webp") } },
        mainEntityOfPage: abs(article.url)
      }]
    }));
    urls.push(article.url);
  }

  for (const item of pages.layanan) {
    const price = pricelist.publicHighlights[item.priceKey];
    write(path.join(dist, `layanan/${item.slug}/index.html`), layout({
      title: `${item.title} | Teesprint`,
      description: item.description,
      canonical: `/layanan/${item.slug}`,
      body: `<section class="hero"><div class="wrap"><p class="breadcrumbs"><a href="/">Beranda</a> / Layanan</p><p class="eyebrow">${esc(item.eyebrow)}</p><h1>${esc(item.h1)}</h1><p class="lead">${esc(item.intro)}</p>${price ? `<p><span class="price-chip">${esc(item.priceLabel)} ${rp(price)}</span></p>` : ""}<div class="hero-actions"><a class="btn btn-primary" href="${WA}" target="_blank" rel="noopener">Chat WhatsApp</a><a class="btn btn-secondary" href="/penawaran">Formulir B2B</a><a class="btn btn-ghost" href="/harga">Hitung harga</a></div></div></section>
      <section class="section"><div class="wrap grid-2">${item.sections.map((s) => `<article class="card"><h2>${esc(s.h)}</h2><p>${esc(s.p)}</p></article>`).join("")}</div></section>
      <section class="section section-alt"><div class="wrap"><h2>Halaman terkait</h2><p><a href="/layanan/kaos-sablon-cikampek">Kaos sablon Cikampek</a> · <a href="/area/karawang">Karawang</a> · <a href="/artikel">Artikel</a> · <a href="/portofolio">Portofolio</a></p></div></section>
      ${testimonialsSection({ limit: 3, reviews: matchingReviews(item.reviewKeywords), more: false })}
      ${faqHtml(item.faqs)}${ctaBand()}`,
      jsonLd: [faqLd(item.faqs), {
        "@context": "https://schema.org",
        "@type": "Service",
        name: item.title,
        description: item.description,
        provider: { "@type": "LocalBusiness", name: "Teesprint" },
        areaServed: site.areaServed
      }]
    }));
    urls.push(`/layanan/${item.slug}`);
  }

  for (const item of pages.area) {
    write(path.join(dist, `area/${item.slug}/index.html`), layout({
      title: `${item.title} | Teesprint`,
      description: item.description,
      canonical: `/area/${item.slug}`,
      body: `<section class="hero"><div class="wrap"><p class="breadcrumbs"><a href="/">Beranda</a> / Area</p><p class="eyebrow">${esc(item.eyebrow)}</p><h1>${esc(item.h1)}</h1><p class="lead">${esc(item.intro)}</p><div class="hero-actions"><a class="btn btn-primary" href="${WA}" target="_blank" rel="noopener">Chat WhatsApp</a><a class="btn btn-secondary" href="/penawaran">Formulir B2B</a></div></div></section>
      <section class="section"><div class="wrap grid-2">${item.sections.map((s) => `<article class="card"><h2>${esc(s.h)}</h2><p>${esc(s.p)}</p></article>`).join("")}</div></section>
      <section class="section section-alt"><div class="wrap"><h2>Layanan terkait</h2><p><a href="/layanan/seragam-kerja-pabrik-karawang">Seragam kerja pabrik</a> · <a href="/layanan/jersey-custom-karawang">Jersey custom</a> · <a href="/harga">Kalkulator harga</a></p></div></section>
      ${ctaBand()}`,
    }));
    urls.push(`/area/${item.slug}`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${abs(u === "/" ? "/" : u)}</loc></url>`).join("\n")}
</urlset>
`;
  write(path.join(dist, "sitemap.xml"), sitemap);
  write(path.join(dist, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
  write(path.join(dist, "health.json"), JSON.stringify({ ok: true, service: "teesprint-web", site: site.url }, null, 2));
  write(path.join(dist, "health/index.html"), layout({
    title: "Status situs Teesprint",
    description: "Halaman status sederhana untuk cek apakah situs Teesprint aktif.",
    canonical: "/health",
    body: `<section class="section"><div class="wrap card"><h1>Situs Teesprint aktif</h1><p>Jika halaman ini terbuka, beranda dan layanan Teesprint sedang bisa diakses.</p></div></section>`
  }));
  urls.push("/health");

  const forbidden = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (/\.(html|xml|txt|json|css|js|md)$/i.test(entry.name)) {
        const text = fs.readFileSync(p, "utf8");
        if (text.includes("Taman Senopati") || text.includes("—")) forbidden.push(p);
      }
    }
  };
  walk(dist);
  if (forbidden.length) {
    throw new Error("Konten terlarang ditemukan: " + forbidden.join(", "));
  }
  console.log("Built", urls.length, "pages");
}

build();
