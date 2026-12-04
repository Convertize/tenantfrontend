/* Favoritos (só cliente logado; sem login o coração é o link para entrar).
 * [data-cvz-wishlist="<sku>"]: aria-pressed = favorito. Estado no localStorage "cvz_favorites" (SDK),
 * o mesmo das páginas do tema convertizev1. Favoritar emite favorites:added (add_to_wishlist no GA4)
 * e oferece "Incluir na lista" (listas de presente do cliente). */
(window.cvzTheme = window.cvzTheme || {}).wishlist = function (api) {
  "use strict";
  var sdk = api.sdk, esc = api.esc, doc = document, dlg;

  function paint() {
    api.$$("[data-cvz-wishlist]").forEach(function (a) {
      a.setAttribute("role", "button");
      a.setAttribute("aria-pressed", sdk.favorites.isFavorite(a.getAttribute("data-cvz-wishlist")));
    });
  }

  // mensagem do retorno das listas, na ordem do tema convertizev1
  function listMessage(resp) {
    var has = function (action, fav) {
      return (resp || []).some(function (i) { return i.action === action && (i.giftlist === 0) === fav; });
    };
    return has("add", false) ? "Adicionado à lista com sucesso."
      : has("add", true) ? "Adicionado aos favoritos com sucesso."
      : has("remove", false) ? "Item removido da lista."
      : has("remove", true) ? "Item removido dos favoritos." : "";
  }

  function lists(sku) {
    if (!dlg) {
      dlg = doc.createElement("dialog");
      dlg.className = "lists";
      dlg.setAttribute("aria-labelledby", "lists-title");
      doc.body.appendChild(dlg);
      dlg.addEventListener("click", function (e) {
        if (e.target === dlg || e.target.closest("[data-close]")) dlg.close();
      });
      dlg.addEventListener("submit", function (e) {
        e.preventDefault();
        var form = e.target, sku = form.getAttribute("data-sku");
        var items = api.$$("input[name=list]", form).map(function (c) {
          return { giftlist: Number(c.value), action: c.checked ? "add" : "remove", sku: sku };
        });
        form.setAttribute("aria-busy", "true");
        sdk.favorites.updateGiftlists(items).then(function (resp) {
          dlg.close();
          var msg = listMessage(resp);
          if (msg) api.toast(msg);
        }, function () { api.toast("Não foi possível atualizar suas listas."); })
          .then(function () { form.removeAttribute("aria-busy"); });
      });
    }
    var head = '<div class="lists__head"><h2 id="lists-title">Adicionar a uma lista</h2><button type="button" data-close aria-label="Fechar">×</button></div>';
    dlg.innerHTML = head + "<p>Carregando...</p>";
    dlg.showModal();
    sdk.favorites.giftlists(sku).then(function (data) {
      dlg.innerHTML = head + '<form data-sku="' + esc(sku) + '">' + ((data && data.results) || []).map(function (l) {
        return '<label><input type="checkbox" name="list" value="' + esc(l.id) + '"' + (l.added ? " checked" : "") + "> " + esc(l.title) + "</label>";
      }).join("") + '<a href="/clientes/minha-central/lista-de-presente/?add">+ Adicionar uma nova lista</a><button class="btn" type="submit">Confirmar</button></form>';
    }, function () { dlg.innerHTML = head + "<p>Não foi possível carregar suas listas.</p>"; });
  }

  doc.addEventListener("click", function (e) {
    var t = e.target;
    var more = t.closest && t.closest("[data-cvz-lists]");
    if (more) return lists(more.getAttribute("data-cvz-lists"));
    var a = t.closest && t.closest("[data-cvz-wishlist]");
    if (!a) return;
    e.preventDefault();
    if (a.hasAttribute("aria-busy")) return;
    var sku = a.getAttribute("data-cvz-wishlist");
    a.setAttribute("aria-busy", "true");
    sdk.favorites.toggle(sku).then(function (action) {
      api.toast(action === "add"
        ? 'Adicionado aos favoritos. <button type="button" data-cvz-lists="' + esc(sku) + '">Incluir na lista</button>'
        : "Item removido dos favoritos.");
    }, function () { api.toast("Não foi possível alterar o favorito."); })
      .then(function () { a.removeAttribute("aria-busy"); });
  });

  sdk.events.on("favorites:updated", paint);
  paint();
  sdk.favorites.load().catch(function () {});
  return { listMessage: listMessage };
};
