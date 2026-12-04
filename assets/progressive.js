/* Desconto progressivo na página do produto ([data-cvz-progressive] na área de compra).
 * Valores da API pública de ofertas (já com a tabela de preço do cliente); sem oferta, nada aparece.
 * A barra acompanha a quantidade escolhida (ou a do carrinho); "Levar N" ajusta a quantidade. */
(window.cvzTheme = window.cvzTheme || {}).progressive = function (api) {
  "use strict";
  var sdk = api.sdk, esc = api.esc, money = api.money;
  var box = document.querySelector("[data-cvz-progressive]"), p = api.product;

  var num = function (v) { var n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isNaN(n) ? 0 : n; };

  // oferta progressiva que vale para o cliente (restrição não cumprida = nenhuma)
  function parse(d) {
    var list = (d && (d.results || d)) || [];
    var o = (Array.isArray(list) ? list : []).filter(function (x) { return x.progressive; })[0];
    if (!o) return null;
    var r = o.restrictions || [];
    if (r.some(function (x) { return x.satisfied === false; })) return null;
    return {
      quantity: Number(o.progressive.tier.quantity), base: num(o.progressive.base_price),
      final: num(o.progressive.tier.final_unit_price), limit: Number(o.progressive.limit_quantity) || 0,
      conditions: r.filter(function (x) { return x.satisfied == null; }).map(function (x) { return String(x.label); }),
    };
  }

  // total de q unidades: com limite, só as primeiras levam desconto (mesma conta da plataforma)
  function total(q, o) {
    var off = o.limit ? Math.min(q, o.limit) : q;
    return Math.round((o.base * q - (o.base - o.final) * off) * 100) / 100;
  }

  function html(o, q) {
    var target = o.quantity, cond = o.conditions.length
      ? '<p class="prog__cond">Desconto válido no checkout: ' + o.conditions.map(esc).join(" · ") + "</p>" : "";
    var bar = function (n) { return '<div class="prog__bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + target + '" aria-valuenow="' + n + '"><i style="width:' + Math.round(n / target * 100) + '%"></i></div>'; };
    if (q >= target) {
      var t = total(q, o);
      return '<p class="prog__head"><b>✓ Desconto progressivo ativado</b> <span>' + money(o.final) + " cada</span></p>" + bar(target) +
        '<p class="prog__foot"><span>' + q + " unid. · " + money(t) + "</span><span>economia de " + money(Math.round((o.base * q - t) * 100) / 100) + "</span></p>" + cond;
    }
    var left = target - q;
    return '<p class="prog__head"><b>Leve ' + target + " e pague " + money(o.final) + " cada</b></p>" + bar(q) +
      '<p class="prog__foot"><span>Falta' + (left > 1 ? "m " : " ") + left + " unidade" + (left > 1 ? "s" : "") +
      '</span><button type="button" data-q="' + target + '">Levar ' + target + "</button></p>" + cond;
  }

  if (box && p && p.sku) {
    var form = box.closest(".buy").querySelector("form[data-cvz-buy]");
    var input = form && form.elements.quantity;
    var inCart = function () { return form && form.querySelector(".qty"); };
    var qty = function () {
      var c = inCart();
      return Math.max(1, Number(c ? c.getAttribute("data-cvz-q") : input && input.value) || 1);
    };
    fetch("/api/v1/public/offers/?type_offer=9&skus=" + encodeURIComponent(p.sku) + "&storefront=1", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var o = parse(d);
        if (!o) return;
        var update = function () { box.innerHTML = html(o, qty()); };
        if (input) input.addEventListener("input", update);
        sdk.events.on("cart:updated", function () { requestAnimationFrame(update); });
        document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-cvz-step]")) setTimeout(update); });
        box.addEventListener("click", function (e) {
          var b = e.target.closest("[data-q]");
          if (!b) return;
          var n = Number(b.getAttribute("data-q"));
          var c = inCart();
          if (c) api.need("cart").then(function (m) { m.set(c.getAttribute("data-cvz-line"), n); });
          else if (input) input.value = n;
          update();
        });
        update();
      }, function () {});
  }
  return { parse: parse, total: total, html: html };
};
