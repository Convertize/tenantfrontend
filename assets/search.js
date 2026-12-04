/* Busca com sugestão, no form[data-cvz-load="search"] (baixa ao focar o campo).
 * Campo vazio: últimas pesquisas (localStorage "cvz_last_search", o mesmo do tema convertizev1, com
 * apagar) e o menu "navbar-most-searched" da loja. Digitando: categorias e produtos de /busca/suggest/.
 * Ao buscar, o termo entra no início das últimas pesquisas. data-media no form = prefixo das imagens. */
(window.cvzTheme = window.cvzTheme || {}).search = function (api) {
  "use strict";
  var doc = document, esc = api.esc, KEY = "cvz_last_search";
  var form = doc.querySelector('form[data-cvz-load="search"]');
  var input = form.elements.q, media = form.getAttribute("data-media") || "/";
  var panel = doc.createElement("div"), most = null, timer, seq = 0;
  panel.className = "suggest";
  panel.id = "busca-sugestoes";
  panel.hidden = true;
  form.appendChild(panel);
  input.setAttribute("aria-controls", panel.id);
  input.setAttribute("aria-expanded", "false");

  function words() {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
  }
  function remember(word) {
    var list = words().filter(function (w) { return w !== word; });
    list.unshift(word);
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20))); } catch (e) {}
  }
  function forget(word) {
    try { localStorage.setItem(KEY, JSON.stringify(words().filter(function (w) { return w !== word; }))); } catch (e) {}
  }
  var find = function (w) { return form.action + "?q=" + encodeURIComponent(w); };

  function show(html) {
    panel.innerHTML = html;
    panel.hidden = !html;
    input.setAttribute("aria-expanded", String(!!html));
  }
  function close() { show(""); }

  function mostSearched(menu) {
    var m = menu && menu[0];
    if (!m || !m.json) return "";
    var link = function (i) { return !i.slug || i.slug === "#" ? find(i.title) : i.slug; };
    var text = m.json.filter(function (i) { return !i.image; }), imgs = m.json.filter(function (i) { return i.image; });
    return '<p class="suggest__h">' + esc(m.title) + "</p><ol>" + text.map(function (i) {
      return '<li><a href="' + esc(link(i)) + '">' + esc(i.title) + "</a></li>";
    }).join("") + "</ol>" + (imgs.length ? '<div class="suggest__imgs">' + imgs.map(function (i) {
      return '<a href="' + esc(link(i)) + '"' + (i.target ? ' target="_blank" rel="noreferrer"' : "") + '><img src="' + esc(media + i.image) + '" alt="' + esc(i.title) + '" loading="lazy"></a>';
    }).join("") + "</div>" : "");
  }

  function home() {
    var w = words().slice(0, 8);
    show((w.length ? '<p class="suggest__h">Últimas pesquisas</p><ul class="suggest__recent">' + w.map(function (x) {
      return '<li><a href="' + esc(find(x)) + '" data-word="' + esc(x) + '">' + esc(x) + '</a><button type="button" data-forget="' + esc(x) + '" aria-label="Apagar ' + esc(x) + ' das últimas pesquisas">×</button></li>';
    }).join("") + "</ul>" : "") + (most || ""));
    if (most === null) {
      most = "";
      fetch("/api/v1/public/menu/?name=navbar-most-searched", { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { most = mostSearched(d); if (!input.value.trim() && !panel.hidden) home(); }, function () {});
    }
  }

  function results(value, d) {
    var list = (d && d.result_list) || [];
    if (!list.length) return '<p class="suggest__none">Não encontramos nenhum resultado com <b>“' + esc(value) + '”</b></p>';
    return '<ul class="suggest__list">' + list.map(function (i) {
      if (i.type === "category") {
        var url = i.url.slice(-1) === "/" ? i.url : i.url + "/";
        return '<li><a href="' + esc(url) + '"><b>' + esc(value) + "</b> em <span>" + esc(i.name) + "</span></a></li>";
      }
      var off = i.price < i.unit_price;
      return '<li><a class="suggest__item" href="/' + esc(i.url) + '/p">' +
        (i.image ? '<img src="' + esc(media + i.image) + '" width="40" height="40" alt="">' : "<span></span>") +
        "<span>" + esc(i.name) + '<span class="suggest__price">' + (off ? "<s>" + api.money(i.unit_price) + "</s> " : "") + "<b>" + api.money(i.price) + "</b></span></span></a></li>";
    }).join("") + "</ul>";
  }

  function suggest() {
    var value = input.value.trim();
    clearTimeout(timer);
    if (!value) return home();
    var mine = ++seq;
    timer = setTimeout(function () {
      fetch("/busca/suggest/?query_term=" + encodeURIComponent(value), { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; })
        .then(function (d) { if (mine === seq && doc.activeElement === input) show(results(value, d)); });
    }, 300);
  }

  input.addEventListener("focus", suggest);
  input.addEventListener("input", suggest);
  form.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) { close(); input.focus(); }
  });
  doc.addEventListener("pointerdown", function (e) { if (!form.contains(e.target)) close(); });
  form.addEventListener("focusout", function (e) { if (e.relatedTarget && !form.contains(e.relatedTarget)) close(); });
  panel.addEventListener("click", function (e) {
    var f = e.target.closest("[data-forget]");
    if (f) { forget(f.getAttribute("data-forget")); home(); input.focus(); return; }
    var w = e.target.closest("[data-word]");
    if (w) remember(w.getAttribute("data-word"));
  });

  if (doc.activeElement === input) suggest();

  return {
    submit: function (f) {
      var value = f.elements.q.value.trim();
      if (value) remember(value);
      f.submit();
    },
    results: results, mostSearched: mostSearched,
  };
};
