/* "No carrinho": o form de compra (card, produto, recomendação) do item que já está no carrinho
 * vira o seletor de quantidade (− / quantidade / +; no 1, o − remove). Mesmo seletor do mini-carrinho.
 * Estado = carrinho da plataforma (cookie convertize_cart_id), o mesmo das páginas do tema convertizev1. */
(window.cvzTheme = window.cvzTheme || {}).cart = function (api) {
  "use strict";
  var sdk = api.sdk, doc = document, timers = {};

  // linha do carrinho de um card ({sku} ou {product}); brinde não conta
  function find(items, it) {
    for (var i = 0; i < items.length; i++) {
      var x = items[i];
      if (!x.is_gift && (it.sku ? Number(x.sku) === it.sku : Number(x.product) === it.product)) return x;
    }
    return null;
  }

  function stepper(line, name) {
    var label = name ? " " + api.esc(name) : "";
    return '<span class="qty" data-cvz-line="' + api.esc(line.id) + '" data-cvz-q="' + Number(line.quantity) + '"' +
      (line.manual_price != null ? " data-cvz-fixed" : "") + ">" +
      '<button type="button" data-cvz-step="-1" aria-label="' + (line.quantity > 1 ? "Diminuir" : "Remover") + label + '">' +
      '<span class="qty__minus" aria-hidden="true">−</span>' +
      '<svg class="qty__trash" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button>' +
      '<output aria-live="polite">' + Number(line.quantity) + "</output>" +
      '<button type="button" data-cvz-step="1" aria-label="Aumentar' + label + '">+</button></span>';
  }

  // mesma linha em vários lugares (card, produto, mini-carrinho): todos mostram a mesma quantidade
  function paint(id, q) {
    api.$$('.qty[data-cvz-line="' + id + '"]').forEach(function (box) {
      box.setAttribute("data-cvz-q", q);
      box.querySelector("output").textContent = q;
      box.firstChild.setAttribute("aria-label", (q > 1 ? "Diminuir" : "Remover") + box.firstChild.getAttribute("aria-label").replace(/^\S+/, ""));
    });
  }

  function mark(cart) {
    var items = (cart && cart.items) || [];
    api.$$("form[data-cvz-buy]").forEach(function (form) {
      var holder = form.closest("[data-cvz-item]");
      var it = holder ? api.item(holder) : api.product;
      var line = it && find(items, it);
      var box = form.querySelector(".qty");
      if (box && (!line || box.getAttribute("data-cvz-line") !== String(line.id))) { box.remove(); box = null; }
      if (!line) return form.removeAttribute("data-cvz-in-cart");
      form.setAttribute("data-cvz-in-cart", line.quantity);
      if (!box) form.insertAdjacentHTML("beforeend", stepper(line, it.name));
    });
    items.forEach(function (x) { if (!timers[x.id]) paint(x.id, x.quantity); });
  }

  function fail(err) {
    var msgs = err && err.data && err.data.messages;
    api.toast(msgs && msgs.length ? msgs.map(function (m) { return api.esc(m.message); }).join("<br>") : "Não foi possível alterar o carrinho.");
    mark(sdk.cart.getState());
  }

  function busy(id, on) {
    api.$$('.qty[data-cvz-line="' + id + '"]').forEach(function (b) {
      if (on) b.setAttribute("aria-busy", "true"); else b.removeAttribute("aria-busy");
    });
  }

  function run(id, promise) {
    busy(id, true);
    promise.catch(fail).then(function () { busy(id, false); });
  }

  // quantidade nova da linha: 0 remove na hora; o resto espera os cliques pararem (400 ms)
  function set(id, q) {
    var uuid = sdk.cart.getState().uuid;
    clearTimeout(timers[id]);
    delete timers[id];
    if (q < 1) return run(id, sdk.cart.remove(uuid, id));
    paint(id, q);
    timers[id] = setTimeout(function () {
      delete timers[id];
      run(id, sdk.cart.update(uuid, id, q));
    }, 400);
  }

  doc.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-cvz-step], [data-cvz-remove]");
    if (!b) return;
    e.preventDefault();
    if (b.hasAttribute("data-cvz-remove")) return set(b.getAttribute("data-cvz-remove"), 0);
    var box = b.closest(".qty");
    if (box.hasAttribute("data-cvz-fixed")) return;
    set(box.getAttribute("data-cvz-line"), Number(box.getAttribute("data-cvz-q")) + Number(b.getAttribute("data-cvz-step")));
  });

  // avisos do carrinho (estoque, cupom...) como no tema convertizev1; os de frete ficam para o checkout
  sdk.events.on("cart:updated", function (cart) {
    mark(cart);
    var msgs = ((cart && cart.messages) || []).filter(function (m) { return !/frete/i.test(m.message || ""); });
    if (msgs.length) api.toast(msgs.map(function (m) { return api.esc(m.message); }).join("<br>"));
  });
  api.mark = function () { mark(sdk.cart.getState()); };

  var ready = sdk.cart.getState().uuid ? Promise.resolve(sdk.cart.getState()) : sdk.cart.load().catch(function () { return {}; });
  return { ready: ready, stepper: stepper, find: find, set: set };
};
