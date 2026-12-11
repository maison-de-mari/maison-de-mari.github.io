/* Общее для страниц-вариантов: корзина в том же формате, что у сайта (localStorage "mdm-cart"),
   поэтому всё, что положили здесь, видно на /korzina/. */
(function () {
  var KEY = "mdm-cart";
  var subs = [];
  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
  }
  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
    subs.forEach(function (f) { f(list); });
  }
  window.MDMcart = {
    list: read,
    add: function (slug, label, price) {
      var list = read();
      var cur = list.find(function (i) { return i.slug === slug && i.label === label; });
      if (cur) cur.qty = Math.min(9, (cur.qty || 1) + 1);
      else list.push({ slug: slug, label: label, price: price, qty: 1 });
      write(list);
    },
    has: function (slug, label) {
      return read().some(function (i) { return i.slug === slug && i.label === label; });
    },
    count: function () { return read().reduce(function (s, i) { return s + (i.qty || 1); }, 0); },
    on: function (f) { subs.push(f); },
  };
  window.addEventListener("storage", function (e) { if (e.key === KEY) subs.forEach(function (f) { f(read()); }); });

  /* 225 000 сум: неразрывные пробелы, чтобы цена не рвалась */
  window.MDMsum = function (n) { return n.toLocaleString("ru-RU").replace(/\s/g, " "); };
  window.MDMml = function (label) { return label.replace("ml", "мл"); };
  window.MDMtg = function (text) { return "https://t.me/Maisondemari?text=" + encodeURIComponent(text); };

  /* счётчики корзины на странице: [data-cart-count] */
  function paint() {
    var n = window.MDMcart.count();
    document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = n; });
  }
  window.MDMcart.on(paint);
  document.addEventListener("DOMContentLoaded", paint);
})();
