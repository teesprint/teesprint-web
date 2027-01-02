(function () {
  var form = document.getElementById("form-kalkulator-harga");
  if (!form || !window.TEESPRINT_PRICELIST) return;

  var P = window.TEESPRINT_PRICELIST.calculator;
  var WA_NUMBER = "6281586775147";
  var produkEl = document.getElementById("kh-produk");
  var jumlahEl = document.getElementById("kh-jumlah");
  var jumlahNote = document.getElementById("kh-jumlah-note");
  var hargaPcsEl = document.getElementById("kh-harga-pcs");
  var tierEl = document.getElementById("kh-tier");
  var totalEl = document.getElementById("kh-total");
  var breakdownEl = document.getElementById("kh-breakdown");
  var produkLabelEl = document.getElementById("kh-produk-label");
  var kirimWa = document.getElementById("kh-kirim-wa");
  var salinBtn = document.getElementById("kh-salin");
  var salinStatus = document.getElementById("kh-salin-status");
  var lastMessage = "";

  var PRODUK_LABEL = {
    dtf: P.dtf.label,
    plastisol: P.plastisol.label,
    "jersey-atasan": P.jerseyAtasan.label,
    "jersey-setelan": P.jerseySetelan.label,
    "jersey-baseball": P.jerseyBaseball.label,
    polo: P.polo.label,
    kemeja: P.kemeja.label,
    polos: P.polos.label
  };

  function $(id) { return document.getElementById(id); }
  function val(id) { return ($(id).value || "").trim(); }
  function checked(id) { return !!$(id).checked; }
  function formatRp(n) {
    return "Rp" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }
  function parseQty() {
    var raw = (jumlahEl.value || "").trim();
    var n = Number(raw);
    if (!raw || !isFinite(n) || Math.floor(n) !== n) return null;
    return n;
  }
  function minQtyFor(produk) {
    if (produk === "plastisol") return P.plastisol.minQty;
    if (produk === "kemeja") return P.kemeja.minQty;
    if (produk === "polo" && val("kh-polo-jenis") === "bordir") return P.polo.bordirMinQty;
    return 1;
  }
  function showPanels(produk) {
    form.querySelectorAll(".kh-opsi").forEach(function (panel) { panel.classList.add("hidden"); });
    var active = document.getElementById("kh-opsi-" + produk);
    if (active) active.classList.remove("hidden");
  }
  function setJumlahNote(message) {
    if (message) {
      jumlahNote.textContent = message;
      jumlahNote.classList.remove("hidden");
    } else {
      jumlahNote.textContent = "";
      jumlahNote.classList.add("hidden");
    }
  }
  function tierFromRanges(qty, ranges) {
    for (var i = 0; i < ranges.length; i++) {
      var t = ranges[i];
      if (qty >= t.min && (t.max == null || qty <= t.max)) return t;
    }
    return ranges[ranges.length - 1];
  }
  function addLine(lines, label, amount, always) {
    if (!always && !amount) return;
    lines.push({ label: label, amount: amount });
  }
  function fillDtfAreas() {
    var select = $("kh-dtf-area");
    if (!select || select.options.length) return;
    P.dtf.areas.forEach(function (area) {
      var opt = document.createElement("option");
      opt.value = area.id;
      opt.textContent = area.label + ", " + formatRp(area.harga);
      select.appendChild(opt);
    });
  }

  function hitung() {
    var produk = produkEl.value;
    var minQty = minQtyFor(produk);
    jumlahEl.min = String(minQty);
    showPanels(produk);

    var qty = parseQty();
    var note = "";
    if (qty == null || qty < 1) {
      note = "Masukkan jumlah pcs yang valid.";
      qty = minQty;
    } else if (qty < minQty) {
      note = "Minimal pemesanan " + minQty + " pcs untuk produk ini. Estimasi dihitung memakai " + minQty + " pcs.";
      qty = minQty;
    }
    setJumlahNote(note);

    var extraTitik = Number(val("kh-kemeja-titik") || "0");
    if (!isFinite(extraTitik) || extraTitik < 0) extraTitik = 0;
    if (extraTitik > 5) extraTitik = 5;
    extraTitik = Math.floor(extraTitik);

    var base = 0;
    var tierLabel = "";
    var lines = [];
    var optionLines = [];

    if (produk === "dtf") {
      var area = P.dtf.areas.find(function (item) { return item.id === val("kh-dtf-area"); }) || P.dtf.areas[0];
      base = area.harga;
      tierLabel = "Harga satuan / custom";
      addLine(lines, "Harga dasar " + area.label, base, true);
      if (val("kh-dtf-bahan") === "24s") addLine(lines, "Combed 24s", P.dtf.addon24s);
      if (val("kh-dtf-lengan") === "panjang") addLine(lines, "Lengan panjang", P.dtf.addonLenganPanjang);
      optionLines.push("Area sablon: " + area.label);
      optionLines.push("Bahan: " + (val("kh-dtf-bahan") === "24s" ? "Combed 24s" : "Combed 30s"));
      optionLines.push("Lengan: " + (val("kh-dtf-lengan") === "panjang" ? "Panjang" : "Pendek"));
    } else if (produk === "plastisol") {
      var warna = Number(val("kh-plastisol-warna") || "1");
      var pt = tierFromRanges(qty, P.plastisol.tiers);
      base = pt.harga[warna - 1];
      tierLabel = pt.label;
      addLine(lines, "Harga dasar Combed 30s, " + warna + " warna", base, true);
      if (val("kh-plastisol-bahan") === "24s") addLine(lines, "Combed 24s", P.plastisol.addon24s);
      if (val("kh-plastisol-lengan") === "panjang") addLine(lines, "Lengan panjang", P.plastisol.addonLenganPanjang);
      optionLines.push("Warna sablon: " + warna);
    } else if (produk === "jersey-atasan") {
      var jat = tierFromRanges(qty, P.jerseyAtasan.tiers);
      base = jat.harga;
      tierLabel = jat.label;
      addLine(lines, "Harga dasar Dryfit Premium", base, true);
      if (val("kh-ja-lengan") === "panjang") addLine(lines, "Lengan panjang", P.jerseyAtasan.addonLenganPanjang);
      if (val("kh-ja-kerah") === "v-wangki") addLine(lines, "Kerah V Wangki", P.jerseyAtasan.addonKerahV);
      if (val("kh-ja-kerah") === "wangki-kancing") addLine(lines, "Wangki Kancing", P.jerseyAtasan.addonWangkiKancing);
      if (checked("kh-ja-embos")) addLine(lines, "Bahan Dryfit Embos", P.jerseyAtasan.addonEmbos);
      if (checked("kh-ja-desain-luar")) {
        if (qty < P.jerseyAtasan.desainGratisMulai) addLine(lines, "Desain di luar katalog", P.jerseyAtasan.desainLuarKatalog);
        else addLine(lines, "Desain di luar katalog (gratis mulai 6 pcs)", 0, true);
      }
    } else if (produk === "jersey-setelan") {
      var jst = tierFromRanges(qty, P.jerseySetelan.tiers);
      base = jst.harga;
      tierLabel = jst.label;
      addLine(lines, "Harga dasar setelan", base, true);
      if (val("kh-js-lengan") === "panjang") addLine(lines, "Lengan panjang", P.jerseySetelan.addonLenganPanjang);
      if (checked("kh-js-embos")) addLine(lines, "Dryfit Embos Setelan", P.jerseySetelan.addonEmbos);
      if (checked("kh-js-boxy")) addLine(lines, "Cuttingan Boxy/Oversize", P.jerseySetelan.addonBoxy);
    } else if (produk === "jersey-baseball") {
      var jbt = tierFromRanges(qty, P.jerseyBaseball.tiers);
      base = jbt.harga;
      tierLabel = jbt.label;
      addLine(lines, "Harga dasar Milano / Brazil", base, true);
      if (val("kh-jb-bahan") === "lotto24") addLine(lines, "Bahan Lotto 24s", P.jerseyBaseball.addonLotto24);
      if (val("kh-jb-bahan") === "lotto20") addLine(lines, "Bahan Lotto 20s", P.jerseyBaseball.addonLotto20);
      if (checked("kh-jb-embos")) addLine(lines, "Dryfit Embos", P.jerseyBaseball.addonEmbos);
    } else if (produk === "polo") {
      var titik = Number(val("kh-polo-titik") || "1");
      var jenis = val("kh-polo-jenis");
      var poloTiers = jenis === "bordir" ? P.polo.bordir : P.polo.sablon;
      var pot = tierFromRanges(qty, poloTiers);
      base = pot.harga[titik - 1];
      tierLabel = pot.label;
      addLine(lines, "Harga dasar " + (jenis === "bordir" ? "bordir" : "sablon") + ", " + titik + " titik", base, true);
    } else if (produk === "kemeja") {
      var lenganPanjang = val("kh-kemeja-lengan") === "panjang";
      var kemejaHarga = lenganPanjang ? P.kemeja.panjang : P.kemeja.pendek;
      if (qty >= 24) {
        base = kemejaHarga["24"];
        tierLabel = "Tier 24+ pcs";
      } else {
        base = kemejaHarga["12"];
        tierLabel = "Tier 12 sampai 23 pcs";
      }
      addLine(lines, "Harga dasar lengan " + (lenganPanjang ? "panjang" : "pendek") + ", termasuk 3 titik bordir", base, true);
      if (extraTitik > 0) addLine(lines, "Tambahan " + extraTitik + " titik bordir", extraTitik * P.kemeja.addonTitik);
      if (checked("kh-kemeja-strip")) addLine(lines, "Strip Reflektif", P.kemeja.addonStrip);
    } else {
      var bahan = val("kh-polos-bahan");
      var lengan = val("kh-polos-lengan");
      var grosir = qty >= P.polos.grosirMin;
      var table = grosir ? P.polos.grosir : P.polos.ecer;
      base = table[bahan + "-" + lengan];
      tierLabel = grosir ? "Harga grosir 12+ pcs" : "Harga ecer di bawah 12 pcs";
      addLine(lines, "Harga dasar kaos polos", base, true);
    }

    var hargaPcs = base;
    for (var i = 1; i < lines.length; i++) hargaPcs += lines[i].amount;
    var total = hargaPcs * qty;

    produkLabelEl.textContent = PRODUK_LABEL[produk] || produk;
    hargaPcsEl.textContent = formatRp(hargaPcs);
    tierEl.textContent = tierLabel;
    totalEl.textContent = formatRp(total);

    breakdownEl.innerHTML = "";
    lines.forEach(function (line) {
      var li = document.createElement("li");
      var prefix = line.amount > 0 && line.label.indexOf("Harga dasar") !== 0 ? "+" : "";
      li.textContent = line.label + ": " + prefix + formatRp(line.amount);
      breakdownEl.appendChild(li);
    });
    var qtyLi = document.createElement("li");
    qtyLi.textContent = "Jumlah: " + qty + " pcs";
    breakdownEl.appendChild(qtyLi);

    var messageLines = [
      "Halo Teesprint, saya ingin konfirmasi estimasi harga. [Kode: WEB-HITUNG]",
      "Produk: " + (PRODUK_LABEL[produk] || produk)
    ].concat(optionLines).concat([
      "Jumlah: " + qty + " pcs",
      "Tier: " + tierLabel,
      "Harga per pcs: " + formatRp(hargaPcs),
      "Estimasi total: " + formatRp(total)
    ]);
    lastMessage = messageLines.join("\n");
    kirimWa.setAttribute("href", "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(lastMessage));
  }

  fillDtfAreas();
  produkEl.addEventListener("change", hitung);
  form.addEventListener("input", hitung);
  form.addEventListener("change", hitung);
  salinBtn.addEventListener("click", function () {
    if (!lastMessage) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastMessage).then(function () {
        salinStatus.textContent = "Rincian estimasi berhasil disalin.";
        salinStatus.classList.remove("hidden");
      });
    }
  });
  hitung();
})();
