// node --test tests/*.test.js — assets/theme.js com um DOM mínimo de mentira (sem dependências)
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");

const code = fs.readFileSync(__dirname + "/../assets/theme.js", "utf8");

function el(attrs, extra) {
  return Object.assign({
    attrs, hidden: false, textContent: "", innerHTML: "",
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    hasAttribute: (k) => k in attrs,
    setAttribute(k, v) { attrs[k] = v; },
    removeAttribute(k) { delete attrs[k]; },
    closest: () => null, querySelectorAll: () => [],
  }, extra);
}

function run({ product, add, cookie = "", customer = false, wishlist = false, wide = true }) {
  const listeners = {}, emitted = [], added = [], scripts = [], on = {}, idle = [];
  const count = el({}, { lastChild: { textContent: "0" }, hidden: true });
  const status = el({}, { parentNode: null });
  const productEl = product && el({}, { textContent: JSON.stringify(product) });
  const body = el(customer ? { "data-cvz-customer": "" } : {}, { appendChild: (n) => { n.parentNode = body; } });
  status.parentNode = body;
  const document = {
    cookie, body,
    currentScript: el({}, { src: "/a/theme.js" }),
    getElementById: (id) => (id === "cvz-product" ? productEl : null),
    querySelector: (sel) => (sel === "[data-cvz-status]" ? status : sel === "[data-cvz-wishlist]" && wishlist ? el({}) : null),
    querySelectorAll: (sel) => (sel === "[data-cvz-cart-count]" ? [count] : []),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    createElement: () => ({}),
    head: { appendChild: (s) => scripts.push(s) },
  };
  const sdk = {
    events: {
      emit: (name, payload) => { emitted.push([name, payload]); (on[name] || []).forEach((f) => f(payload)); },
      on: (name, fn) => { (on[name] = on[name] || []).push(fn); },
    },
    cart: { add: (body) => { added.push(body); return add(body); } },
  };
  const removed = [];
  const window = { cvz: (cb) => cb(sdk), requestIdleCallback: (f) => idle.push(f) };
  const localStorage = { removeItem: (k) => removed.push(k) };
  const location = { pathname: "/", search: "", href: "http://loja/" };
  const matchMedia = () => ({ matches: wide });
  vm.runInNewContext(code, { window, document, JSON, Number, String, Intl, Promise, localStorage, location, matchMedia, setTimeout, clearTimeout });
  return { listeners, emitted, added, count, status, scripts, sdk, idle, removed, window, location, dataLayer: window.dataLayer };
}

// objetos do vm são de outro realm: compara pelo JSON
const plain = (x) => JSON.parse(JSON.stringify(x));
const PRODUCT = { type: "product", product: 195, sku: 401, name: "Dorflex", price: 12 };
const tick = () => new Promise((r) => setImmediate(r));

test("produto emite navigate:change e product:view com o JSON da página, sem API", () => {
  const { emitted } = run({ product: PRODUCT, add: () => Promise.resolve({}) });
  assert.deepStrictEqual(plain(emitted.map((e) => e[0])), ["navigate:change", "product:view"]);
  assert.strictEqual(plain(emitted[0][1]).view, "product");
  assert.deepStrictEqual(plain(emitted[1][1]), PRODUCT);
});

test("comprar no produto usa sdk.cart.add com o sku e avisa no status", async () => {
  const t = run({ product: PRODUCT, add: () => Promise.resolve({ totalizers: { quantity: 3 } }) });
  let prevented = false;
  const form = el({ "data-cvz-buy": "" }, { elements: { quantity: { value: "2" } } });
  t.listeners.submit({ target: form, preventDefault: () => { prevented = true; } });
  assert.ok(prevented);
  assert.deepStrictEqual(plain(t.added), [{ skus: [{ sku: 401, quantity: 2 }] }]);
  await tick();
  assert.match(t.status.innerHTML, /Dorflex adicionado/);
});

test("cart:updated atualiza o contador e, com itens, baixa a mecânica do carrinho (uma vez)", () => {
  const t = run({ add: () => Promise.resolve({}) });
  t.sdk.events.emit("cart:updated", { totalizers: { quantity: 3 } });
  t.sdk.events.emit("cart:updated", { totalizers: { quantity: 4 } });
  assert.strictEqual(t.count.lastChild.textContent, 4);
  assert.strictEqual(t.count.hidden, false);
  assert.deepStrictEqual(t.scripts.map((s) => s.src || s.href), ["/a/mechanics.css", "/a/cart.js"]);
  t.sdk.events.emit("cart:updated", {});
  assert.strictEqual(t.count.hidden, true);
});

test("depois da carga: com o cookie do carrinho baixa o carrinho; sem login limpa os favoritos", () => {
  const t = run({ add: () => Promise.resolve({}), cookie: "a=1; convertize_cart_id=abc" });
  assert.strictEqual(t.scripts.length, 0, "nada antes do idle");
  t.idle.forEach((f) => f());
  assert.deepStrictEqual(t.scripts.map((s) => s.src || s.href), ["/a/mechanics.css", "/a/cart.js"]);
  assert.deepStrictEqual(t.removed, ["cvz_favorites"]);
});

test("cliente logado com corações na página baixa os favoritos; sem carrinho nada mais", () => {
  const t = run({ add: () => Promise.resolve({}), customer: true, wishlist: true });
  t.idle.forEach((f) => f());
  assert.deepStrictEqual(t.scripts.map((s) => s.src || s.href), ["/a/mechanics.css", "/a/wishlist.js"]);
  assert.deepStrictEqual(t.removed, []);
});

test("form de mecânica: o envio espera a mecânica; se ela não baixa, segue o envio normal", async () => {
  const t = run({ add: () => Promise.resolve({}) });
  let sent = null, native = 0;
  const form = el({ "data-cvz-load": "search" }, { submit: () => { native++; } });
  t.listeners.submit({ target: form, preventDefault() {} });
  t.window.cvzTheme.search = () => ({ submit: (f) => { sent = f; } });
  t.scripts[1].onload();
  await tick();
  assert.strictEqual(sent, null, "espera o CSS das mecânicas");
  t.scripts[0].onload();
  await tick();
  assert.strictEqual(sent, form);
  // falha de rede: envio normal
  const t2 = run({ add: () => Promise.resolve({}) });
  const form2 = el({ "data-cvz-load": "search" }, { submit: () => { native++; } });
  t2.listeners.submit({ target: form2, preventDefault() {} });
  t2.scripts[1].onerror();
  await tick();
  assert.strictEqual(native, 1);
  assert.ok(form2.cvzOff);
});

test("card sem sku manda products; erro na API cai no POST normal do form", async () => {
  const t = run({ add: () => Promise.reject(new Error("400")) });
  let resubmitted = null;
  const card = el({ "data-cvz-item": "", "data-cvz-product": "7", "data-cvz-sku": "", "data-cvz-name": "X" });
  const form = el({ "data-cvz-buy": "" }, {
    elements: {}, closest: () => card, requestSubmit: (b) => { resubmitted = b; },
  });
  t.listeners.submit({ target: form, submitter: "BTN", preventDefault() {} });
  assert.deepStrictEqual(plain(t.added), [{ products: [{ product: 7, quantity: 1 }] }]);
  await tick();
  assert.strictEqual(resubmitted, "BTN");
  assert.ok(form.cvzOff);
  // o reenvio não é interceptado de novo
  t.listeners.submit({ target: form, preventDefault: () => assert.fail("interceptou de novo") });
});

test("carrinho do topo: na tela larga abre o mini-carrinho; na estreita o link navega", async () => {
  const link = el({ "data-cvz-load": "minicart", "data-cvz-media": "(min-width: 768px)" }, { href: "/checkout/#/carrinho" });
  link.closest = () => link;
  const t = run({ add: () => Promise.resolve({}) });
  let prevented = false, opened = 0;
  t.listeners.click({ target: link, preventDefault: () => { prevented = true; } });
  assert.ok(prevented);
  t.window.cvzTheme.minicart = () => ({ open: () => { opened++; } });
  t.scripts.forEach((s) => s.onload());
  await tick();
  assert.strictEqual(opened, 1);
  const t2 = run({ add: () => Promise.resolve({}), wide: false });
  t2.listeners.click({ target: link, preventDefault: () => assert.fail("no celular o link navega") });
  assert.strictEqual(t2.scripts.length, 0);
});

test("sem cvz (plataforma sem SDK) não faz nada", () => {
  const document = { addEventListener: () => assert.fail("não devia ouvir eventos") };
  vm.runInNewContext(code, { window: {}, document });
});

test("orçamento: núcleo com até 3 KB em gzip", () => {
  const size = require("node:zlib").gzipSync(code, { level: 9 }).length;
  assert.ok(size <= 3072, "theme.js com " + size + " bytes em gzip");
});
