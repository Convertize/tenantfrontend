/* Eventos do tema pelo SDK da plataforma (cvz). Sem SDK nada muda: os forms seguem o POST normal.
 * Marcações lidas: #cvz-product (JSON do produto), [data-cvz-search], [data-cvz-list] com
 * [data-cvz-item] (card, com data-cvz-product/-sku/-name/-price/-brand), form[data-cvz-buy], [data-cvz-cart-count], [data-cvz-status]. */
(function () {
  "use strict";
  var cvz = window.cvz;
  if (!cvz) return;
  var dl = (window.dataLayer = window.dataLayer || []);
  var $$ = function (sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); };
  var data = function (el) {
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  };
  // card: um data-cvz-* por campo
  var item = function (el) {
    var a = function (k) { return el.getAttribute("data-cvz-" + k) || ""; };
    return { product: Number(a("product")) || null, sku: Number(a("sku")) || null, name: a("name"), price: Number(a("price")) || 0, brand: a("brand") };
  };

  // item de lista no formato do plugin GA4 (item_id = sku ou produto)
  function gaItem(it, index, list) {
    var o = { item_id: String(it.sku || it.product), item_name: it.name || "", price: it.price || 0, index: index };
    if (it.brand) o.item_brand = it.brand;
    if (list) o.item_list_name = list;
    return o;
  }

  function pushList(event, items, list) {
    dl.push({ ecommerce: null });
    dl.push({ event: event, ecommerce: { item_list_name: list, items: items } });
  }

  cvz(function (sdk) {
    var el = document.getElementById("cvz-product");
    var product = el && data(el);
    if (product) sdk.events.emit("product:view", product);

    var search = document.querySelector("[data-cvz-search]");
    if (search) {
      sdk.events.emit("product:search", {
        query: search.getAttribute("data-cvz-search"),
        results: Number(search.getAttribute("data-cvz-total")) || 0,
      });
    }

    $$("[data-cvz-list]").forEach(function (list) {
      var name = list.getAttribute("data-cvz-list");
      var items = $$("[data-cvz-item]", list).map(function (x, i) { return gaItem(item(x), i, name); });
      if (items.length) pushList("view_item_list", items, name);
    });

    document.addEventListener("click", function (e) {
      var link = e.target.closest && e.target.closest("a");
      var card = link && link.closest("[data-cvz-item]");
      if (!card) return;
      var list = card.closest("[data-cvz-list]");
      var name = list ? list.getAttribute("data-cvz-list") : "";
      var index = list ? $$("[data-cvz-item]", list).indexOf(card) : 0;
      pushList("select_item", [gaItem(item(card), index, name)], name);
    });

    // "Comprar" pelo SDK; qualquer erro = o form segue o POST normal
    document.addEventListener("submit", function (e) {
      var form = e.target;
      if (!form.hasAttribute("data-cvz-buy") || form.cvzOff) return;
      var holder = form.closest("[data-cvz-item]");
      var it = holder ? item(holder) : product;
      if (!it) return;
      e.preventDefault();
      var submitter = e.submitter;
      var qty = Number(form.elements.quantity && form.elements.quantity.value) || 1;
      var body = it.sku ? { skus: [{ sku: it.sku, quantity: qty }] } : { products: [{ product: it.product, quantity: qty }] };
      form.setAttribute("aria-busy", "true");
      sdk.cart.add(body).then(function (cart) {
        form.removeAttribute("aria-busy");
        var n = cart && cart.totalizers && cart.totalizers.quantity;
        $$("[data-cvz-cart-count]").forEach(function (c) {
          c.lastChild.textContent = n;
          c.hidden = !n;
        });
        $$("[data-cvz-status]").forEach(function (s) { s.textContent = (it.name || "Produto") + " adicionado ao carrinho"; });
      }, function () {
        form.cvzOff = true;
        if (form.requestSubmit) form.requestSubmit(submitter); else form.submit();
      });
    });
  });
})();
