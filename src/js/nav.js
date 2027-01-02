(function () {
  var btn = document.getElementById("menu-btn");
  var nav = document.getElementById("mobile-nav");
  if (!btn || !nav) return;
  btn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
})();

(function () {
  var bar = document.querySelector(".sticky-wa");
  if (!bar) return;
  function sync() {
    if (window.scrollY > 220) bar.classList.add("visible");
    else bar.classList.remove("visible");
  }
  window.addEventListener("scroll", sync, { passive: true });
  sync();
})();
