/* Recomendações: [data-cvz-recommendations] vira uma prateleira com a API de recomendações da loja.
 * data-product (produto-âncora; padrão = o produto da página), data-limit (8), data-intent (related),
 * data-title; data-anchor="cart" segue o último produto posto no carrinho e some com o carrinho vazio
 * (é o modo do mini-carrinho). Os cards são os do tema: "Comprar", "no carrinho" e eventos de lista. */
(window.cvzTheme = window.cvzTheme || {}).recs = function (api) {
  "use strict";
  var sdk = api.sdk, esc = api.esc, money = api.money;
  var token = document.querySelector("input[name=csrfmiddlewaretoken]");
  var csrf = token ? token.value : "";

  function card(p) {
    var off = p.sale_price < p.unit_price;
    var url = esc(p.absolute_url);
    return '<li class="card" data-cvz-item data-cvz-product="' + esc(p.product) + '" data-cvz-sku="' + esc(p.id) + '" data-cvz-name="' + esc(p.name) +
      '" data-cvz-price="' + esc(p.sale_price) + '" data-cvz-brand="' + esc(p.brand || "") + '">' +
      '<div class="card__media"><a href="' + url + '" tabindex="-1" aria-hidden="true">' +
      (p.image ? '<img src="' + esc(p.image) + '" alt="" width="240" height="240" loading="lazy" decoding="async">' : "") + "</a>" +
      (p.has_stock === false ? "" : '<form method="post" action="' + url + '" data-cvz-buy><input type="hidden" name="csrfmiddlewaretoken" value="' + esc(csrf) +
        '"><input type="hidden" name="quantity" value="1"><button class="card__add" type="submit" name="add_cart" value="1" aria-label="Adicionar ' + esc(p.name) +
        ' ao carrinho"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></form>') +
      '</div><a class="card__name" href="' + url + '">' + esc(p.name) + "</a>" +
      '<div class="price">' + (off ? '<span class="price__off">−' + Math.round((1 - p.sale_price / p.unit_price) * 100) + '%</span><s class="price__was">' + money(p.unit_price) + "</s>" : "") +
      '<strong class="price__now">' + money(p.sale_price) + "</strong></div></li>";
  }

  function fill(box, id) {
    var seq = (box.cvzSeq = (box.cvzSeq || 0) + 1);
    var title = box.getAttribute("data-title") || "Você também pode gostar";
    var q = "?product_id=" + encodeURIComponent(id) + "&limit=" + encodeURIComponent(box.getAttribute("data-limit") || 8) +
      "&intent=" + encodeURIComponent(box.getAttribute("data-intent") || "related");
    return fetch("/api/v1/public/products/recommendations/" + q, { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (d) {
        if (seq !== box.cvzSeq) return;
        var ps = (d && d.products) || [];
        box.hidden = !ps.length;
        if (!ps.length) return;
        box.innerHTML = '<h2 class="recs__title">' + esc(title) + '</h2><ul class="recs__list" data-cvz-list="' + esc(title) + '">' + ps.map(card).join("") + "</ul>";
        api.viewList(box.lastChild);
        if (api.mark) api.mark();
      });
  }

  function hydrate(box) {
    if (box.cvzOn) return;
    box.cvzOn = true;
    if (box.getAttribute("data-anchor") !== "cart") {
      var id = box.getAttribute("data-product") || (api.product && api.product.product);
      if (id) fill(box, id); else box.hidden = true;
      return;
    }
    var last = null;
    sdk.events.on("cart:add_to_cart", function (added) { if (added && added[0]) last = added[0].product; });
    sdk.events.on("cart:updated", function (cart) {
      var items = ((cart && cart.items) || []).filter(function (x) { return !x.is_gift; });
      if (!items.length) { box.hidden = true; box.cvzFor = null; return; }
      var anchor = last || items[items.length - 1].product;
      if (anchor !== box.cvzFor) { box.cvzFor = anchor; fill(box, anchor); }
    });
  }

  api.$$("[data-cvz-recommendations]").forEach(hydrate);
  return { hydrate: hydrate, card: card };
};
