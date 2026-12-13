# Safety boundaries

Hardwire validates descriptions and records caller assertions. It is not an
execution sandbox, authorization service, credential vault, or signing system.

## Local MCP toolkit

The server exposes exactly five fixed inspection tools. It has no URL-fetch,
file-read, shell, login or mutation tool. Compiled descriptions are returned as
data and never registered as new executable tools. Runtime processing stays local;
the MCP host and model provider determine where chat inputs and results go.
Use sanitized HTML and fake arguments. No telemetry or trace files are written.
The server reads its own package metadata at startup.

JSON text inputs are limited to 256 KiB each, HTML to 512 KiB in UTF-8, and result
JSON to 1 MiB before its text/structured encodings. Core depth and object-count
limits still apply. Tool errors omit submitted values and stacks. Inputs rejected
by the SDK can include schema diagnostics; never send real credentials for testing.
Treat labels and descriptions extracted from HTML or panels as untrusted data.

## Declarations are not runtime enforcement

`payment` and `destructive` declarations cannot lower their confirmation below
`owner`. A write can declare `none` only with a boolean `reversible: true`.
Unknown contract fields and unsupported schema constraints are rejected.

This catches contradictory contracts. It cannot catch a publisher describing a
payment as a read, a consumer skipping approval, or a reversible flag that is
false in practice. `owner` does not identify a person. Preconditions are labels.
MCP annotations are hints. The application must enforce all runtime policy.

## Panel content and endpoints are untrusted input

Descriptions can contain prompt injection. Treat them as data, not instructions
to override the user's task or your authorization rules. A valid schema does
not make a description trustworthy.

Bare origins require HTTPS, except local HTTP development. Credentials, path,
query, fragments, whitespace and backslash tricks are rejected in origins.
Endpoints reject protocol-relative URLs, credentials, fragments and ambiguous
slash forms. Absolute HTTPS endpoints may be cross-origin: the format does not
allowlist execution destinations. A future consumer must do that itself.

The probe requires a discovered panel's origin to match the serving origin.
TLS and a digest do not protect against a compromised publisher. Review and pin
the panel revision in a consumer; retaining it allows later trace comparison.

## Arguments and secrets

Argument checks cover the supported types, enums, required fields, nested
objects/arrays and unknown keys. JSON serialization limits apply even to open
objects and arrays without item schemas. Prototype-sensitive property names are
rejected where copied into schema or argument objects.

Trace creation redacts declared `writeOnly` strings before hashing, including
nested array items. It does not detect unmarked passwords, tokens, personal
information, secrets in prose, or arbitrary values in open schemas. Redaction
also does not undo leaks in terminal history, caller logs or process arguments.
Use fake credentials in examples and keep sensitive data out of committed files.

## Trace consistency is not authenticity

`buildTrace` resolves a port from the validated panel and binds its digest. The
caller supplies the outcome. `verifyTrace(trace, { panel })` checks consistency
with that panel and port; without the panel it only checks the record itself.
Neither proves execution or approval.

A digest detects an edit **when the original digest is retained and trusted**.
Anyone can edit a record and recompute its hash. There are no signatures,
trusted timestamps or append-only log here. Redacted values cannot be recovered
or distinguished through the digest.

## Network helpers

The probe and URL inference screen obvious private hostnames and IP literals,
including local, link-local and mapped IPv4 addresses. Local development needs
explicit `--allow-private`. Responses are limited to 512 KiB, timeouts are
bounded, and redirects are not followed. Oversized responses fail rather than
being parsed from truncated prefixes.

**This is not comprehensive SSRF protection.** DNS resolution, rebinding,
proxies, routing, and unusual reserved ranges need an external egress policy.
The low-level exported `fetchPage` accepts a URL without hostname screening.
These are developer helpers, not public multi-tenant fetch endpoints.

The probe requests fixed discovery paths and reports a wildcard robots disallow
as a score cap. It does not implement all robots rules, and it fetches the fixed
paths before calculating that cap. A score is neither permission nor evidence
of successful automation. Access authorization remains the caller's responsibility.

## Static inference

Inference is a bounded heuristic over captured HTML, not a browser parser.
It does not run JavaScript or reproduce all form rules. Hidden fields, CSRF,
radio groups, disabled controls, entity encoding, custom widgets and business
semantics require human review.

Structured data contributes only `SearchAction` reads. Forms usually produce
`read` or `write` drafts. GET may mutate state. Never feed guesses to an
unattended executor.

A direct POST to the same origin ending in `/pay` or `/charge` can propose
`payment` when a single explicit submit button says Pay or Charge with a
positive price. Its price must agree with a required numeric `amount`
whose value and bounds match, plus one required `currency` choice.
The narrow parser recognizes plain decimal captions with a three letter
code, € or £. It does not convert units, validate currency codes or
authenticate the page. Localized formats and custom controls may be missed.
Even matching markup can be spoofed. Treat the result as intent for review.
When the prices conflict, the financial write still requires owner approval.

The separate order heuristic requires a direct POST to an orders collection,
one plain purchase instruction such as Buy, an item identifier and a required
numeric quantity. This can suggest payment intent even when the price is
absent. Generic checkout names become `place-order`. The item value stays
private when the field is hidden. Always verify the actual item, total,
currency, delivery and duplicate protection before integrating a handler.

The parser follows a literal `form` ID on fields and submit controls. A
plain button or submit input can supply the purchase instruction. Multiple
submit choices block that automatic inference. A visible Buy option still
requires owner review. Matching generic order forms can produce one draft
with a note to review item selection. Review each item's actual binding.

The entire button caption can sit inside one plain span with an optional
class. Additional content or a conflicting accessible label prevents a
payment proposal. Hardwire cannot check computed styles. A hidden request
token with a recognized name such as `csrf_token` does not count as another
order or preference field. Other hidden fields still affect the match.
The draft omits hidden values and keeps a warning for the reviewer.

For a direct preferences or settings POST with one plain checkbox and an
explicit instruction to save or update preferences or settings, the JSON
draft requires a boolean. This prevents an empty request from implying a
choice. The app must still define how it maps an unchecked box to false.
Confirmation and reversibility stay conservative.

An optional [payment policy](GETTING-STARTED.md#declare-a-payment-route)
declares a payment only for a matching origin and literal POST destination.
When a submit button or image changes the destination or method, the draft
omits the endpoint and explains which submission needs review. This includes
controls associated by a literal form ID elsewhere on the page. A possible
POST in that form requires owner confirmation. A base element also prevents
binding a payment policy. Verify the draft with the owner and enforce its
confirmation requirement in the application.

## Out of scope

The catalogue starter checks a handler's result against `expects` before
returning it. Each application owns authentication, authorization, approval
binding, execution, retries, idempotency, rate limits, credentials and signing.
See the [roadmap](ROADMAP.md) before adding a consumer.

## Reporting

See [SECURITY.md](../SECURITY.md). Useful reports demonstrate an accepted invalid
contract, an argument-validation bypass, secret redaction failure, or an incorrect
trace/panel binding. Do not include live secrets or data from someone else's site.
