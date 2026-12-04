/* Simulação de frete na página do produto: form[data-cvz-load="freight"] (GET com sku e zipcode).
 * Máscara do CEP, quantidade da compra (ou a do carrinho) e opções de entrega com prazo e preço;
 * retiradas iguais em várias lojas viram uma só, como no checkout. */
(window.cvzTheme = window.cvzTheme || {}).freight = function (api) {
  "use strict";
  var esc = api.esc;
  var UNITS = { d: ["dia útil", "dias úteis"], h: ["hora", "horas"], m: ["minuto", "minutos"] };

  function html(data) {
    if (!Array.isArray(data) || !data.length) return '<p class="freight__err">Nenhuma opção de entrega encontrada para este CEP.</p>';
    var seen = {};
    return '<ul class="freight__list">' + data.filter(function (i) {
      if (!i.pickup_store) return true;
      var k = [i.label, i.absolute_value, i.delivery_time, i.time_format].join("|");
      return seen[k] ? false : (seen[k] = true);
    }).map(function (i) {
      var value = parseFloat(String(i.absolute_value).replace(/\./g, "").replace(",", ".")) || 0;
      var time = Number(i.delivery_time) || 0, u = UNITS[i.time_format] || UNITS.d;
      var when = i.pickup_store ? "Retirar na loja" : time > 0 ? "A partir de " + time + " " + u[time !== 1 ? 1 : 0] + "*" : "";
      return "<li><span><b>" + esc(i.label) + "</b>" + (when ? "<small>" + when + "</small>" : "") + "</span><b>" + (value > 0 ? api.money(value) : "Grátis") + "</b></li>";
    }).join("") + '</ul><small class="freight__note">*Prazo a partir do 1º dia útil após a confirmação do pagamento.</small>';
  }

  var mask = function (v) {
    var d = v.replace(/\D/g, "").slice(0, 8);
    return d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
  };
  document.addEventListener("input", function (e) {
    if (e.target.name === "zipcode" && e.target.closest('[data-cvz-load="freight"]')) e.target.value = mask(e.target.value);
  });

  function submit(form) {
    var out = form.querySelector("[data-cvz-freight-out]");
    var zip = form.elements.zipcode.value.replace(/\D/g, "");
    if (zip.length !== 8) { out.innerHTML = '<p class="freight__err">Informe um CEP válido com 8 dígitos.</p>'; return; }
    var buy = document.querySelector(".buy form[data-cvz-buy]");
    var c = buy && buy.querySelector(".qty");
    var q = Number(c ? c.getAttribute("data-cvz-q") : buy && buy.elements.quantity && buy.elements.quantity.value) || 1;
    var btn = form.querySelector("button");
    btn.disabled = true;
    out.innerHTML = "<p>Calculando frete...</p>";
    fetch(form.action + "?sku=" + encodeURIComponent(form.elements.sku.value) + "&quantity=" + q + "&zipcode=" + zip, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (d) { out.innerHTML = html(d); }, function () {
        out.innerHTML = '<p class="freight__err">Não foi possível calcular o frete. Verifique o CEP e tente novamente.</p>';
      })
      .then(function () { btn.disabled = false; });
  }

  return { submit: submit, html: html, mask: mask };
};
