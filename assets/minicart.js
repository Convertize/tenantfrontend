/* Mini-carrinho (desktop): abre no clique do carrinho do topo, no <dialog id="mini-cart"> do layout.
 * Itens com quantidade e remover, brindes, cupom, totais e "Finalizar pedido" (begin_checkout).
 * Ao abrir dispara "shown.bs.offcanvas" no #mini-cart: o plugin GA4 da plataforma manda o view_cart.
 * Recomendações no rodapé com data-recommendations no #mini-cart (data-recommendations-title/-limit/-intent). */
(window.cvzTheme = window.cvzTheme || {}).minicart = function (api) {
  "use strict";
  var sdk = api.sdk, esc = api.esc, money = api.money;
  var dlg = document.getElementById("mini-cart");
  var cartUrl = dlg.getAttribute("data-cart-url") || "/checkout/#/carrinho";
  var checkoutUrl = dlg.getAttribute("data-checkout-url") || "/checkout/";
  var couponOpen = false, cartMod;

  dlg.innerHTML = '<div class="drawer__head"><h2 id="mini-cart-title">Carrinho de compras</h2>' +
    '<a href="' + esc(cartUrl) + '">Ver carrinho</a>' +
    '<button type="button" class="drawer__x" data-close aria-label="Fechar">×</button></div>' +
    '<div class="drawer__body" aria-live="polite"></div><div class="drawer__foot" hidden></div>';
  var body = dlg.querySelector(".drawer__body"), foot = dlg.querySelector(".drawer__foot");

  function gifts(it) {
    return (it.gifts_items || []).map(function (offer) {
      return (offer.selected_items || []).map(function (g) {
        return '<p class="mc__gift">' + Number(g.quantity) + "x " + esc(g.sku_name) + " <b>Brinde</b></p>";
      }).join("");
    }).join("");
  }

  function line(it) {
    var promo = it.discount_value < it.total_price;
    var img = it.image ? String(it.image).replace("/small/", "/mini/") : "";
    return '<div class="mc__item">' +
      '<a class="mc__img" href="' + esc(it.url) + '" tabindex="-1" aria-hidden="true">' + (img ? '<img src="' + esc(img) + '" width="60" height="60" alt="">' : "") + "</a>" +
      '<div class="mc__info"><a href="' + esc(it.url) + '">' + esc(it.sku_name || it.name) + "</a>" +
      '<p class="mc__price">' + (promo ? "<s>" + money(it.total_price) + "</s> " : "") + "<b>" + money(promo ? it.discount_value : it.total_price) + "</b></p>" +
      (it.discount_value > 0 ? cartMod.stepper(it, it.sku_name) : "") + gifts(it) + "</div>" +
      (it.discount_value > 0 ? '<button type="button" class="mc__rm" data-cvz-remove="' + esc(it.id) + '" aria-label="Remover ' + esc(it.sku_name) + '"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button>' : "") +
      "</div>";
  }

  function coupon(codes) {
    if (codes.length) {
      return '<div class="mc__coupon"><span>Cupom de desconto:</span><span>' + codes.map(function (c) {
        return '<span class="mc__chip">' + esc(c) + ' <button type="button" data-coupon="' + esc(c) + '" aria-label="Remover cupom ' + esc(c) + '">×</button></span>';
      }).join(" ") + "</span></div>";
    }
    return couponOpen
      ? '<form class="mc__coupon"><label for="mc-cupom">Cupom de desconto:</label><input id="mc-cupom" name="code" autocomplete="off" required><button type="submit">OK</button></form>'
      : '<div class="mc__coupon"><span>Cupom de desconto:</span><button type="button" data-coupon-open>Adicionar</button></div>';
  }

  function render(cart) {
    var items = (cart && cart.items) || [], t = (cart && cart.totalizers) || {};
    var row = function (label, value, cls) { return "<div" + (cls ? ' class="' + cls + '"' : "") + "><dt>" + label + "</dt><dd>" + value + "</dd></div>"; };
    body.innerHTML = items.length ? items.map(line).join("")
      : '<div class="mc__empty"><p><b>Sua sacola está vazia</b></p><p>Que tal aproveitar nossas ofertas?</p><button type="button" class="btn" data-close>Continuar comprando</button></div>';
    foot.hidden = !items.length;
    if (!items.length) return;
    foot.innerHTML = coupon(cart.coupons || []) + '<dl class="mc__totals">' +
      row("Subtotal (" + Number(t.quantity || 0) + " itens)", money(t.total_price)) +
      row("Frete", money(t.shipping_total)) + row("Desconto", money(t.discount)) +
      row("Total", money(t.total_payment), "mc__total") + "</dl>" +
      '<a class="btn mc__go" href="' + esc(checkoutUrl) + '" data-cvz-checkout>Finalizar pedido <span aria-hidden="true">→</span></a>';
    if (couponOpen && !(cart.coupons || []).length) foot.querySelector("input").focus();
  }

  function couponAction(promise) {
    foot.setAttribute("aria-busy", "true");
    promise.then(function () { couponOpen = false; }, function (err) {
      var msgs = err && err.data && err.data.messages;
      api.toast(msgs && msgs.length ? msgs.map(function (m) { return esc(m.message); }).join("<br>") : "Não foi possível aplicar o cupom.");
    }).then(function () { foot.removeAttribute("aria-busy"); render(sdk.cart.getState()); });
  }

  // item do carrinho no formato GA4 (mesmo do plugin da plataforma)
  function gaItem(it, i) {
    var o = { item_id: String(it.sku), item_name: it.name || it.sku_name || "", price: Math.round((it.unit_price || 0) * 100) / 100, quantity: Number(it.quantity) || 1, index: i };
    if (it.brand) o.item_brand = it.brand;
    (it.categories || []).slice(0, 5).forEach(function (c, n) { o["item_category" + (n ? n + 1 : "")] = c; });
    return o;
  }

  dlg.addEventListener("click", function (e) {
    var t = e.target;
    if (t === dlg || t.closest("[data-close]")) return dlg.close();
    if (t.closest("[data-coupon-open]")) { couponOpen = true; return render(sdk.cart.getState()); }
    var rm = t.closest("[data-coupon]");
    if (rm) return couponAction(sdk.cart.removeCoupon(rm.getAttribute("data-coupon")));
    if (t.closest("[data-cvz-checkout]")) {
      var cart = sdk.cart.getState();
      api.ga("begin_checkout", {
        currency: (cart.localization && cart.localization.code) || "BRL",
        value: Math.round(((cart.totalizers && cart.totalizers.total_payment) || 0) * 100) / 100,
        coupon: (cart.coupons || []).join(",") || undefined,
        items: (cart.items || []).map(gaItem),
      });
    }
  });

  dlg.addEventListener("submit", function (e) {
    e.preventDefault();
    var code = e.target.elements.code.value.trim();
    if (code) couponAction(sdk.cart.addCoupon(code));
  });

  var recs = dlg.hasAttribute("data-recommendations") && document.createElement("div");
  if (recs) {
    recs.className = "drawer__recs";
    recs.setAttribute("data-cvz-recommendations", "");
    recs.setAttribute("data-anchor", "cart");
    recs.setAttribute("data-limit", dlg.getAttribute("data-recommendations-limit") || "3");
    recs.setAttribute("data-intent", dlg.getAttribute("data-recommendations-intent") || "related");
    recs.setAttribute("data-title", dlg.getAttribute("data-recommendations-title") || "Aproveite e leve também");
    recs.hidden = true;
    body.after(recs);
  }

  function open() {
    if (!dlg.open) dlg.showModal();
    return api.need("cart").then(function (m) {
      cartMod = m;
      return m.ready;
    }).then(function () {
      if (!dlg.cvzOn) {
        dlg.cvzOn = true;
        sdk.events.on("cart:updated", render);
        if (recs) api.need("recs").then(function (r) { r.hydrate(recs); });
      }
      render(sdk.cart.getState());
      dlg.dispatchEvent(new Event("shown.bs.offcanvas"));
    });
  }

  return { open: open, line: line, render: render };
};
