/* Avise-me (produto indisponível): form[data-cvz-load="notify"] (GET <produto>/avise-me com sku,
 * name e email). Envia sem sair da página e mostra a resposta da loja no próprio form. */
(window.cvzTheme = window.cvzTheme || {}).notify = function (api) {
  "use strict";
  function submit(form) {
    var out = form.querySelector("[data-cvz-notify-out]");
    var btn = form.querySelector("button");
    btn.disabled = true;
    fetch(form.action + "?" + new URLSearchParams(new FormData(form)), { credentials: "same-origin", headers: { "X-Requested-With": "XMLHttpRequest" } })
      .then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (d) {
        out.textContent = (d && d.message) || "Pronto! Avisaremos quando chegar.";
        form.reset();
      }, function () { out.textContent = "Não foi possível cadastrar agora. Tente de novo."; })
      .then(function () { btn.disabled = false; });
  }
  return { submit: submit };
};
