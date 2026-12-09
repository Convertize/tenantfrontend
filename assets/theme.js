/* Núcleo do tema: eventos pelo SDK (cvz) e mecânicas sob demanda (assets/<nome>.js +
 * mechanics.css, window.cvzTheme.<nome> = function (api)). Sem SDK, forms e links normais. README: Mecânicas */
(function () {
  "use strict";
  var cvz = window.cvz;
  if (!cvz) return;
  var doc = document, me = doc.currentScript;
  var T = (window.cvzTheme = window.cvzTheme || {});
  var dl = (window.dataLayer = window.dataLayer || []);
  var $$ = function (sel, root) { return [].slice.call((root || doc).querySelectorAll(sel)); };
  var data = function (el) {
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  };
  var item = function (el) {
    var a = function (k) { return el.getAttribute("data-cvz-" + k) || ""; };
    return { product: Number(a("product")) || null, sku: Number(a("sku")) || null, name: a("name"), price: Number(a("price")) || 0, brand: a("brand") };
  };
  var money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; });
  };

  // item GA4 (item_id = sku ou produto)
  function gaItem(it, index, list) {
    var o = { item_id: String(it.sku || it.product), item_name: it.name || "", price: it.price || 0, index: index };
    if (it.brand) o.item_brand = it.brand;
    if (list) o.item_list_name = list;
    return o;
  }

  function ga(event, ecommerce) {
    dl.push({ ecommerce: null });
    dl.push({ event: event, ecommerce: ecommerce });
  }

  function viewList(list) {
    var name = list.getAttribute("data-cvz-list");
    var items = $$("[data-cvz-item]", list).map(function (x, i) { return gaItem(item(x), i, name); });
    if (items.length) ga("view_item_list", { item_list_name: name, items: items });
  }

  // aviso visível e falado; some sozinho
  var timer;
  function toast(html) {
    var s = doc.querySelector("[data-cvz-status]");
    if (!s) return;
    var host = doc.querySelector("dialog[open]") || doc.body;
    if (s.parentNode !== host) host.appendChild(s);
    s.innerHTML = html;
    clearTimeout(timer);
    timer = setTimeout(function () { s.textContent = ""; }, 6000);
  }

  // shortcut: módulos ao lado deste arquivo; com versão por arquivo, URLs no <script>
  var at = function (f) { return me.src.replace(/theme\.js/, f); };
  var mods = {}, css;
  function add(tag, k, url, ok, fail) {
    var n = doc.createElement(tag);
    n.rel = "stylesheet";
    n[k] = url;
    n.onload = ok;
    n.onerror = fail || ok;
    doc.head.appendChild(n);
  }
  function need(name) {
    css = css || new Promise(function (ok) { add("link", "href", at("mechanics.css"), ok); });
    return mods[name] || (mods[name] = new Promise(function (ok, fail) {
      add("script", "src", at(name + ".js"), ok, function () { delete mods[name]; fail(); });
    }).then(function () { return css; }).then(function () { return T[name](api); }));
  }

  var api = { $$: $$, item: item, esc: esc, money: function (n) { return money.format(n || 0); }, ga: ga, viewList: viewList, toast: toast, need: need };

  cvz(function (sdk) {
    api.sdk = sdk;
    var el = doc.getElementById("cvz-product");
    var product = (api.product = el && data(el));
    var search = doc.querySelector("[data-cvz-search]");
    sdk.events.emit("navigate:change", { view: product ? "product" : search && "search", path: location.pathname, query: location.search, url: location.href, title: doc.title, referrer: doc.referrer });
    if (product) sdk.events.emit("product:view", product);
    if (search) {
      sdk.events.emit("product:search", {
        query: search.getAttribute("data-cvz-search"),
        results: Number(search.getAttribute("data-cvz-total")) || 0,
      });
    }

    $$("[data-cvz-list]").forEach(viewList);

    // contador; com itens, entra o "no carrinho"
    sdk.events.on("cart:updated", function (cart) {
      var n = (cart && cart.totalizers && cart.totalizers.quantity) || 0;
      $$("[data-cvz-cart-count]").forEach(function (c) {
        c.lastChild.textContent = n;
        c.hidden = !n;
      });
      if (n) need("cart");
    });

    // depois da carga: carrinho (cookie da plataforma) e favoritos (logado)
    var idle = window.requestIdleCallback || setTimeout;
    idle(function () {
      if (/(^|; )convertize_cart_id=/.test(doc.cookie)) need("cart");
      if (!doc.body.hasAttribute("data-cvz-customer")) {
        try { localStorage.removeItem("cvz_favorites"); } catch (e) {}
      } else if (doc.querySelector("[data-cvz-wishlist]")) need("wishlist");
      if (product && doc.querySelector("[data-cvz-progressive]")) need("progressive");
    });

    // perto de aparecer na tela: recomendações e vídeo
    [["recommendations", "recs"], ["video", "video"]].forEach(function (m) {
      var els = $$("[data-cvz-" + m[0] + "]");
      if (!els.length || !window.IntersectionObserver) return;
      var io = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); need(m[1]); }
      }, { rootMargin: "400px" });
      els.forEach(function (r) { io.observe(r); });
    });

    // [data-cvz-load]: baixa no foco; link (com data-cvz-media) abre a mecânica; form, ela envia
    var mech = function (e) { var t = e.target; return t.closest && t.closest("[data-cvz-load]"); };
    doc.addEventListener("focusin", function (e) {
      var f = mech(e);
      if (f) need(f.getAttribute("data-cvz-load"));
    });

    doc.addEventListener("click", function (e) {
      var a = mech(e), m = a && a.getAttribute("data-cvz-media");
      if (a && a.href && !(e.ctrlKey || e.metaKey || e.shiftKey) && (!m || matchMedia(m).matches)) {
        e.preventDefault();
        return need(a.getAttribute("data-cvz-load")).then(function (x) { x.open(); }, function () { location.href = a.href; });
      }
      var link = e.target.closest && e.target.closest("a:not([data-cvz-wishlist])");
      var card = link && link.closest("[data-cvz-item]");
      if (!card) return;
      var list = card.closest("[data-cvz-list]");
      var name = list ? list.getAttribute("data-cvz-list") : "";
      var index = list ? $$("[data-cvz-item]", list).indexOf(card) : 0;
      ga("select_item", { item_list_name: name, items: [gaItem(item(card), index, name)] });
    });

    doc.addEventListener("submit", function (e) {
      var form = e.target;
      if (form.cvzOff) return;
      var n = form.getAttribute("data-cvz-load");
      if (n) {
        e.preventDefault();
        return need(n).then(function (m) { m.submit(form); }, function () { form.cvzOff = true; form.submit(); });
      }
      // "Comprar" pelo SDK; erro = POST normal
      if (!form.hasAttribute("data-cvz-buy")) return;
      var holder = form.closest("[data-cvz-item]");
      var it = holder ? item(holder) : product;
      if (!it) return;
      e.preventDefault();
      var submitter = e.submitter;
      var qty = Number(form.elements.quantity && form.elements.quantity.value) || 1;
      // card com variação: o carrinho acha o sku pelas opções escolhidas
      var opts = [].map.call(form.querySelectorAll('input[name^="option_"]:checked'), function (i) { return Number(i.value); });
      var body = opts.length ? { products: [{ product: it.product, quantity: qty, options: opts }] }
        : it.sku ? { skus: [{ sku: it.sku, quantity: qty }] } : { products: [{ product: it.product, quantity: qty }] };
      form.setAttribute("aria-busy", "true");
      sdk.cart.add(body).then(function () {
        form.removeAttribute("aria-busy");
        var pick = form.querySelector("details[open]");
        if (pick) pick.open = false;
        toast(esc(it.name || "Produto") + " adicionado ao carrinho");
      }, function () {
        form.cvzOff = true;
        if (form.requestSubmit) form.requestSubmit(submitter); else form.submit();
      });
    });
  });
})();
