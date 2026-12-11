// Infer candidate ports from a live page.
//
// This is the part that works without cooperation: a site that published
// nothing still has forms and structured data, and those describe operations.
// A direct POST can express payment intent. Candidates never establish the
// endpoint's effect or grant approval. Publishers must verify every draft.
import { HardwireError, normalizeOrigin, normalizePanel, PANEL_LIMITS, PANEL_VERSION } from "./panel-schema.mjs";

export const INFERENCE_VERSION = "hardwire.inference/1";
const MAX_DEPTH = 6;
const MAX_HTML = 512 * 1024;

const ATTRIBUTE = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const FIELD_TYPES = Object.freeze({
  text: "string", search: "string", email: "string", url: "string", tel: "string",
  password: "string", date: "string", time: "string", "datetime-local": "string",
  month: "string", week: "string", color: "string",
  number: "number", range: "number",
  checkbox: "boolean", radio: "string",
});
const IGNORED_INPUTS = new Set(["submit", "button", "reset", "image", "file", "hidden"]);

function attributes(source) {
  const out = Object.create(null);
  for (const match of source.matchAll(ATTRIBUTE)) {
    const name = match[1].toLowerCase();
    if (!(name in out)) out[name] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return out;
}

function slug(value, fallback) {
  const clean = String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40).replace(/-+$/, "");
  if (!clean) return fallback;
  return /^[a-z]/.test(clean) ? clean : `port-${clean}`;
}

function lastSegment(action) {
  try {
    const path = new URL(action, "https://placeholder.invalid").pathname;
    return path.split("/").filter(Boolean).pop() ?? "";
  } catch {
    return "";
  }
}

function fieldSchema(type) {
  if (type === "password") return { type: "string", writeOnly: true };
  return { type: Object.hasOwn(FIELD_TYPES, type) ? FIELD_TYPES[type] : "string" };
}

const RESERVED = new Set(["__proto__", "constructor", "prototype"]);

// A label can suggest a flat draft key, never a path to assign into an object.
// Accept only one simple bracket pair and a matching, plain wrapping label.
function labelAlias(body, match, name, type) {
  if (!["text", "email", "tel", "url", "search"].includes(type)) return;
  const parts = /^([a-z][a-z0-9_]{0,39})\[([a-z][a-z0-9_]{0,39})\]$/i.exec(name);
  if (!parts || RESERVED.has(parts[1]) || RESERVED.has(parts[2])) return;
  const before = body.slice(Math.max(0, match.index - 96), match.index);
  const after = body.slice(match.index + match[0].length, match.index + match[0].length + 32);
  const label = /<label\s*>([^<>]{1,64})$/i.exec(before)?.[1].trim();
  if (!label || !/^\s*<\/label\s*>/i.test(after)) return;
  const words = label.toLowerCase().split(/\s+/);
  if (words.length > 5 || !words.every(word => /^[a-z]+$/.test(word))) return;
  if (words.at(-1) !== parts[2].toLowerCase()) return;
  const key = words.map((word, i) => i ? word[0].toUpperCase() + word.slice(1) : word).join("");
  if (!RESERVED.has(key)) return key;
}

// Use one explicit, plain submit instruction. Ignore ambiguous or inactive controls.
function submitCaption(body) {
  if (/<(?:fieldset|form)\b|\s(?:hidden|inert|form|disabled|aria-hidden)\b/i.test(body) ||
      [...body.matchAll(/<input\b([^>]*)>/gi)].some(match => /^(submit|image)$/i.test(attributes(match[1]).type))) return "";
  const buttons = [...body.matchAll(/<button\b([^>]*)>/gi)];
  if (buttons.length !== 1 || attributes(buttons[0][1]).type?.toLowerCase() !== "submit") return "";
  const start = buttons[0].index + buttons[0][0].length;
  return /^([^<>]{1,80})<\/button\s*>/i.exec(body.slice(start, start + 96))?.[1].trim() ?? "";
}

// A submitter can name its form from anywhere on the page. Keep only the
// association and whether its method could write. Override URLs stay private.
function* submitOverrides(source) {
  if (!/\bform(?:action|method)\b/i.test(source)) return;
  for (const match of source.matchAll(/<(button|input)\b((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const attrs = attributes(match[2]);
    if ("disabled" in attrs || !("formaction" in attrs || "formmethod" in attrs)) continue;
    const type = attrs.type?.toLowerCase();
    if (match[1].toLowerCase() === "input") {
      if (type !== "submit" && type !== "image") continue;
    } else if (type === "button" || type === "reset") continue;
    yield { owner: attrs.form, posts: attrs.formmethod?.toLowerCase() === "post" };
  }
}

// A purchase instruction and an order route must agree with the item and quantity.
// Hidden values are never copied into the report or used to build arguments.
function orderIntent(endpoint, controls) {
  if (!/^(?:\/[a-z0-9_~-]+)*\/orders\/?$/i.test(endpoint)) return false;
  const items = controls.filter(({ attrs }) => /^(?:sku|product_?id|item_?id)(?:\[\])?$/i.test(attrs.name));
  const counts = controls.filter(({ attrs }) => /^(qty|quantity)$/i.test(attrs.name));
  return controls.length === 2 && items.length === 1 && ["hidden", "text"].includes(items[0].type) &&
    counts.length === 1 && counts[0].type === "number" && "required" in counts[0].attrs;
}

// Recognize a displayed instruction to pay, never the server's behavior.
// Compare decimal strings without rounding. Do not return prices or hidden values.
function paymentIntent(body, controls, endpoint, caption) {
  if (!/^(?:\/[a-z0-9_~-]+)*\/(?:pay|charge)\/?$/i.test(endpoint)) return false;
  const price = /^(?:Pay|Charge)\s+(€|£|[A-Z]{3})\s*(\d{1,12}(?:\.\d{1,2})?)$/i.exec(caption);
  if (!price || !/[1-9]/.test(price[2])) return false;
  const currency = ({ "€": "EUR", "£": "GBP" })[price[1]] ?? price[1].toUpperCase();
  const amounts = controls.filter(item => item.attrs.name === "amount");
  const currencies = controls.filter(item => item.attrs.name === "currency");
  if (amounts.length !== 1 || currencies.length !== 1) return false;
  const { attrs, type } = amounts[0];
  const choice = currencies[0];
  if (type !== "number" || !("required" in attrs) || choice.tag !== "select" ||
      !("required" in choice.attrs) || "multiple" in choice.attrs) return false;
  const decimal = value => value?.replace(/\.00?$/, "").replace(/(\.\d)0$/, "$1");
  if (![attrs.value, attrs.min, attrs.max].every(value => decimal(value) === decimal(price[2]))) return false;
  if (body.match(/<select\b/gi)?.length !== 1) return false;
  const select = /<select\b[^>]*>([\s\S]*?)<\/select\s*>/i.exec(body);
  if (!select) return false;
  const option = /^\s*<option\b([^>]*)>\s*([A-Z]{3})\s*<\/option\s*>\s*$/i.exec(select[1]);
  return !!option && attributes(option[1]).value === currency && option[2] === currency;
}

function collectFields(body) {
  const properties = {};
  const required = new Set();
  const seen = new Map();
  const unsupported = [];
  // Report gaps once per form without returning hidden names or input values.
  const reviewNotes = new Set();
  const controls = [];
  const names = new Map();
  const aliases = new Map();
  // Reserve names across the whole form first, including later controls.
  const count = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
  for (const match of body.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) {
    const tag = match[1].toLowerCase();
    const attrs = attributes(match[2]);
    const name = attrs.name;
    if (!name) continue;
    const type = tag === "input" ? (attrs.type ?? "text").toLowerCase() : tag;
    count(names, name);
    const alias = tag === "input" ? labelAlias(body, match, name, type) : undefined;
    if (alias) count(aliases, alias);
    controls.push({ tag, attrs, type, alias });
  }
  for (const { tag, attrs, type, alias } of controls) {
    let name = attrs.name;
    if (Object.hasOwn(attrs, "disabled")) {
      reviewNotes.add("Disabled controls were omitted. Check when the app enables them.");
      continue;
    }
    if (type === "hidden") reviewNotes.add("Check omitted hidden inputs with the app owner.");
    if (type === "file") reviewNotes.add("File inputs are omitted. Review upload requirements.");
    if (IGNORED_INPUTS.has(type)) continue;
    if (alias && names.get(name) === 1 && !names.has(alias) && aliases.get(alias) === 1) {
      reviewNotes.add(`Confirm the field mapping ${name} → ${alias}.`);
      name = alias;
    }
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || RESERVED.has(name)) {
      unsupported.push(name);
      continue;
    }
    const multiple = tag === "select" && Object.hasOwn(attrs, "multiple");
    if (multiple) reviewNotes.add("Check allowed choices and how many selections the app accepts.");
    else if (tag === "select" || type === "radio") reviewNotes.add("Check allowed choices. The draft accepts any text.");
    if ((type === "number" || type === "range") && ["min", "max", "step"].some(key => Object.hasOwn(attrs, key))) {
      reviewNotes.add("Verify numeric limits, step size and units.");
    }
    // Radios share a single choice. Other repeated names are ambiguous.
    // A later control must never remove a password's redaction marker.
    if (seen.has(name)) {
      if (seen.get(name) !== "radio" || type !== "radio") {
        reviewNotes.add("Repeated field names need review. Check their types and submitted values.");
      }
      if (type === "password") properties[name] = fieldSchema(type);
    } else {
      seen.set(name, type);
      properties[name] = multiple ? { type: "array", items: { type: "string" } } : fieldSchema(type);
    }
    if ("required" in attrs) required.add(name);
  }
  return { controls, schema: { type: "object", properties, required: [...required].sort() }, unsupported, reviewNotes: [...reviewNotes] };
}

function walk(node, visit, depth = 0) {
  if (depth > MAX_DEPTH || node === null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const entry of node) walk(entry, visit, depth + 1);
    return;
  }
  visit(node);
  for (const value of Object.values(node)) walk(value, visit, depth + 1);
}

function actionTarget(action) {
  const target = action.target ?? action.url;
  if (typeof target === "string") return target;
  if (target && typeof target === "object") {
    return target.urlTemplate ?? target.url ?? target["@id"] ?? "";
  }
  return "";
}

function hasActionType(node) {
  const type = node["@type"];
  const values = Array.isArray(type) ? type : [type];
  return values.some((entry) => typeof entry === "string" && entry.endsWith("Action"));
}

/** Extract JSON-LD search actions, which describe reads without a form. */
function structuredActions(html) {
  const found = [];
  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let parsed;
    try {
      parsed = JSON.parse(match[1]);
    } catch {
      continue;
    }
    walk(parsed, (node) => {
      if (!hasActionType(node)) return;
      const raw = node["@type"];
      const type = Array.isArray(raw)
        ? raw.find((entry) => typeof entry === "string" && entry.endsWith("Action"))
        : raw;
      if (typeof type !== "string") return;
      // BuyAction, DeleteAction, etc. must never be recast as a read.
      if (!["SearchAction", "https://schema.org/SearchAction", "http://schema.org/SearchAction"].includes(type)) return;
      const target = actionTarget(node);
      if (typeof target !== "string" || !target) return;
      found.push({ type: "SearchAction", target, templated: target.includes("{") });
    });
  }
  return found;
}

/**
 * Turn a page into review candidates. Never infer reversibility or approval.
 */
export function inferFromHtml(html, { origin }) {
  if (typeof html !== "string") throw new HardwireError("hardwire_infer_failed", "html", "expected a string");
  origin = normalizeOrigin(origin);
  if (new TextEncoder().encode(html).byteLength > MAX_HTML) throw new HardwireError("hardwire_infer_failed", "html", "capture exceeds 512 KiB");
  const source = html.replace(/<!--[\s\S]*?-->/g, "");
  // Templates are inert until cloned, and textarea contents are raw text.
  // Remove them before matching so example markup is not read as a real form.
  // Strip innermost templates first; a greedy outer match would leave the tail.
  let visibleSource = source;
  for (let previous; visibleSource !== previous;) {
    previous = visibleSource;
    visibleSource = visibleSource.replace(/<template\b[^>]*>(?:(?!<template\b)[\s\S])*?<\/template>/gi, "");
  }
  const textSource = visibleSource.replace(/(<textarea\b[^>]*>)[\s\S]*?(<\/textarea>)/gi, "$1$2");
  const formsSource = textSource.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  const endpointFor = (action) => {
    if (!action || /[\u0000-\u0020\u007f\\#{}]/.test(action) || action.startsWith("//")) return undefined;
    try {
      const url = new URL(action, `${origin}/`);
      if (url.origin !== origin || url.username || url.password) return undefined;
      return `${url.pathname}${url.search}`;
    } catch { return undefined; }
  };

  const candidates = [];
  const used = new Map();
  const taken = new Set();
  const unsupportedNames = new Set();
  const unique = (base) => {
    let count = (used.get(base) ?? 0) + 1;
    let id = count === 1 ? base : `${base}-${count}`;
    while (taken.has(id)) id = `${base}-${++count}`;
    used.set(base, count);
    taken.add(id);
    return id;
  };

  const hasBase = /<base\b/i.test(formsSource);
  const overridesById = new Map();
  for (const { owner, posts } of submitOverrides(formsSource)) {
    if (owner) overridesById.set(owner, posts || overridesById.get(owner) === true);
  }
  for (const match of formsSource.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
    if (candidates.length >= PANEL_LIMITS.maxPorts) throw new HardwireError("hardwire_infer_failed", "html", "too many candidates");
    const attrs = attributes(match[1]);
    const method = (attrs.method ?? "get").toLowerCase();
    const action = attrs.action ?? "";
    let hasOverride = overridesById.has(attrs.id);
    let canPost = overridesById.get(attrs.id) === true;
    for (const { owner, posts } of submitOverrides(match[2])) {
      if (owner !== undefined) continue;
      hasOverride = true;
      canPost ||= posts;
    }
    const endpoint = hasOverride ? undefined : endpointFor(action);
    const label = attrs["aria-label"] || attrs.name || attrs.id || lastSegment(action) || "form";
    const idBase = attrs.id || attrs.name || lastSegment(action) || "form";
    const { controls, schema: fields, unsupported, reviewNotes } = collectFields(match[2]);
    const kind = method === "get" && !canPost ? "read" : "write";
    // Require literal destinations for stronger intent signals and policy matches.
    const directPost = method === "post" && endpoint && (action === endpoint || action === origin + endpoint)
      && !hasBase && !/\bform(?:action|method)\b/i.test(match[2]);
    const caption = directPost && !["hidden", "inert", "aria-hidden"].some(key => key in attrs)
      ? submitCaption(match[2]) : "";
    const purchase = /^(?:buy(?: now)?|purchase|place order)$/i.test(caption);
    const order = purchase && orderIntent(endpoint, controls);
    // Weak financial cues still require review even when the intent is unclear.
    const ownerReview = kind === "write" && (hasOverride || purchase ||
      /\/(pay|charge|checkout|purchase)\/?$/i.test(endpoint?.split("?")[0] ?? "") ||
      (Object.hasOwn(fields.properties, "amount") && Object.hasOwn(fields.properties, "currency"))
    );
    const payment = order || (!!caption && paymentIntent(match[2], controls, endpoint, caption));
    const baseId = slug(idBase, "submit");
    // Preserve application specific names. Replace only generic checkout labels.
    const id = unique(order && /^(?:checkout|orders|buy|purchase)$/.test(baseId) ? "place-order" : baseId);

    // A standalone preference update needs an explicit target state in JSON.
    // The application still has to specify how it encodes an unchecked box.
    if (!ownerReview && /^(?:save|update) (?:preferences?|settings?)$/i.test(caption) &&
        /^(?:\/[a-z0-9_~-]+)*\/(?:preferences|settings)\/?$/i.test(endpoint) &&
        controls.length === 1 && controls[0].type === "checkbox" && !("value" in controls[0].attrs) &&
        !fields.required.length && Object.keys(fields.properties).length === 1) {
      fields.required.push(controls[0].attrs.name);
      reviewNotes.push("Supply true or false explicitly. Verify how the app handles an unchecked box.");
    }
    if (order) reviewNotes.unshift("The purchase button, order destination, item and quantity suggest a payment. Verify the total, currency and required inputs before owner approval.");
    else if (payment) reviewNotes.unshift("The submit price matches the fixed amount and currency. Verify the financial effect and require owner approval.");
    else if (ownerReview && !hasOverride) reviewNotes.unshift("Possible financial action. Verify the effect and require owner approval.");
    if (hasOverride) reviewNotes.unshift("A submit control overrides the form destination or method. Review each submission before using the draft.");
    for (const name of unsupported) unsupportedNames.add(name);

    candidates.push({
      id,
      kind: payment ? "payment" : kind,
      ...(payment || ownerReview ? { confirmation: "owner" } : {}),
      ...(directPost ? { directPost: true } : {}),
      summary: order ? "Place an order. Verify the total and currency before approval." : `Submit the ${label} form.`,
      confidence: endpoint ? "low" : "very-low",
      evidence: [
        `form method=${method}${action ? ` action=${action}` : ""}`,
        `fields=${Object.keys(fields.properties).length}`,
        ...(unsupported.length ? [`unsupported=${unsupported.join(",")}`] : []),
        ...(hasOverride ? ["endpoint omitted: submit control override"] :
          action && !endpoint ? ["endpoint omitted: unsafe, cross-origin or unsupported URL"] : []),
      ],
      ...(unsupported.length ? { unsupported } : {}),
      ...(reviewNotes.length ? { reviewNotes } : {}),
      parameters: fields,
      ...(endpoint ? { endpoint } : {}),
    });
  }

  for (const action of structuredActions(textSource)) {
    if (candidates.length >= PANEL_LIMITS.maxPorts) throw new HardwireError("hardwire_infer_failed", "html", "too many candidates");
    const base = slug(action.type.replace(/Action$/, ""), "search");
    // A form is stronger evidence than structured data; do not shadow it.
    if (taken.has(base)) continue;
    const id = unique(base);
    candidates.push({
      id,
      kind: "read",
      summary: `Run the site's ${action.type.replace(/Action$/, "").toLowerCase()} action.`,
      confidence: "low",
      evidence: [
        `json-ld ${action.type}`,
        `target=${action.target}`,
        ...(action.templated ? ["templated target; endpoint omitted"] : []),
      ],
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "Search terms." } },
        required: ["query"],
      },
      // A URL template is not callable as written, so it is not offered as one.
      ...(!action.templated && endpointFor(action.target) ? { endpoint: endpointFor(action.target) } : {}),
    });
  }

  return {
    inference: INFERENCE_VERSION,
    origin,
    candidates,
    notes: [
      "Candidates are low-confidence guesses from markup, not a published contract.",
      "Payment intent always requires owner review. Destructive effects are never inferred.",
      "Effect labels are guesses, not safety guarantees; a GET form can still mutate data.",
      "This static parser does not execute JavaScript or reproduce browser form submission. Hidden fields, CSRF tokens, radio groups and custom widgets require review.",
      "Every candidate must be confirmed by the publisher before it is trusted.",
      ...(unsupportedNames.size
        ? [`${unsupportedNames.size} field name(s) could not be represented: ${[...unsupportedNames].sort().join(", ")}`]
        : []),
    ],
  };
}

// A caller may explicitly declare exact payment routes. This binding can only
// strengthen a write. It supplies no inputs, handler, approval or reversibility.
export function normalizePaymentPolicy(policy) {
  const invalid = () => { throw new HardwireError("hardwire_policy_invalid", "policy", "expected an origin and unique literal POST paths"); };
  if (!policy || typeof policy !== "object" || Array.isArray(policy) ||
      !Object.hasOwn(policy, "origin") || !Object.hasOwn(policy, "paymentPosts") ||
      Object.keys(policy).length !== 2) invalid();
  const origin = normalizeOrigin(policy.origin);
  const paths = policy.paymentPosts;
  if (!Array.isArray(paths) || !paths.length || paths.length > PANEL_LIMITS.maxPorts) invalid();
  for (const path of paths) {
    if (typeof path !== "string" || path.length > 2048 || !/^\/[a-z0-9_.~-]+(?:\/[a-z0-9_.~-]+)*\/?$/i.test(path)
        || new URL(path, origin).pathname !== path) invalid();
  }
  if (new Set(paths).size !== paths.length) invalid();
  return { origin, paymentPosts: [...paths] };
}

export function declaredPaymentIds(inference, paymentPolicy) {
  if (paymentPolicy === undefined) return new Set();
  const policy = normalizePaymentPolicy(paymentPolicy);
  if (policy.origin !== inference.origin) return new Set();
  return new Set(inference.candidates.filter(candidate =>
    ["write", "payment"].includes(candidate.kind) && candidate.directPost === true &&
    policy.paymentPosts.includes(candidate.endpoint)).map(candidate => candidate.id));
}

/** Build a review draft. Static guesses remain separate from caller declarations. */
export function toPanelDraft(inference, { paymentPolicy } = {}) {
  const declarations = declaredPaymentIds(inference, paymentPolicy);
  const ports = inference.candidates
    .filter(candidate => ["read", "write", "payment"].includes(candidate.kind))
    .map(candidate => {
      const declared = declarations.has(candidate.id);
      const owner = declared || candidate.kind === "payment" || candidate.confirmation === "owner";
      return {
        id: candidate.id,
        kind: declared ? "payment" : candidate.kind,
        summary: candidate.summary.slice(0, 280),
        ...(candidate.kind !== "read" ? { confirmation: owner ? "owner" : "user" } : {}),
        parameters: candidate.parameters,
        ...(candidate.endpoint ? { endpoint: candidate.endpoint } : {}),
      };
    });

  if (ports.length === 0) {
    throw new HardwireError("hardwire_infer_failed", "candidates", "nothing to draft; no forms or structured actions found");
  }

  return normalizePanel({
    panel: PANEL_VERSION,
    origin: inference.origin,
    title: "Draft inferred from HTML. Review every port before use.",
    revision: declarations.size ? "inferred/1+payment-policy" : "inferred/1",
    ports,
  });
}
