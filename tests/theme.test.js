// node --test tests/theme.test.js — assets/theme.js com um DOM mínimo de mentira (sem dependências)
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");

const code = fs.readFileSync(__dirname + "/../assets/theme.js", "utf8");

function el(attrs, extra) {
  return Object.assign({
    attrs, hidden: false, textContent: "",
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    hasAttribute: (k) => k in attrs,
    setAttribute(k, v) { attrs[k] = v; },
    removeAttribute(k) { delete attrs[k]; },
    closest: () => null, querySelectorAll: () => [],
  }, extra);
}

function run({ product, add }) {
  const listeners = {}, emitted = [], added = [];
  const count = el({}, { lastChild: { textContent: "0" }, hidden: true });
  const status = el({});
  const productEl = product && el({}, { textContent: JSON.stringify(product) });
  const document = {
    getElementById: (id) => (id === "cvz-product" ? productEl : null),
    querySelector: () => null,
    querySelectorAll: (sel) => (sel === "[data-cvz-cart-count]" ? [count] : sel === "[data-cvz-status]" ? [status] : []),
    addEventListener: (type, fn) => { listeners[type] = fn; },
  };
  const sdk = {
    events: { emit: (name, payload) => emitted.push([name, payload]) },
    cart: { add: (body) => { added.push(body); return add(body); } },
  };
  const window = { cvz: (cb) => cb(sdk) };
  vm.runInNewContext(code, { window, document, JSON, Number, String });
  return { listeners, emitted, added, count, status, dataLayer: window.dataLayer };
}

// objetos do vm são de outro realm: compara pelo JSON
const plain = (x) => JSON.parse(JSON.stringify(x));
const PRODUCT = { type: "product", product: 195, sku: 401, name: "Dorflex", price: 12 };

test("produto emite product:view com o JSON da página, sem API", () => {
  const { emitted } = run({ product: PRODUCT, add: () => Promise.resolve({}) });
  assert.deepStrictEqual(plain(emitted), [["product:view", PRODUCT]]);
});

test("comprar no produto usa sdk.cart.add com o sku e atualiza o contador", async () => {
  const t = run({ product: PRODUCT, add: () => Promise.resolve({ totalizers: { quantity: 3 } }) });
  let prevented = false;
  const form = el({ "data-cvz-buy": "" }, { elements: { quantity: { value: "2" } } });
  t.listeners.submit({ target: form, preventDefault: () => { prevented = true; } });
  assert.ok(prevented);
  assert.deepStrictEqual(plain(t.added), [{ skus: [{ sku: 401, quantity: 2 }] }]);
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(t.count.lastChild.textContent, 3);
  assert.strictEqual(t.count.hidden, false);
  assert.match(t.status.textContent, /Dorflex adicionado/);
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
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(resubmitted, "BTN");
  assert.ok(form.cvzOff);
  // o reenvio não é interceptado de novo
  t.listeners.submit({ target: form, preventDefault: () => assert.fail("interceptou de novo") });
});

test("sem cvz (plataforma sem SDK) não faz nada", () => {
  const document = { addEventListener: () => assert.fail("não devia ouvir eventos") };
  vm.runInNewContext(code, { window: {}, document });
});
