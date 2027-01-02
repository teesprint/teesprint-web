(function () {
  var form = document.getElementById("form-penawaran-b2b");
  if (!form) return;

  var WA_NUMBER = "6281586775147";
  var fields = {
    namaPic: document.getElementById("b2b-nama-pic"),
    perusahaan: document.getElementById("b2b-perusahaan"),
    jenisProduk: document.getElementById("b2b-jenis-produk"),
    jumlah: document.getElementById("b2b-jumlah")
  };
  var tanggal = document.getElementById("b2b-tanggal");
  var catatan = document.getElementById("b2b-catatan");
  var konfirmasi = document.getElementById("b2b-konfirmasi");
  var bukaWa = document.getElementById("b2b-buka-wa");
  var salinBtn = document.getElementById("b2b-salin");
  var salinStatus = document.getElementById("b2b-salin-status");
  var lastMessage = "";

  function setError(input, message) {
    var errorEl = document.getElementById(input.getAttribute("aria-describedby"));
    if (message) {
      input.setAttribute("aria-invalid", "true");
      if (errorEl) {
        errorEl.textContent = message;
        errorEl.classList.remove("hidden");
      }
    } else {
      input.removeAttribute("aria-invalid");
      if (errorEl) {
        errorEl.textContent = "";
        errorEl.classList.add("hidden");
      }
    }
  }

  function validate() {
    var firstInvalid = null;
    var nama = (fields.namaPic.value || "").trim();
    var perusahaan = (fields.perusahaan.value || "").trim();
    var jenis = (fields.jenisProduk.value || "").trim();
    var jumlahRaw = (fields.jumlah.value || "").trim();
    var jumlah = Number(jumlahRaw);

    setError(fields.namaPic, nama ? "" : "Nama PIC wajib diisi.");
    if (!nama) firstInvalid = firstInvalid || fields.namaPic;
    setError(fields.perusahaan, perusahaan ? "" : "Nama perusahaan, pabrik, atau komunitas wajib diisi.");
    if (!perusahaan) firstInvalid = firstInvalid || fields.perusahaan;
    setError(fields.jenisProduk, jenis ? "" : "Jenis produk wajib dipilih.");
    if (!jenis) firstInvalid = firstInvalid || fields.jenisProduk;
    var jumlahOk = jumlahRaw && isFinite(jumlah) && jumlah >= 1 && Math.floor(jumlah) === jumlah;
    setError(fields.jumlah, jumlahOk ? "" : "Estimasi jumlah wajib diisi, minimal 1 pcs.");
    if (!jumlahOk) firstInvalid = firstInvalid || fields.jumlah;
    return firstInvalid;
  }

  function formatTanggal(value) {
    if (!value) return "";
    var parts = value.split("-");
    if (parts.length !== 3) return value;
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }

  function buildMessage() {
    var lines = [
      "Halo Teesprint, saya ingin meminta penawaran B2B/Seragam. [Kode: WEB-B2B]",
      "Nama PIC: " + fields.namaPic.value.trim(),
      "Perusahaan/Instansi: " + fields.perusahaan.value.trim(),
      "Jenis Produk: " + fields.jenisProduk.value.trim(),
      "Estimasi Jumlah: " + String(Number(fields.jumlah.value)) + " pcs"
    ];
    var tgl = (tanggal.value || "").trim();
    var note = (catatan.value || "").trim();
    if (tgl) lines.push("Target Tanggal: " + formatTanggal(tgl));
    if (note) lines.push("Catatan: " + note);
    return lines.join("\n");
  }

  function copyText(text, statusEl, okMsg) {
    function done(ok) {
      statusEl.textContent = ok ? okMsg : "Gagal menyalin. Silakan salin teks secara manual.";
      statusEl.classList.remove("hidden");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }).catch(function () { done(false); });
    } else {
      done(false);
    }
  }

  form.addEventListener("input", function () {
    if (form.querySelector("[aria-invalid='true']")) validate();
  });
  form.addEventListener("change", function () {
    if (form.querySelector("[aria-invalid='true']")) validate();
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var invalid = validate();
    if (invalid) {
      konfirmasi.classList.add("hidden");
      invalid.focus();
      return;
    }
    lastMessage = buildMessage();
    var url = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(lastMessage);
    bukaWa.setAttribute("href", url);
    konfirmasi.classList.remove("hidden");
    konfirmasi.scrollIntoView({ behavior: "smooth", block: "center" });
    window.open(url, "_blank", "noopener");
  });

  salinBtn.addEventListener("click", function () {
    if (!lastMessage) return;
    copyText(lastMessage, salinStatus, "Teks pesan berhasil disalin.");
  });
})();
