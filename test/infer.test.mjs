import assert from "node:assert/strict";
import test from "node:test";

import { inferFromCaptures, inferFromHtml, inferFromUrl, toPanelDraft } from "../src/infer.mjs";
import { normalizePanel, validateParams } from "../src/panel.mjs";
import { buildTrace } from "../src/trace.mjs";
import { site } from "./fixtures.mjs";

const PAGE = `<!doctype html>
<html><body>
  <form id="order" action="/api/orders" method="post" aria-label="place an order">
    <input name="sku" type="text" required>
    <input name="quantity" type="number" required>
    <input name="gift" type="checkbox">
    <input type="hidden" name="token" value="opaque">
    <button type="submit">Order</button>
  </form>
  <form action="/search" method="get">
    <input name="q" type="search">
  </form>
  <form>
    <input name="note" type="text">
  </form>
  <script type="application/ld+json">
    {"@context":"https://schema.org","potentialAction":{
      "@type":"SearchAction",
      "target":"https://shop.example.com/search?q={search_term_string}",
      "query-input":"required name=search_term_string"}}
  </script>
</body></html>`;

const infer = (html = PAGE) => inferFromHtml(html, { origin: "https://shop.example.com" });

test("forms become candidate ports with typed parameters", () => {
  const { candidates } = infer();
  const order = candidates.find((candidate) => candidate.id === "order");

  assert.equal(order.kind, "write");
  assert.equal(order.confidence, "low");
  assert.equal(order.endpoint, "/api/orders");
  assert.deepEqual(order.parameters.properties, {
    gift: { type: "boolean" },
    quantity: { type: "number" },
    sku: { type: "string" },
  });
  assert.deepEqual(order.parameters.required, ["quantity", "sku"]);
  assert.ok(!("token" in order.parameters.properties), "hidden inputs are not agent parameters");
});

test("a GET form is a read and a POST form is a write", () => {
  const byId = Object.fromEntries(infer().candidates.map((candidate) => [candidate.id, candidate]));
  assert.equal(byId.search.kind, "read");
  assert.equal(byId.order.kind, "write");
});

test("ordinary forms and search metadata do not imply payment or deletion", () => {
  const { candidates } = infer();
  for (const candidate of candidates) {
    assert.ok(["read", "write"].includes(candidate.kind), `${candidate.id} is ${candidate.kind}`);
  }
});

test("a form without an action is marked very-low confidence and gets no endpoint", () => {
  const formless = infer().candidates.find((candidate) => candidate.id === "form");
  assert.equal(formless.confidence, "very-low");
  assert.equal(formless.endpoint, undefined);
});

test("a form wins over structured data with the same name", () => {
  const ids = infer().candidates.map((candidate) => candidate.id);
  assert.equal(ids.filter((id) => id === "search").length, 1);
  assert.ok(!ids.includes("search-2"));
});

test("structured data alone still yields a read port", () => {
  const html = `<script type="application/ld+json">{"potentialAction":{"@type":"SearchAction","target":"/find?q={q}"}}</script>`;
  const { candidates } = infer(html);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].kind, "read");
  assert.deepEqual(candidates[0].parameters.required, ["query"]);
  assert.equal(candidates[0].endpoint, undefined, "a URL template is not a callable endpoint");
  assert.match(candidates[0].evidence.join(" "), /templated/);
});

test("field names that cannot be represented are reported, not dropped silently", () => {
  const html = `<form id="profile" action="/profile" method="post">
    <input name="user[name]" type="text">
    <input name="email" type="email" required>
  </form>`;
  const inference = infer(html);

  assert.deepEqual(inference.candidates[0].parameters.properties, { email: { type: "string" } });
  assert.deepEqual(inference.candidates[0].unsupported, ["user[name]"]);
  assert.match(inference.notes.join(" "), /could not be represented/);
});

test("the draft is a valid panel and keeps writes behind user confirmation", () => {
  const draft = toPanelDraft(infer());
  const panel = normalizePanel(draft);

  assert.equal(panel.origin, "https://shop.example.com");
  for (const port of panel.ports.filter((entry) => entry.kind === "write")) {
    assert.equal(port.confirmation, "user");
    assert.equal(port.reversible, false);
  }
});

test("a page with nothing to infer produces no draft", () => {
  assert.equal(infer("<html><body><p>Hello</p></body></html>").candidates.length, 0);
  assert.throws(
    () => toPanelDraft(infer("<html></html>")),
    (error) => error.code === "hardwire_infer_failed",
  );
});

test("inferFromUrl fetches once and reports a non-200 page", async () => {
  const ok = await inferFromUrl("https://shop.example.com", {
    fetchImpl: site({ "/": { body: PAGE, type: "text/html" } }),
  });
  assert.equal(ok.candidates.length, 3);

  await assert.rejects(
    () => inferFromUrl("https://shop.example.com", { fetchImpl: site({}) }),
    (error) => error.code === "hardwire_infer_failed",
  );
});

test("invalid explicit network options are refused instead of replaced by defaults", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return new Response(PAGE, { headers: { 'content-type': 'text/html' } }); };
  for (const timeoutMs of [0, null, false, NaN]) {
    await assert.rejects(inferFromUrl('https://shop.example.com', { timeoutMs, fetchImpl }), { code: 'hardwire_probe_invalid' });
  }
  await assert.rejects(inferFromUrl('https://shop.example.com', { fetchImpl: null }), { code: 'hardwire_panel_invalid' });
  assert.equal(calls, 0);
});

test("inert templates and textarea contents never become operations or fields", () => {
  const html = `<!-- <script type="application/ld+json">{"@type":"SearchAction","target":"/commented"}</script> -->
    <template>
      <template><form id="nested" method="post" action="/nested"><input name="nested"></form></template>
      <form id="wizard" method="post" action="/wizard"><input name="step"></form>
      <script type="application/ld+json">{"@type":"SearchAction","target":"/search"}</script>
    </template>
    <form id="note" method="post" action="/note">
      <textarea name="body"><form id="fake" action="/fake"><input name="injected"></form></textarea>
      <button>Save</button>
    </form>`;
  const { candidates } = infer(html);

  assert.deepEqual(candidates.map((candidate) => candidate.id), ['note']);
  assert.deepEqual(candidates[0].parameters.properties, { body: { type: 'string' } });
  for (const ignored of ['commented', 'nested', 'wizard', 'search', 'fake']) {
    assert.ok(!candidates.some((candidate) => candidate.id === ignored), ignored);
  }
});

test("control limitations stay with one candidate and never enter the draft", () => {
  const plain = '<form id="simple" action="/simple"><input name="query"></form>';
  const report = infer(`<form id="custom" method="post" action="/apply">
    <input type="HIDDEN" name="privateMarker" value="sampleMarker">
    <input type="hidden" name="anotherMarker">
    <input type="file" name="documentMarker">
    <input type="radio" name="colour" value="red">
    <input type="radio" name="colour" value="blue">
    <input type="number" step="0.5" name="amount">
    <select name="unit"><option>kg</option></select>
  </form>${plain}`);
  const [custom, simple] = report.candidates;
  assert.equal(custom.reviewNotes.length, 4);
  assert.equal(new Set(custom.reviewNotes).size, 4);
  assert.equal(simple.reviewNotes, undefined);
  assert.doesNotMatch(JSON.stringify(report), /privateMarker|sampleMarker|anotherMarker|documentMarker/);
  const draft = toPanelDraft(report);
  assert.deepEqual(draft, toPanelDraft(infer(`<form id="custom" method="post" action="/apply">
    <input type="text" name="colour">
    <input type="number" name="amount">
    <input name="unit">
  </form>${plain}`)));
});

test("a required radio group is one string, and multiple selections are strings in a list", () => {
  const html = `<form method="post" action="/edit">
    ${'<input type="radio" name="plan" value="privateChoice" required>'.repeat(70)}
    <select name="topics" MULTIPLE required><option value="privateOption">Example</option></select>
    <input disabled="false" name="disabledMarker" required>
    <input type="checkbox" name="enabled">
  </form>`;
  const report = infer(html);
  assert.doesNotMatch(JSON.stringify(report), /privateChoice|privateOption|disabledMarker/);
  const [port] = toPanelDraft(report).ports;
  assert.deepEqual(port.parameters.required, ["plan", "topics"]);
  assert.equal(port.confirmation, "user");
  assert.equal(port.reversible, false);
  const valid = { plan: "example", topics: ["one", "two"], enabled: true };
  assert.deepEqual(validateParams(port, valid), valid);
  for (const patch of [{ plan: true }, { topics: "one" }, { topics: [false] }, { disabledMarker: "x" }]) {
    assert.throws(() => validateParams(port, { ...valid, ...patch }), { code: "hardwire_params_invalid" });
  }
});

test("duplicate controls preserve password redaction in either order and flag ambiguity", () => {
  const password = '<input type="password" name="entry" required>';
  const text = '<input name="entry">';
  for (const fields of [password + text, text + password, password + '<input type="radio" name="entry">'.repeat(2)]) {
    const report = infer(`<form>${fields}</form>`);
    const panel = toPanelDraft(report);
    const [port] = panel.ports;
    const trace = buildTrace({ panel, port, params: { entry: "syntheticMarker" }, at: "2026-12-07T09:00:00Z" });
    assert.equal(trace.params.entry, "[redacted]");
    assert.doesNotMatch(JSON.stringify(trace), /syntheticMarker/);
    assert.deepEqual(port.parameters.properties.entry, { type: "string", writeOnly: true });
    assert.deepEqual(port.parameters.required, ["entry"]);
    assert.match(report.candidates[0].reviewNotes.join(" "), /Repeated/);
  }
});

test("unknown control types cannot inherit a schema from Object.prototype", () => {
  const report = infer('<form><input type="constructor" name="query"></form>');
  assert.deepEqual(toPanelDraft(report).ports[0].parameters.properties.query, { type: "string" });
});

test("wrapping labels suggest reviewable flat names without importing form values", () => {
  const report = infer(`<form method="post">
    <label>Billing city <input name="address[city]" required value="privateMarker"></label>
    <label>Work email <input type="email" name="contact[email]"></label>
  </form>`);
  const [candidate] = report.candidates;
  const [port] = toPanelDraft(report).ports;
  assert.deepEqual(port.parameters.properties, { billingCity: { type: "string" }, workEmail: { type: "string" } });
  assert.deepEqual(port.parameters.required, ["billingCity"]);
  assert.equal(port.confirmation, "user");
  assert.equal(port.endpoint, undefined);
  assert.match(candidate.reviewNotes.join(" "), /address\[city\].*billingCity/);
  assert.doesNotMatch(JSON.stringify(report), /privateMarker/);
  assert.throws(() => validateParams(port, { "address[city]": "example" }), { code: "hardwire_params_invalid" });
});

test("alias conflicts never hide a real field and never depend on control order", () => {
  const wrapped = '<label>Home city <input name="address[city]" required></label>';
  const password = '<input name="homeCity" type="password">';
  for (const body of [wrapped + password, password + wrapped]) {
    const report = infer(`<form>${body}</form>`);
    assert.deepEqual(report.candidates[0].unsupported, ["address[city]"]);
    assert.deepEqual(toPanelDraft(report).ports[0].parameters.properties, { homeCity: { type: "string", writeOnly: true } });
  }
  for (const other of [wrapped.replace("address", "account"), wrapped.replace("Home", "Work")]) {
    const [candidate] = infer(`<form>${wrapped}${other}</form>`).candidates;
    assert.deepEqual(candidate.parameters.properties, {});
    assert.equal(candidate.unsupported.length, 2);
  }
});

test("missing or conflicting evidence and reserved paths never create aliases", () => {
  for (const control of [
    '<label>Other field <input name="a[name]"></label>',
    '<label>Full name <input name="a[name]" type="password"></label>',
    '<label>Full name <input name="a[name]"><input name="b[name]"></label>',
    '<label>Full name <input name="constructor[name]"></label>',
    '<label>Prototype <input name="a[prototype]"></label>',
    '<label>Full name <input name="a[b][name]"></label>',
    '<label>Full name <input name="a[name]">',
    '<label>Full name <input name="a[name]" disabled></label>',
    '<label>Full name <input name="a[name]" type="hidden"></label>',
  ]) {
    const [candidate] = infer(`<form>${control}</form>`).candidates;
    assert.deepEqual(candidate.parameters.properties, {}, control);
  }
});

test("financial cues raise the review floor without asserting payment or approval", () => {
  for (const body of [
    '<form method="post" action="/orders/charge?source=demo"></form>',
    '<form method="post"><input name="amount"><input name="currency"></form>',
  ]) {
    const report = infer(body);
    const [port] = toPanelDraft(report).ports;
    assert.equal(port.kind, "write");
    assert.equal(port.confirmation, "owner");
    assert.equal(port.reversible, false);
    assert.match(report.candidates[0].reviewNotes.join(" "), /financial/);
  }
  const ordinary = infer('<form action="/repay" method="post"><button>Pay</button></form>');
  assert.equal(toPanelDraft(ordinary).ports[0].confirmation, "user");
});

test("a separate declaration only binds literal same origin POST paths", () => {
  const paymentPolicy = { origin: "https://shop.example.com", paymentPosts: ["/orders/settle"] };
  const form = '<form method="post" action="/orders/settle"><input name="total" required></form>';
  const report = infer(form);
  const raw = toPanelDraft(report);
  const [bound] = toPanelDraft(report, { paymentPolicy }).ports;
  assert.equal(bound.kind, "payment");
  assert.equal(bound.confirmation, "owner");
  assert.equal(bound.reversible, false);
  assert.deepEqual(bound.parameters, raw.ports[0].parameters);
  assert.deepEqual(raw, toPanelDraft(report));
  assert.equal(raw.ports[0].kind, "write");
  for (const candidate of [
    inferFromHtml(form, { origin: "https://elsewhere.example" }),
    infer(form.replace('post', 'get')), infer(form.replace('post', 'put')),
    infer(form.replace('/orders/settle', 'https://elsewhere.example/orders/settle')),
    infer(form.replace('/orders/settle', '/orders/settle?x=1')),
    infer(form.replace('/orders/settle', '/orders/settle-more')),
    infer(form.replace('/orders/settle', '/other/../orders/settle')),
    infer(form.replace('<input', '<input formaction="/other"')),
    infer('<base href="https://elsewhere.example">' + form),
  ]) {
    assert.notEqual(toPanelDraft(candidate, { paymentPolicy }).ports[0].kind, "payment");
  }
  for (const bad of [null, { ...paymentPolicy, confirmation: "none" }, ...[
    [], ["/a", "/a"], ["//evil.example"], ["/a/../b"], ["/orders/*"], ["/a?q=1"], ["/a%2Fb"],
  ].map(paymentPosts => ({ ...paymentPolicy, paymentPosts }))]) {
    assert.throws(() => toPanelDraft(report, { paymentPolicy: bad }), { code: "hardwire_policy_invalid" });
  }
});

test("a matching fixed price and direct payment instruction require owner review without a declaration", () => {
  const form = `<form method="POST" action="/subscriptions/charge">
    <input name="amount" type="number" min="9.5" max="9.50" value="9.50" required>
    <select name="currency" required><option value="GBP">GBP</option></select>
    <button type="submit">Charge £9.50</button></form>`;
  for (const html of [form, form.replace("£", "GBP ")]) {
    const report = infer(html);
    assert.equal(report.candidates[0].kind, "payment");
    assert.equal(report.candidates[0].confidence, "low");
    assert.doesNotMatch(JSON.stringify(report), /9\.50/);
    const draft = toPanelDraft(report);
    assert.equal(draft.revision, "inferred/1");
    assert.equal(draft.ports[0].confirmation, "owner");
    assert.equal(draft.ports[0].reversible, false);
  }
  for (const html of [
    form.replace("£9.50", "£9.51"), form.replace("£", "€"), form.replace("Charge £", "Preview £"),
    form.replace('max="9.50"', 'max="10"'), form.replace("required", "disabled"),
    form.replace("<button", '<input type="submit"><button'), form.replace("<button", "<button disabled"),
    form.replace("<button", '<button formaction="/other"'), form.replace("POST", "GET"),
    form.replace("/subscriptions", "https://other.example"), form.replace("/charge", "/estimate"),
    form.replace("<option", '<option value="EUR">EUR</option><option'), form.replace("<select", "<select multiple"),
    form.replace("<select", '<input name="amount"><select'), '<base href="/">' + form,
    form.replace("<button", "<template><button").replace("</button>", "</button></template>"),
  ]) {
    assert.notEqual(toPanelDraft(infer(html)).ports[0].kind, "payment", html);
  }
});

test("purchase intent needs matching controls, a direct order route and a single buy instruction", () => {
  const form = `<form action="/store/orders" method="post">
    <input type="hidden" name="productId" value="never-copy-this">
    <input type="number" name="quantity" required>
    <button type="submit">Buy now</button></form>`;
  const report = infer(form);
  const [port] = toPanelDraft(report).ports;
  assert.equal(port.id, "place-order");
  assert.equal(port.kind, "payment");
  assert.equal(port.confirmation, "owner");
  assert.equal(port.reversible, false);
  assert.deepEqual(port.parameters.required, ["quantity"]);
  assert.doesNotMatch(JSON.stringify(report), /never-copy-this|productId/);
  assert.match(report.candidates[0].reviewNotes.join(" "), /total, currency/);
  const incomplete = toPanelDraft(infer(form.replace("productId", "csrf"))).ports[0];
  assert.equal(incomplete.kind, "write");
  assert.equal(incomplete.confirmation, "owner");
  const custom = form.replace("<form", '<form id="reserve-stock"');
  assert.equal(infer(custom).candidates[0].id, "reserve-stock");
  for (const html of [
    form.replace("Buy now", "Review cart"), form.replace("Buy now", "Buy now or cancel"),
    form.replace("productId", "csrf"), form.replace("required", ""), form.replace("number", "hidden"),
    form.replace("<button", "<button disabled"), form.replace("<button", "<button>Other</button><button"),
    form.replace("<button", '<button formaction="/pay"'), form.replace("post", "get"),
    form.replace("/store", "https://other.example"), form.replace("/orders", "/orders/preview"),
    form.replace("<button", '<input name="currency"><button'), form.replace("<form", "<form hidden"),
    '<base href="/">' + form,
  ]) {
    const [candidate] = infer(html).candidates;
    assert.notEqual(candidate.kind, "payment", html);
    assert.notEqual(candidate.id, "place-order", html);
  }
});

test("the owning form gets its linked controls and a single visible submit instruction", () => {
  const cart = '<form id="checkout" action="/orders" method="post"><input type="hidden" name="sku" value="private-item"></form>';
  const qty = '<input form="checkout" name="qty" type="number" required>';
  const submit = '<input form="checkout" type="submit" value="Buy now">';
  for (const html of [
    submit + cart + qty, qty + cart + '<button form="checkout">Place order</button>',
    cart.replace("</form>", '<button type="submit">Purchase</button></form>') + qty,
    cart + '<form action="/find">' + qty + submit + '<input name="term"></form>',
  ]) {
    const report = infer(html);
    const { ports } = toPanelDraft(report);
    const order = ports.find(port => port.id === "place-order");
    assert.deepEqual([order.id, order.kind, order.confirmation], ["place-order", "payment", "owner"]);
    assert.deepEqual(order.parameters.required, ["qty"]);
    if (html.includes("/find")) {
      const search = ports.find(port => port.id === "find");
      assert.deepEqual(Object.keys(search.parameters.properties), ["term"]);
    }
    assert.doesNotMatch(JSON.stringify(report), /private-item|Buy now/);
  }
  for (const button of [
    submit.replace("checkout", "unknown"), submit.replace("input", "input disabled"),
    submit.replace("input", "input hidden"), '<section inert>' + submit + '</section>',
    '<fieldset disabled>' + submit + '</fieldset>', '<template>' + submit + '</template>',
    '<button form="checkout" type="button">Buy</button>', '<button form="checkout" type="reset">Buy</button>',
    '<button form="checkout" commandfor="dialog">Buy</button>', '<input type="image" form="checkout" value="Buy">',
  ]) assert.equal(toPanelDraft(infer(cart + qty + button)).ports[0].kind, "write", button);
});

test("only hidden request tokens can accompany a purchase without changing its shape", () => {
  const cart = '<form action="/orders" method="post"><input type="hidden" name="sku"><input name="qty" type="number" required><button>Buy</button></form>';
  const withField = (name, type = "hidden") => cart.replace("<button>", `<input type="${type}" name="${name}" value="sensitive"><button>`);
  for (const name of ["csrf", "_csrf", "csrf_token", "authenticity_token", "csrfmiddlewaretoken", "__RequestVerificationToken"]) {
    const report = infer(cart + withField(name));
    const ports = toPanelDraft(report).ports;
    assert.deepEqual(ports.map(p => [p.id, p.kind, p.confirmation]), [["place-order", "payment", "owner"]]);
    assert.deepEqual(Object.keys(ports[0].parameters.properties), ["qty"]);
    assert.match(report.candidates[0].reviewNotes.join(" "), /Several order forms/);
    assert.doesNotMatch(JSON.stringify(report.candidates), /sensitive|csrf|authenticity_token|RequestVerification/i);
  }
  for (const html of [withField("amount"), withField("token"), withField("csrf_token", "text"), withField("csrf_extra")]) {
    const [port] = toPanelDraft(infer(html)).ports;
    assert.deepEqual([port.kind, port.confirmation], ["write", "owner"]);
  }
});

test("a single wrapped caption must agree with the button and have no competing content", () => {
  const cart = '<form method="post" action="/orders"><input type="hidden" name="sku"><input name="quantity" type="number" required>';
  const check = button => toPanelDraft(infer(cart + button + '</form>')).ports[0];
  assert.equal(check('<button aria-label="Buy now"> <span class="cta"> Buy now </span> </button>').kind, "payment");
  for (const button of [
    '<button><span hidden>Buy</span></button>', '<button><span aria-hidden="true">Buy</span></button>',
    '<button><span style="display:none">Buy</span></button>', '<button><span inert>Buy</span></button>',
    '<button>Do not <span>Buy</span></button>', '<button><span>Buy</span> later</button>',
    '<button><span>Buy</span><span>or quote</span></button>', '<button aria-label="Buy"></button>',
    '<button aria-disabled="true">Buy</button>', '<button aria-labelledby="another">Buy</button>',
  ]) assert.equal(check(button).kind, "write", button);
  for (const button of ['<button aria-label="Get a quote"><span>Buy</span></button>', '<button aria-label="Buy">Review</button>']) {
    const port = check(button);
    assert.deepEqual([port.kind, port.confirmation], ["write", "owner"]);
  }
});

test("a second submit choice blocks automatic payment even on the same route", () => {
  const cart = '<form id="checkout" action="/orders" method="post"><input type="hidden" name="sku"><input name="qty" type="number" required><button>Buy</button></form>';
  const quote = '<button form="checkout" name="mode" value="private-quote">Get a quote</button>';
  for (const html of [cart + quote, quote + cart, cart + '<input form="checkout" type="submit" value="private-quote">']) {
    const report = infer(html);
    const [port] = toPanelDraft(report).ports;
    assert.deepEqual([port.kind, port.confirmation, port.endpoint], ["write", "owner", "/orders"]);
    assert.match(report.candidates[0].reviewNotes.join(" "), /Multiple submit controls/);
    assert.doesNotMatch(JSON.stringify(report), /private-quote/);
  }
  assert.equal(toPanelDraft(infer(cart + quote.replace("checkout", "unrelated"))).ports[0].kind, "payment");
  assert.equal(toPanelDraft(infer(cart + '<input form="checkout" name="gift">')).ports[0].kind, "write");
  assert.equal(toPanelDraft(infer(cart.replace('name="qty"', 'form="elsewhere" name="qty"'))).ports[0].kind, "write");
  const duplicate = infer(cart + '<form id="checkout"></form>' + quote);
  assert.equal(duplicate.candidates[0].endpoint, undefined);
  assert.equal(duplicate.candidates[0].kind, "write");
});

test("price evidence follows the owned currency selection across form boundaries", () => {
  const form = `<form id="bill" method="post" action="/pay">
    <input name="amount" type="number" value="9" min="9" max="9" required>
    <select form="other"><option value="GBP">GBP</option></select>
    <button>Pay £9</button></form>`;
  const choice = '<select form="bill" name="currency" required><option value="GBP">GBP</option></select>';
  assert.equal(infer(form + choice).candidates[0].kind, "payment");
  for (const other of [choice.replaceAll("GBP", "EUR"), choice.replace("<option", "<option disabled")]) {
    assert.equal(infer(form + other).candidates[0].kind, "write");
  }
});

test("saved pages keep independent controls, trace repeated evidence and refuse conflicting writes", () => {
  const origin = "https://example.com";
  const search = '<form id="find" action="/find"><input name="q"></form>';
  const cart = '<form id="checkout" action="/orders" method="post"><input type="hidden" name="sku"><input name="qty" type="number" required><button>Buy</button></form>';
  const quote = '<button form="checkout">Get a quote</button>';
  const page = html => ({ origin, html });
  const report = inferFromCaptures([page(search + cart), page(search + quote)], { origin });
  assert.deepEqual(report.candidates.map(item => [item.id, item.pages]), [["find", [1, 2]], ["place-order", [1]]]);
  assert.deepEqual(toPanelDraft(report), toPanelDraft(inferFromHtml(search + cart, { origin })));
  const invalid = [
    [page(search)], Array(17).fill(page(search)), [page(search), { origin: "https://elsewhere.example", html: cart }],
    [page(search), { ...page(cart), policy: {} }], [page(search), page("é".repeat(256 * 1024))],
    [page(search), page(search.replace("q", "query"))], [page(cart), page(cart.replace("Buy", "Review"))],
  ];
  for (const pages of invalid) assert.throws(() => inferFromCaptures(pages, { origin }), { code: "hardwire_infer_failed" });
});

test("a standalone saved preference requires a boolean without implying reversibility or approval", () => {
  const form = `<form method="post" action="/account/settings">
    <input type="checkbox" name="alerts"><button type="submit">Update settings</button></form>`;
  const [port] = toPanelDraft(infer(form)).ports;
  assert.deepEqual(port.parameters.required, ["alerts"]);
  assert.equal(port.confirmation, "user");
  assert.equal(port.reversible, false);
  for (const alerts of [true, false]) assert.deepEqual(validateParams(port, { alerts }), { alerts });
  for (const input of [{}, { alerts: "false" }]) assert.throws(() => validateParams(port, input), { code: "hardwire_params_invalid" });
  for (const html of [form.replace("post", "get"), form.replace("Update settings", "Subscribe"),
    form.replace("checkbox", "text"), form.replace("settings", "register"),
    form.replace("<input", '<input value="yes"'), form.replace("<button", '<input name="extra"><button'),
    form.replace("<button", '<button formmethod="get"'), form.replace("alerts", "__proto__")]) {
    assert.deepEqual(toPanelDraft(infer(html)).ports[0].parameters.required, [], html);
  }
});

test("alternate submit destinations stay with their owning form and require review", () => {
  const cart = '<form id="cart" method="post" action="/orders"><input name="sku" type="hidden"><input name="qty" type="number" required><button type="submit">Buy</button></form>';
  const search = '<form id="find" action="/search"><input name="q"></form>';
  const quote = '<button title="Order total > estimate" form="cart" formaction="/private-quote">Get a quote</button>';
  const paymentPolicy = { origin: "https://shop.example.com", paymentPosts: ["/orders"] };
  for (const html of [quote + cart + search, cart + search + quote,
    cart + search.replace("</form>", quote + "</form>"),
    cart.replace("</form>", '<input type="image" formaction="/private-quote"></form>') + search]) {
    const report = infer(html);
    const [order, lookup] = toPanelDraft(report, { paymentPolicy }).ports;
    assert.equal(order.kind, "write");
    assert.equal(order.confirmation, "owner");
    assert.equal(order.endpoint, undefined);
    assert.match(report.candidates[0].reviewNotes.join(" "), /submit control overrides/i);
    assert.doesNotMatch(JSON.stringify(report), /private-quote/);
    assert.equal(lookup.kind, "read");
    assert.equal(lookup.endpoint, "/search");
  }
  for (const unused of [quote.replace('form="cart"', 'form="another"'),
    quote.replace("<button", "<button disabled"), quote.replace("<button", '<button type="reset"'),
    "<template>" + quote + "</template>"]) {
    assert.equal(toPanelDraft(infer(cart + unused)).ports[0].kind, "payment");
  }
  const post = '<input form="find" type="submit" formmethod="POST">';
  const alternate = '<button form="find" formaction="/other">Try another search</button>';
  for (const controls of [post + alternate, alternate + post]) {
    const [port] = toPanelDraft(infer(search + controls)).ports;
    assert.equal(port.kind, "write");
    assert.equal(port.confirmation, "owner");
    assert.equal(port.endpoint, undefined);
  }
  const [lookup] = toPanelDraft(infer(search + alternate)).ports;
  assert.equal(lookup.kind, "read");
  assert.equal(lookup.endpoint, undefined);
});
