(function () {
  var grid = document.getElementById("review-grid");
  var more = document.getElementById("review-more");
  var reviews = window.TEESPRINT_ULASAN;
  if (!grid || !more || !Array.isArray(reviews)) return;

  var shown = Number(grid.getAttribute("data-limit") || "9");

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function card(review) {
    var initial = esc((review.name || "?").trim().charAt(0).toUpperCase() || "?");
    var article = document.createElement("article");
    article.className = "card review-item";
    article.innerHTML =
      '<div class="review-head"><span class="review-avatar" aria-hidden="true">' + initial + "</span><div>" +
      '<p class="review-name">' + esc(review.name) + "</p>" +
      '<p class="review-stars" aria-label="5 dari 5 bintang">★★★★★</p></div></div>' +
      '<p class="review-text">' + esc(review.text).replace(/\n/g, "<br>") + "</p>" +
      '<p class="review-source">Ulasan dari Google</p>';
    return article;
  }

  more.addEventListener("click", function () {
    var next = reviews.slice(shown, shown + 9);
    next.forEach(function (review) { grid.appendChild(card(review)); });
    shown += next.length;
    if (shown >= reviews.length || next.length === 0) {
      more.classList.add("hidden");
      more.setAttribute("hidden", "");
    }
  });
})();
