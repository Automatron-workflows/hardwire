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

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const PURCHASE = /^(?:buy(?: now)?|purchase|place order)$/i;
const CSRF_FIELD = /^(?:_?csrf|csrf_token|csrfmiddlewaretoken|authenticity_token|__RequestVerificationToken)$/i;

// Read the visible caption only for comparison. Never copy a submit value
// into evidence or use it as a parameter.
function submitCaption(source, match, tag, attrs) {
  if ("command" in attrs || "commandfor" in attrs) return "";
  const start = match.index + match[0].length;
  const body = source.slice(start, start + 256);
  // Only accept a single text run. A styled span can wrap the whole caption,
  // but extra content, visibility attributes and other markup are ambiguous.
  const text = tag === "input" ? attrs.value :
    /^([^<>]{1,80})<\/button\s*>/i.exec(body)?.[1] ??
    /^\s*<span(?:\s+class\s*=\s*(?:"[^"<>]*"|'[^'<>]*'))?\s*>([^<>]{1,80})<\/span\s*>\s*<\/button\s*>/i.exec(body)?.[1];
  return text && text.length <= 80 ? text.trim() : "";
}

function consistentCaption({ caption, attrs }) {
  if ("aria-labelledby" in attrs || "style" in attrs ||
      ("aria-disabled" in attrs && attrs["aria-disabled"].toLowerCase() !== "false")) return "";
  if ("aria-label" in attrs && attrs["aria-label"].trim().toLowerCase() !== caption.toLowerCase()) return "";
  return caption;
}

// Index controls before interpreting intent. A literal form attribute takes
// precedence over the enclosing form, even when its owner comes later.
function pageForms(source) {
  const forms = [];
  const byId = new Map();
  const duplicateIds = new Set();
  const controls = [];
  const blocked = [];
  let enclosing;
  for (const match of source.matchAll(/<(\/?)([a-z][\w:-]*)(?=[\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const tag = match[2].toLowerCase();
    if (match[1]) {
      if (tag === "form" && enclosing) {
        enclosing.body = source.slice(enclosing.start, match.index);
        forms.push(enclosing);
        if (forms.length > PANEL_LIMITS.maxPorts) throw new HardwireError("hardwire_infer_failed", "html", "too many candidates");
        enclosing = undefined;
      }
      if (blocked.at(-1) === tag) blocked.pop();
      continue;
    }
    const attrs = attributes(match[3]);
    // A hidden or inert control cannot supply visible intent. Still retain
    // possible method and destination overrides for conservative review.
    const inactive = "hidden" in attrs || "inert" in attrs || "aria-hidden" in attrs || tag === "fieldset";
    if (!VOID_TAGS.has(tag) && (inactive || blocked.at(-1) === tag)) blocked.push(tag);
    if (tag === "form") {
      enclosing = { attrs, start: match.index + match[0].length, fields: [], submits: [], inactive: blocked.length > 0 };
    }
    if (attrs.id) {
      if (byId.has(attrs.id)) duplicateIds.add(attrs.id);
      else byId.set(attrs.id, tag === "form" ? enclosing : null);
    }
    if (!["input", "select", "textarea", "button"].includes(tag)) continue;
    if (!enclosing && !attrs.form) continue;
    const type = (attrs.type ?? (tag === "button" ? "submit" : "text")).toLowerCase();
    const submit = tag === "button" ? type !== "reset" && type !== "button"
      : tag === "input" && (type === "submit" || type === "image");
    if (submit && "disabled" in attrs) continue;
    controls.push({ enclosing, tag, type, attrs, match, submit, inactive: inactive || blocked.length > 0 });
  }
  for (const control of controls) {
    const { attrs, submit, tag, match } = control;
    const form = "form" in attrs ? byId.get(attrs.form) : control.enclosing;
    if (!form) continue;
    if (duplicateIds.has(attrs.form)) form.ambiguousId = true;
    if (submit) {
      const caption = control.type === "submit" && !control.inactive ? submitCaption(source, match, tag, attrs) : "";
      form.submits.push({ attrs, caption });
    } else if (tag !== "button" && attrs.name) {
      const type = tag === "input" ? control.type : tag;
      const alias = tag === "input" ? labelAlias(source, match, attrs.name, type) : undefined;
      form.fields.push({ tag, type, attrs, alias, start: match.index + match[0].length });
      if (control.inactive || "disabled" in attrs) form.inactive = true;
    }
  }
  return forms;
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
function paymentIntent(source, controls, endpoint, caption) {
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
  // Inspect the exact currency control, including when it lives outside
  // the form. Another form's option must never supply the price evidence.
  if (controls.filter(field => field.tag === "select").length !== 1) return false;
  const option = /^\s*<option\b([^>]*)>\s*([A-Z]{3})\s*<\/option\s*>\s*<\/select\s*>/i.exec(source.slice(choice.start));
  if (!option) return false;
  const attrsOption = attributes(option[1]);
  return !("disabled" in attrsOption) && attrsOption.value === currency && option[2] === currency;
}

function collectFields(controls) {
  const properties = {};
  const required = new Set();
  const seen = new Map();
  const unsupported = [];
  // Report gaps once per form without returning hidden names or input values.
  const reviewNotes = new Set();
  const names = new Map();
  const aliases = new Map();
  // Reserve names across the whole form first, including later controls.
  const count = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
  for (const { attrs, alias } of controls) {
    count(names, attrs.name);
    if (alias) count(aliases, alias);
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
  return { schema: { type: "object", properties, required: [...required].sort() }, unsupported, reviewNotes: [...reviewNotes] };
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
  const orderForms = new Map();
  for (const form of pageForms(formsSource)) {
    const { attrs, body, submits, ambiguousId } = form;
    const method = (attrs.method ?? "get").toLowerCase();
    const action = attrs.action ?? "";
    const hasOverride = submits.some(({ attrs }) => "formaction" in attrs || "formmethod" in attrs);
    const canPost = submits.some(({ attrs }) => attrs.formmethod?.toLowerCase() === "post");
    const endpoint = hasOverride || ambiguousId ? undefined : endpointFor(action);
    const label = attrs["aria-label"] || attrs.name || attrs.id || lastSegment(action) || "form";
    const idBase = attrs.id || attrs.name || lastSegment(action) || "form";
    const { schema: fields, unsupported, reviewNotes } = collectFields(form.fields);
    // Omit known hidden request tokens only when matching the action shape.
    // Keep the hidden input warning and count every other field as evidence.
    const controls = form.fields.filter(({ type, attrs }) => type !== "hidden" || !CSRF_FIELD.test(attrs.name));
    const kind = method === "get" && !canPost ? "read" : "write";
    // Require literal destinations for stronger intent signals and policy matches.
    const directPost = method === "post" && endpoint && (action === endpoint || action === origin + endpoint)
      && !hasBase && !/\bform(?:action|method)\b/i.test(body);
    const caption = directPost && !form.inactive && submits.length === 1 ? consistentCaption(submits[0]) : "";
    const order = PURCHASE.test(caption) && orderIntent(endpoint, controls);
    // Weak financial cues still require review even when the intent is unclear.
    const ownerReview = kind === "write" && (hasOverride || ambiguousId ||
      submits.some(button => PURCHASE.test(button.caption) || PURCHASE.test(button.attrs["aria-label"]?.trim())) ||
      /\/(pay|charge|checkout|purchase)\/?$/i.test(endpoint?.split("?")[0] ?? "") ||
      (Object.hasOwn(fields.properties, "amount") && Object.hasOwn(fields.properties, "currency"))
    );
    const payment = order || (!!caption && paymentIntent(formsSource, controls, endpoint, caption));
    const baseId = slug(idBase, "submit");
    // Preserve application specific names. Replace only generic checkout labels.
    const genericOrder = order && /^(?:checkout|orders|buy|purchase)$/.test(baseId);
    if (genericOrder) {
      // Product cards often repeat the same form with a different hidden item.
      // Never use those private values to distinguish or label operations.
      const inputs = controls.map(({ type, attrs }) => [type, attrs.name, attrs.min, attrs.max, attrs.step]);
      const key = JSON.stringify([endpoint, fields, inputs]);
      const previous = orderForms.get(key);
      if (previous) {
        const note = "Several order forms share these inputs. Check how the app selects the item.";
        if (!previous.includes(note)) previous.push(note);
        continue;
      }
      orderForms.set(key, reviewNotes);
    }
    const id = unique(genericOrder ? "place-order" : baseId);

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
    if (submits.length > 1) reviewNotes.unshift("Multiple submit controls share this form. Check which action each one requests.");
    if (ambiguousId) reviewNotes.unshift("This form ID is repeated. Verify which controls belong to it before choosing a destination.");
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

/** Inspect separate saved documents from one declared origin without joining their markup. */
export function inferFromCaptures(captures, { origin }) {
  origin = normalizeOrigin(origin);
  if (!Array.isArray(captures) || captures.length < 2 || captures.length > 16) {
    throw new HardwireError("hardwire_infer_failed", "captures", "expected 2 to 16 saved pages");
  }
  const candidates = new Map();
  const destinations = new Set();
  const notes = new Set();
  const encoder = new TextEncoder();
  let bytes = 0;
  for (const [index, page] of captures.entries()) {
    const path = `captures[${index}]`;
    if (!page || typeof page !== "object" || Array.isArray(page) || typeof page.html !== "string" ||
        !Object.hasOwn(page, "html") || !Object.hasOwn(page, "origin") ||
        Object.keys(page).some(key => key !== "origin" && key !== "html")) {
      throw new HardwireError("hardwire_infer_failed", path, "each page needs only origin and html");
    }
    if (normalizeOrigin(page.origin) !== origin) {
      throw new HardwireError("hardwire_infer_failed", path, "all pages must declare the requested origin");
    }
    bytes += encoder.encode(page.html).byteLength;
    if (bytes > MAX_HTML) throw new HardwireError("hardwire_infer_failed", path, "captures exceed 512 KiB");
    const report = inferFromHtml(page.html, { origin });
    for (const note of report.notes) notes.add(note);
    for (const candidate of report.candidates) {
      const { id, endpoint } = candidate;
      const existing = candidates.get(id);
      if (existing) {
        if (JSON.stringify(existing.candidate) !== JSON.stringify(candidate)) {
          throw new HardwireError("hardwire_infer_failed", path, "conflicting action ID across pages, review the pages separately");
        }
        existing.pages.push(index + 1);
        continue;
      }
      if (endpoint && candidate.kind !== "read") {
        // A checkout can change its name and effect as the user progresses.
        // Do not turn two states at one destination into separate writes.
        if (destinations.has(endpoint)) {
          throw new HardwireError("hardwire_infer_failed", path, "conflicting writes at one destination, review the pages separately");
        }
        destinations.add(endpoint);
      }
      if (candidates.size >= PANEL_LIMITS.maxPorts) throw new HardwireError("hardwire_infer_failed", path, "too many candidates");
      candidates.set(id, { candidate, pages: [index + 1] });
    }
  }
  return {
    inference: INFERENCE_VERSION, origin, captureCount: captures.length,
    candidates: [...candidates.values()].map(({ candidate, pages }) => ({ ...candidate, pages })),
    notes: [...notes],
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
