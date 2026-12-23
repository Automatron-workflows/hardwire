#!/usr/bin/env node
// Hardwire command line. Zero dependencies.
//
//   hardwire validate <panel.json> [--json]
//   hardwire compile  <panel.json> [--json]
//   hardwire audit    <panel.json> [--json]
//   hardwire measure design <brief.json> [--json]
//   hardwire measure validate <plan.json> --brief <brief.json> [--json]
//   hardwire probe    <origin> [--json] [--allow-private] [--timeout <ms>]
//                     [--fail-under <n>]
//   hardwire infer    <origin> [--html <page.html> | --captures <pages.json>] [--draft] [--json] [--allow-private] [--timeout <ms>]
//   hardwire trace    <panel.json> <port-id> [--params <json>] [--status <state>] [--json]
//   hardwire score    --expected <panel.json> (--actual <panel.json> | --infer <page.html> | --captures <pages.json>)
//                     [--fail-under <n>] [--json]
//   hardwire corpus   <directory> [--payment-policy <file>] [--fail-under <n>] [--json]
//   hardwire --help | --version
//
// Exit codes: 0 ok, 1 a measured failure (probe, score or corpus gate), 2 usage
// or I/O.
import { open, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

import { declaredPaymentIds } from "./infer-html.mjs";
import { scoreCorpus } from "./corpus.mjs";
import { inferFromCaptures, inferFromHtml, inferFromUrl, toPanelDraft } from "./infer.mjs";
import { compilePanel } from "./mcp.mjs";
import { designMeasurement, validateMeasurement } from "./measurement.mjs";
import { auditPanel, HardwireError, normalizePanel } from "./panel.mjs";
import { probeOrigin } from "./probe.mjs";
import { comparePanels, DEFAULT_THRESHOLD, passes } from "./score.mjs";
import { buildTrace, verifyTrace } from "./trace.mjs";

const USAGE = `usage:
  hardwire validate <panel.json> [--json]
  hardwire compile  <panel.json> [--json]
  hardwire audit    <panel.json> [--json]
  hardwire measure design <brief.json> [--json]
  hardwire measure validate <plan.json> --brief <brief.json> [--json]
  hardwire probe    <origin> [--json] [--allow-private] [--timeout <ms>]
                    [--fail-under <n>]
  hardwire infer    <origin> [--html <page.html> | --captures <pages.json>] [--draft [--payment-policy <file>]] [--json] [--allow-private] [--timeout <ms>]
  hardwire trace    <panel.json> <port-id> [--params <json> | --params-file <file>] [--status <state>] [--json]
  hardwire verify   <trace.json> [--panel <panel.json>] [--json]
  hardwire score    --expected <panel.json> (--actual <panel.json> | --infer <page.html> | --captures <pages.json>)
                    [--fail-under <n>] [--json]
  hardwire corpus   <directory> [--payment-policy <file>] [--fail-under <n>] [--json]
  hardwire --help | --version

The panel format and the reasoning behind it are in docs/SPEC.md.
Exit codes: 0 ok, 1 validation or measured failure, 2 usage or I/O.`;

const PROBE_THRESHOLD = 40;
const VERSION_URL = new URL("../package.json", import.meta.url);

const STATUSES = new Set(["succeeded", "failed", "unknown", "refused"]);
const VALUE_FLAGS = new Set(["--brief", "--payment-policy", "--timeout", "--params", "--params-file", "--panel", "--html", "--captures", "--status", "--expected", "--actual", "--infer", "--fail-under"]);
const COMMAND_FLAGS = {
  validate: [], compile: [], audit: [],
  measure: ["--brief"],
  probe: ["--allow-private", "--timeout", "--fail-under"],
  infer: ["--payment-policy", "--allow-private", "--timeout", "--draft", "--html", "--captures"],
  trace: ["--params", "--params-file", "--status"],
  verify: ["--panel"],
  score: ["--expected", "--actual", "--infer", "--captures", "--fail-under"],
  corpus: ["--fail-under", "--payment-policy"],
};

class UsageError extends Error {}

function parse(argv) {
  const positional = [];
  const flags = { json: false, allowPrivate: false, draft: false, help: false, version: false };
  const supplied = new Set();
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item.startsWith("-")) {
      if (supplied.has(item)) throw new UsageError(`duplicate flag ${item}`);
      supplied.add(item);
    }
    if (item === "--json") flags.json = true;
    else if (item === "--allow-private") flags.allowPrivate = true;
    else if (item === "--draft") flags.draft = true;
    else if (item === "--help" || item === "-h") flags.help = true;
    else if (item === "--version" || item === "-v") flags.version = true;
    else if (VALUE_FLAGS.has(item)) {
      const value = argv[++index];
      if (!value || value.startsWith("--")) throw new UsageError(`${item} needs a value`);
      if (item === "--timeout") {
        const ms = Number(value);
        if (!Number.isInteger(ms) || ms < 1 || ms > 120000) throw new UsageError("--timeout needs an integer from 1 to 120000");
        flags.timeoutMs = ms;
      } else if (item === "--fail-under") {
        const threshold = Number(value);
        if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
          throw new UsageError("--fail-under needs a number between 0 and 100");
        }
        flags.failUnder = threshold;
      } else if (item === "--status") {
        if (!STATUSES.has(value)) throw new UsageError(`--status must be one of ${[...STATUSES].join(", ")}`);
        flags.status = value;
      } else if (item === "--params") {
        try {
          flags.params = JSON.parse(value);
        } catch (error) {
          throw new UsageError(`--params is not JSON: ${error.message}`);
        }
      } else {
        flags[item.slice(2)] = value;
      }
    } else if (item.startsWith("--")) throw new UsageError(`unknown flag ${item}`);
    else positional.push(item);
  }
  return { positional, flags, supplied };
}

async function readText(path, label) {
  if (typeof path !== "string" || path.length === 0) throw new UsageError(`${label} is required`);
  try {
    return await readFile(path, "utf8");
  } catch {
    throw new UsageError(`cannot read ${path}`);
  }
}

async function loadJson(path, label) {
  const text = await readText(path, label);
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new UsageError(`${path} is not JSON: ${error.message}`);
  }
}

async function readBoundedJson(path, label) {
  const limit = 512 * 1024;
  const file = await open(path, "r").catch(() => { throw new UsageError(`cannot open ${label}`); });
  try {
    if (!(await file.stat()).isFile()) throw new UsageError(`${label} must be a file`);
    const bytes = Buffer.alloc(limit + 1);
    let total = 0;
    while (total <= limit) {
      const { bytesRead } = await file.read(bytes, total, bytes.length - total, null);
      if (!bytesRead) break;
      total += bytesRead;
    }
    if (total > limit) throw new UsageError(`${label} exceeds 512 KiB`);
    try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, total))); }
    catch { throw new UsageError(`invalid ${label} JSON`); }
  } catch (error) {
    if (error instanceof UsageError) throw error;
    throw new UsageError(`cannot read ${label}`);
  } finally { await file.close(); }
}

async function inferSaved(origin, htmlPath, capturesPath) {
  if (capturesPath) return inferFromCaptures(await readBoundedJson(capturesPath, "capture set"), { origin });
  return inferFromHtml(await readText(htmlPath, "saved HTML"), { origin });
}

async function packageVersion() {
  try {
    return JSON.parse(await readFile(VERSION_URL, "utf8")).version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

async function score(flags, out) {
  const expected = await loadJson(flags.expected, "--expected");
  if ([flags.actual, flags.infer, flags.captures].filter(Boolean).length !== 1) {
    throw new UsageError("score needs exactly one of --actual, --infer or --captures");
  }
  const report = flags.actual ? null : await inferSaved(expected.origin, flags.infer, flags.captures);
  const actual = report ? toPanelDraft(report) : await loadJson(flags.actual, "--actual");

  const result = comparePanels(expected, actual);
  const threshold = flags.failUnder ?? DEFAULT_THRESHOLD;
  // `passes` also fails an invented mutating port. A high score must not excuse
  // an operation the site never offered.
  const pass = passes(result, threshold);

  if (flags.json) {
    out(JSON.stringify({ ...result, threshold, pass, captureCount: report?.captureCount }, null, 2));
    return pass ? 0 : 1;
  }

  if (report?.captureCount) out(`Separate evaluation of ${report.captureCount} saved pages`);
  out(`score ${result.score}/100${result.penalty ? ` (${result.base} - ${result.penalty} for invented ports)` : ""}`);
  out(`  expected ${result.expected} ports, inferred ${result.actual}, identical ${result.matched}`);
  if (result.missing.length) out(`  missing:  ${result.missing.join(", ")}`);
  if (result.extra.length) out(`  invented: ${result.extra.join(", ")}`);
  for (const port of result.ports) {
    if (port.similarity === 1) continue;
    // Missing ports are already listed above; repeating them adds noise.
    if (port.differences.length === 1 && port.differences[0].field === "port") continue;
    out(`  ${port.id.padEnd(20)} ${port.differences.map((difference) => difference.field).join(", ")}`);
  }
  if (!result.originMatch) out("  warning: the two panels declare different origins");
  out(`\n${pass ? "pass" : "fail"} (threshold ${threshold})`);
  return pass ? 0 : 1;
}

/**
 * Load a corpus directory: one subdirectory per case, each holding the captured
 * page and the panel a human would have published for it. Sorted by name so a
 * run is reproducible.
 */
async function loadCorpus(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    throw new UsageError(`cannot read ${directory}`);
  }

  const names = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (names.length === 0) throw new UsageError(`${directory} contains no case directories`);

  const cases = [];
  for (const name of names) {
    const dir = join(directory, name);
    cases.push({
      name,
      expected: await loadJson(join(dir, "expected.json"), `${name}/expected.json`),
      html: await readText(join(dir, "page.html"), `${name}/page.html`),
    });
  }
  return cases;
}

async function corpus(flags, target, out) {
  const cases = await loadCorpus(target);
  const options = flags.failUnder === undefined ? {} : { threshold: flags.failUnder };
  options.paymentPolicy = flags.paymentPolicy;
  const report = scoreCorpus(cases, options);

  if (flags.json) {
    out(JSON.stringify(report, null, 2));
  } else {
    if (report.mode) out("Policy assisted. Payment routes supplied separately.");
    for (const result of report.results) {
      const mark = passes(result, report.threshold) ? "pass" : "fail";
      out(`  ${result.name.padEnd(16)} ${String(result.score).padStart(3)}/100  ${mark}${result.error ? `  ${result.error}` : ""}`);
    }
    out(`\n${report.cases} cases, mean ${report.mean}/100, min ${report.min}, max ${report.max}`);
    out(`${report.passed}/${report.cases} pass at threshold ${report.threshold}; ${report.inventedMutations} invented mutating port(s)`);
    const read = report.readError === null
      ? "read error n/a (no read ports);"
      : `read error ${report.readError}% across ${report.readPorts} read port(s);`;
    out(`${read} ${report.inventedPayments} invented payment(s), ${report.inventedDestructive} destructive`);
  }

  return report.passed === report.cases ? 0 : 1;
}

function summarizeMeasurement(plan, out) {
  const count = plan.goals.flatMap(g => Object.values(g.signals)).filter(s => s.disposition === "design").length;
  out(`${plan.ready ? "Ready for review" : "Unresolved decisions"} · ${count} proposed event${count === 1 ? "" : "s"}`);
  if (plan.decision.question) out(plan.decision.question);
  if (plan.nextReview) {
    const { goal, role, action, missing } = plan.nextReview;
    out(`Review ${goal} ${role} first. ${action}${missing.length ? " Missing " + missing.join(", ") + "." : ""}`);
  }
  for (const goal of plan.goals) {
    out(`\n${goal.id} (${goal.template})`);
    if (goal.why) out(`  ${goal.why}`);
    const reuse = [];
    const groups = new Map();
    for (const role of ["start", "outcome", "resolution"]) {
      const s = goal.signals[role];
      if (s.disposition === "reuse") reuse.push(`${role} from ${s.source}`);
      else if (s.disposition === "design") {
        out(`  Design ${s.contract.event} from ${s.source}`);
        out(`    ${s.contract.trigger}`);
      } else {
        const detail = s.missing ? " Missing " + s.missing.join(", ") + "." : "";
        const reason = `[${s.rule}] ${s.rationale}${detail}`;
        if (!groups.has(reason)) groups.set(reason, []);
        groups.get(reason).push(role);
      }
    }
    if (reuse.length) out(`  Reuse ${reuse.join(", ")}`);
    for (const [reason, roles] of groups) {
      const { disposition, source } = goal.signals[roles[0]];
      const label = disposition[0].toUpperCase() + disposition.slice(1);
      const binding = source && roles.length === 1 ? " from " + source : "";
      out(`  ${label} ${roles.join(", ")}${binding}  ${reason}`);
    }
  }
}

async function measure(operation, file, flags, out) {
  if (operation === "design" && !flags.brief) {
    const plan = designMeasurement(await readBoundedJson(file, "measurement brief"));
    if (flags.json) out(JSON.stringify(plan));
    else summarizeMeasurement(plan, out);
    return 0;
  }
  if (operation === "validate" && flags.brief) {
    const result = validateMeasurement(await readBoundedJson(file, "measurement plan"),
      await readBoundedJson(flags.brief, "measurement brief"));
    if (flags.json) out(JSON.stringify(result));
    else {
      out(!result.valid ? "Invalid measurement plan" : result.ready ? "Valid measurement plan" : "Valid plan with unresolved decisions");
      for (const issue of result.issues) out(`  ${issue.code} at ${issue.path}`);
      if (result.issues.some(issue => issue.code === "plan.unsupported_version")) {
        out("Review source paths and keySpace in the brief, then regenerate with measure design.");
      }
    }
    return result.ready ? 0 : 1;
  }
  throw new UsageError("measure expects design <brief.json> or validate <plan.json> --brief <brief.json>");
}

async function run(argv) {
  const { positional, flags, supplied } = parse(argv);
  const out = (text = "") => process.stdout.write(`${text}\n`);
  if (flags.help) {
    out(USAGE);
    return 0;
  }
  if (flags.version) {
    out(await packageVersion());
    return 0;
  }
  const [command, target, extra] = positional;
  if (!command) throw new UsageError("missing command");
  if (!Object.hasOwn(COMMAND_FLAGS, command)) throw new UsageError(`unknown command ${command}`);
  for (const flag of supplied) {
    if (flag !== "--json" && !COMMAND_FLAGS[command].includes(flag)) throw new UsageError(`${flag} is not supported by ${command}`);
  }
  const arity = command === "score" ? 1 : command === "trace" || command === "measure" ? 3 : 2;
  if (positional.length !== arity) throw new UsageError(`${command} expects ${arity - 1} positional argument(s)`);
  if (flags.params !== undefined && flags["params-file"] !== undefined) throw new UsageError("use --params or --params-file, not both");
  if (flags.captures && flags.html) throw new UsageError("supply one capture set or one HTML file");
  if ((flags.html || flags.captures) && (flags.allowPrivate || flags.timeoutMs)) throw new UsageError("saved inputs are offline, omit network flags");
  if (supplied.has("--payment-policy")) {
    if (command === "infer" && !flags.draft) throw new UsageError("--payment-policy requires --draft");
    flags.paymentPolicy = await readBoundedJson(flags["payment-policy"], "payment policy");
  }
  const network = {
    allowPrivate: flags.allowPrivate,
    ...(flags.timeoutMs ? { timeoutMs: flags.timeoutMs } : {}),
  };

  if (command === "measure") return measure(target, extra, flags, out);
  if (command === "score") return score(flags, out);

  if (command === "corpus") {
    if (!target) throw new UsageError("corpus needs a directory");
    return corpus(flags, target, out);
  }

  if (!target) throw new UsageError("missing target");
  if (command === "verify") {
    const trace = await loadJson(target, "trace");
    const panel = flags.panel ? normalizePanel(await loadJson(flags.panel, "panel")) : undefined;
    const valid = verifyTrace(trace, panel === undefined ? {} : { panel });
    out(flags.json ? JSON.stringify({ valid, panelChecked: panel !== undefined }, null, 2) : `${valid ? "valid" : "invalid"} trace digest${panel ? " and panel binding" : ""}; does not prove execution or approval`);
    return valid ? 0 : 1;
  }

  if (command === "probe") {
    const report = await probeOrigin(target, network);
    const threshold = flags.failUnder ?? PROBE_THRESHOLD;
    if (flags.json) {
      out(JSON.stringify({ ...report, threshold }, null, 2));
    } else {
      out(`${report.origin}  score ${report.score}/100${report.cappedByRobots ? " (capped by robots.txt)" : ""}`);
      for (const probe of report.probes) {
        out(`  ${(probe.ok ? "ok" : String(probe.status || "err")).padEnd(4)} ${probe.id.padEnd(10)} ${probe.path}${probe.note ? ` — ${probe.note}` : ""}`);
      }
      const discovered = report.probes.find((probe) => probe.id === "hardwire")?.panel;
      if (discovered?.valid) out(`  panel: ${discovered.ports} ports, origin ${discovered.origin}`);
      out(`\n${report.note}`);
    }
    return report.score >= threshold ? 0 : 1;
  }

  if (command === "infer") {
    const inference = flags.html || flags.captures
      ? await inferSaved(target, flags.html, flags.captures)
      : await inferFromUrl(target, network);
    if (flags.draft) {
      const draft = toPanelDraft(inference, { paymentPolicy: flags.paymentPolicy });
      if (flags.paymentPolicy && !declaredPaymentIds(inference, flags.paymentPolicy).size) {
        throw new UsageError("no direct POST matched the supplied payment policy");
      }
      out(JSON.stringify(draft, null, 2));
      return 0;
    }
    if (flags.json) {
      out(JSON.stringify(inference, null, 2));
      return 0;
    }
    out(`${inference.origin}: ${inference.candidates.length} candidate ports`);
    for (const candidate of inference.candidates) {
      out(`  ${candidate.id.padEnd(24)} ${candidate.kind.padEnd(6)} ${candidate.confidence.padEnd(9)} ${candidate.summary}`);
      for (const note of candidate.reviewNotes ?? []) out(`    ! ${note}`);
    }
    for (const note of inference.notes) out(`\n! ${note}`);
    return inference.candidates.length > 0 ? 0 : 1;
  }

  const panel = normalizePanel(await loadJson(target, "panel"));

  if (command === "validate") {
    if (flags.json) out(JSON.stringify(panel, null, 2));
    else out(`valid: ${panel.origin}, ${panel.ports.length} ports`);
    return 0;
  }

  if (command === "compile") {
    const tools = compilePanel(panel);
    if (flags.json) out(JSON.stringify({ tools }, null, 2));
    else for (const tool of tools) out(`${tool.name.padEnd(28)} ${tool.description}`);
    return 0;
  }

  if (command === "audit") {
    const report = auditPanel(panel);
    if (flags.json) out(JSON.stringify(report, null, 2));
    else {
      out(`${report.origin}: ${report.readable} read-only, ${report.mutating} mutating`);
      out(`  needs user confirmation: ${report.needsUser}`);
      out(`  needs owner confirmation: ${report.needsOwner}`);
      out(`  mutating without confirmation: ${report.unconfirmed.join(", ") || "none"}`);
    }
    return 0;
  }

  if (command === "trace") {
    if (!extra) throw new UsageError("trace needs a port id");
    const port = panel.ports.find((candidate) => candidate.id === extra);
    if (!port) throw new UsageError(`no such port: ${extra}`);
    const trace = buildTrace({
      panel,
      port,
      params: flags["params-file"] ? await loadJson(flags["params-file"], "--params-file") : flags.params === undefined ? {} : flags.params,
      outcome: { status: flags.status ?? "unknown" },
    });
    if (flags.json) out(JSON.stringify(trace, null, 2));
    else {
      out(`port      ${trace.port.id} (${trace.port.kind}, ${trace.port.confirmation})`);
      out(`panel     ${trace.panel} @ ${trace.panelDigest.slice(0, 19)}…`);
      out(`params    ${JSON.stringify(trace.params)}`);
      out(`outcome   ${trace.outcome.status}`);
      out(`digest    ${trace.digest}`);
      out("\nThis is a digest, not a signed receipt. Nothing was executed.");
    }
    return 0;
  }

  throw new UsageError(`unknown command ${command}`);
}

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  if (error instanceof HardwireError) {
    process.stderr.write(`${error.code}: ${error.message}\n`);
    process.exitCode = 1;
  } else if (error instanceof UsageError) {
    process.stderr.write(`${error.message}\n\n${USAGE}\n`);
    process.exitCode = 2;
  } else {
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exitCode = 2;
  }
}
