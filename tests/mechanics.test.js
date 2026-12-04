// node --test tests/*.test.js — mecânicas de assets/ (cart, minicart, recs, search, wishlist, progressive, freight)
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");
const zlib = require("node:zlib");

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const money = (n) => "R$ " + Number(n || 0).toFixed(2).replace(".", ",");
const tick = () => new Promise((r) => setImmediate(r));
const plain = (x) => JSON.parse(JSON.stringify(x));

function el(attrs = {}, extra = {}) {
  return Object.assign({
    attrs, innerHTML: "", hidden: false, listeners: {},
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    hasAttribute: (k) => k in attrs,
    setAttribute(k, v) { attrs[k] = String(v); },
    removeAttribute(k) { delete attrs[k]; },
    addEventListener(t, f) { this.listeners[t] = f; },
    querySelector: () => null, querySelectorAll: () => [], appendChild() {}, after() {},
  }, extra);
}

function load(name, { document = el(), api = {}, globals = {} } = {}) {
  const window = {};
  const ctx = Object.assign({ window, document, Promise, JSON, Number, String, Math, Array, Event: class {}, encodeURIComponent, URLSearchParams, setTimeout, clearTimeout }, globals);
  vm.runInNewContext(fs.readFileSync(__dirname + "/../assets/" + name + ".js", "utf8"), ctx);
  const toasts = [];
  const full = Object.assign({ $$: () => [], esc, money, toast: (m) => toasts.push(m), ga() {}, viewList() {}, need: () => Promise.reject() }, api);
  return { mod: window.cvzTheme[name](full), api: full, toasts };
}

function fakeSdk(state = {}) {
  const on = {}, calls = [];
  return {
    calls,
    events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, emit: (n, p) => (on[n] || []).forEach((f) => f(p)) },
    cart: {
      getState: () => state, load: () => Promise.resolve(state),
      update: (...a) => { calls.push(["update", ...a]); return Promise.resolve(); },
      remove: (...a) => { calls.push(["remove", ...a]); return Promise.resolve(); },
    },
    favorites: { isFavorite: () => false, load: () => Promise.resolve([]) },
  };
}

test("orçamento: cada mecânica com até 3 KB em gzip", () => {
  for (const f of fs.readdirSync(__dirname + "/../assets").filter((f) => f.endsWith(".js"))) {
    const size = zlib.gzipSync(fs.readFileSync(__dirname + "/../assets/" + f), { level: 9 }).length;
    assert.ok(size <= 3072, f + " com " + size + " bytes em gzip");
  }
});

test("carrinho: acha a linha do card por sku ou produto, sem brinde; seletor escapa o nome", () => {
  const sdk = fakeSdk({ uuid: "u" });
  const { mod } = load("cart", { api: { sdk }, globals: { document: el() } });
  const items = [{ id: 1, sku: 401, product: 195, quantity: 2, is_gift: true }, { id: 2, sku: 401, product: 195, quantity: 3 }];
  assert.strictEqual(mod.find(items, { sku: 401 }).id, 2);
  assert.strictEqual(mod.find(items, { sku: null, product: 195 }).id, 2);
  assert.strictEqual(mod.find(items, { sku: 9 }), null);
  const html = mod.stepper({ id: 2, quantity: 1, manual_price: null }, '<img onerror=x>');
  assert.match(html, /data-cvz-q="1"/);
  assert.match(html, /aria-label="Remover &#60;img onerror=x&#62;"/);
  assert.doesNotMatch(html, /<img onerror/);
  assert.match(mod.stepper({ id: 2, quantity: 1, manual_price: 5 }), /data-cvz-fixed/);
});

test("carrinho: cliques seguidos viram um update só (400 ms); quantidade 0 remove na hora", async () => {
  const sdk = fakeSdk({ uuid: "u" });
  const timers = [];
  const { mod } = load("cart", { api: { sdk }, globals: { setTimeout: (f) => timers.push(f), clearTimeout() {} } });
  mod.set("9", 2);
  mod.set("9", 3);
  assert.deepStrictEqual(sdk.calls, []);
  timers.pop()();
  assert.deepStrictEqual(sdk.calls, [["update", "u", "9", 3]]);
  mod.set("9", 0);
  assert.deepStrictEqual(sdk.calls[1], ["remove", "u", "9"]);
});

test("mini-carrinho: itens escapados, preço de/por, brinde, rodapé com totais e checkout", async () => {
  const sdk = fakeSdk({
    uuid: "u", coupons: [],
    items: [{ id: 7, sku: 401, sku_name: "<b>Dorflex</b>", url: "/dorflex/p", image: "https://m/x/small/a.jpg", total_price: 25, discount_value: 12, quantity: 1,
      gifts_items: [{ selected_items: [{ quantity: 1, sku_name: "Brinde X" }] }] }],
    totalizers: { quantity: 1, total_price: 12, shipping_total: 0, discount: 0, total_payment: 12 },
  });
  const body = el(), foot = el({}, { querySelector: () => ({ focus() {} }) });
  let dispatched = null;
  const dlg = el({ "data-checkout-url": "/checkout/" }, {
    open: false, showModal() { this.open = true; },
    querySelector: (s) => (s === ".drawer__body" ? body : foot),
    dispatchEvent: (e) => { dispatched = e; },
  });
  const document = el({}, { getElementById: () => dlg });
  const cartMod = { ready: Promise.resolve(), stepper: (it) => "<STEP " + it.id + ">" };
  const { mod } = load("minicart", { document, api: { sdk, need: (n) => (n === "cart" ? Promise.resolve(cartMod) : Promise.reject()) } });
  await mod.open();
  assert.ok(dlg.open);
  assert.ok(dispatched, "shown.bs.offcanvas para o view_cart do plugin GA4");
  assert.match(body.innerHTML, /&#60;b&#62;Dorflex/);
  assert.doesNotMatch(body.innerHTML, /<b>Dorflex/);
  assert.match(body.innerHTML, /\/mini\/a\.jpg/);
  assert.match(body.innerHTML, /<s>R\$ 25,00<\/s> <b>R\$ 12,00<\/b>/);
  assert.match(body.innerHTML, /<STEP 7>/);
  assert.match(body.innerHTML, /1x Brinde X <b>Brinde<\/b>/);
  assert.strictEqual(foot.hidden, false);
  assert.match(foot.innerHTML, /Subtotal \(1 itens\)/);
  assert.match(foot.innerHTML, /href="\/checkout\/" data-cvz-checkout/);
  mod.render({ items: [] });
  assert.match(body.innerHTML, /Sua sacola está vazia/);
  assert.strictEqual(foot.hidden, true);
});

test("recomendações: card do tema com dados escapados, desconto e Comprar só com estoque", () => {
  const { mod } = load("recs", { api: { sdk: fakeSdk() } });
  const html = mod.card({ id: "400", product: "194", name: 'A"><x', unit_price: 20, sale_price: 15, absolute_url: "/a/p", image: "i.jpg" });
  assert.match(html, /data-cvz-sku="400"/);
  assert.match(html, /data-cvz-name="A&#34;&#62;&#60;x"/);
  assert.match(html, /−25%/);
  assert.match(html, /data-cvz-buy/);
  assert.doesNotMatch(mod.card({ id: 1, product: 1, name: "b", unit_price: 1, sale_price: 1, absolute_url: "/b/p", has_stock: false }), /data-cvz-buy/);
});

test("busca: sugestões de categoria e produto, vazio, e mais buscados sem link viram busca", () => {
  const input = el(), form = el({ "data-media": "https://m/" }, { action: "https://loja/busca/", elements: { q: input } });
  const document = el({}, { querySelector: () => form, createElement: () => el(), activeElement: null });
  const { mod } = load("search", { document, globals: { localStorage: { getItem: () => null, setItem() {} } } });
  const html = mod.results("dor", { result_list: [
    { type: "category", url: "/farmacia/dor", name: "farmacia" },
    { type: "sku", url: "dorflex", name: "Dorflex <i>", image: "p/a.jpg", price: 12, unit_price: 25 },
  ] });
  assert.match(html, /href="\/farmacia\/dor\/"><b>dor<\/b> em <span>farmacia/);
  assert.match(html, /href="\/dorflex\/p"/);
  assert.match(html, /src="https:\/\/m\/p\/a\.jpg"/);
  assert.match(html, /Dorflex &#60;i&#62;/);
  assert.match(html, /<s>R\$ 25,00<\/s>/);
  assert.match(mod.results("xyz", { result_list: [] }), /Não encontramos nenhum resultado com <b>“xyz”/);
  const most = mod.mostSearched([{ title: "Mais buscados", json: [{ title: "Dipirona", slug: "#" }, { title: "Ofertas", slug: "/ofertas/" }] }]);
  assert.match(most, /href="https:\/\/loja\/busca\/\?q=Dipirona"/);
  assert.match(most, /href="\/ofertas\/"/);
});

test("busca: o envio guarda o termo no início das últimas pesquisas (sem repetir)", () => {
  let saved = '["b","a"]', submitted = 0;
  const input = el(), form = el({}, { action: "/busca/", elements: { q: input } });
  const document = el({}, { querySelector: () => form, createElement: () => el(), activeElement: null });
  const { mod } = load("search", { document, globals: { localStorage: { getItem: () => saved, setItem: (k, v) => { assert.strictEqual(k, "cvz_last_search"); saved = v; } } } });
  mod.submit({ elements: { q: { value: " a " } }, submit: () => { submitted++; } });
  assert.deepStrictEqual(JSON.parse(saved), ["a", "b"]);
  assert.strictEqual(submitted, 1);
});

test("favoritos: mensagem das listas na ordem do tema convertizev1", () => {
  const { mod } = load("wishlist", { api: { sdk: fakeSdk() } });
  assert.strictEqual(mod.listMessage([{ action: "add", giftlist: 0 }, { action: "add", giftlist: 3 }]), "Adicionado à lista com sucesso.");
  assert.strictEqual(mod.listMessage([{ action: "add", giftlist: 0 }]), "Adicionado aos favoritos com sucesso.");
  assert.strictEqual(mod.listMessage([{ action: "remove", giftlist: 0 }]), "Item removido dos favoritos.");
  assert.strictEqual(mod.listMessage([]), "");
});

test("desconto progressivo: oferta válida, limite de unidades e textos da barra", () => {
  const { mod } = load("progressive", { api: { sdk: fakeSdk() }, document: el() });
  const api = { results: [{ id: 1, progressive: { tier: { quantity: 3, final_unit_price: "8,50" }, base_price: "10,00", limit_quantity: 4 }, restrictions: [{ label: "1ª compra", satisfied: null }] }] };
  const o = mod.parse(api);
  assert.deepStrictEqual(plain(o), { quantity: 3, base: 10, final: 8.5, limit: 4, conditions: ["1ª compra"] });
  assert.strictEqual(mod.parse({ results: [{ progressive: api.results[0].progressive, restrictions: [{ satisfied: false }] }] }), null);
  assert.strictEqual(mod.parse({ results: [] }), null);
  assert.strictEqual(mod.total(6, o), 54); // 4 com desconto (34) + 2 cheias (20)
  assert.match(mod.html(o, 1), /Leve 3 e pague R\$ 8,50 cada/);
  assert.match(mod.html(o, 1), /Faltam 2 unidades/);
  assert.match(mod.html(o, 2), /Falta 1 unidade</);
  assert.match(mod.html(o, 3), /Desconto progressivo ativado/);
  assert.match(mod.html(o, 3), /economia de R\$ 4,50/);
  assert.match(mod.html(o, 1), /Desconto válido no checkout: 1ª compra/);
});

test("frete: máscara do CEP, retiradas repetidas viram uma, grátis e prazo", () => {
  const { mod } = load("freight", { document: el() });
  assert.strictEqual(mod.mask("01310100"), "01310-100");
  assert.strictEqual(mod.mask("013a"), "013");
  const html = mod.html([
    { label: "PAC", absolute_value: "9,94", delivery_time: 1, time_format: "d" },
    { label: "Moto", absolute_value: "0,00", delivery_time: 2, time_format: "h" },
    { label: "Retirada", absolute_value: "0", pickup_store: 1 },
    { label: "Retirada", absolute_value: "0", pickup_store: 2 },
  ]);
  assert.match(html, /PAC<\/b><small>A partir de 1 dia útil\*<\/small><\/span><b>R\$ 9,94/);
  assert.match(html, /A partir de 2 horas\*<\/small><\/span><b>Grátis/);
  assert.strictEqual(html.split("Retirar na loja").length, 2);
  assert.match(mod.html([]), /Nenhuma opção de entrega/);
});
