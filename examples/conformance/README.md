# Draft panel compatibility vectors

Use [panel-v1.json](panel-v1.json) to compare an implementation against fixed
examples without importing Hardwire. Run `npm run conformance` from the source
checkout to exercise the Node and portable JavaScript entry points. Both
use the same normalization code. The portable entry runs under Node here.

| Collection | What to compare |
| --- | --- |
| `canonical` | Serialize `input` directly. Compare with the decoded `expected` string, including escapes and number formatting. |
| `panels` | Normalize `input`, serialize it, and compare the exact UTF8 bytes with the decoded `canonical` string. Hash these bytes with SHA256. Compare `digest`, including the prefix, and the ordered `toolNames`. |
| `calls` within each panel | Resolve `port` by its original ID. Accept `params` unchanged for `accepted: true` or return the indicated `error` code. Do not invoke a handler. |
| `invalid` | Reject each panel during normalization with the indicated `error` code. |

Object keys sort by UTF16 code units. Arrays retain order during serialization.
Panel normalization first sorts ports by ID and supplies defaults. Use the
JSON string and finite number spelling produced by ECMAScript JSON.stringify.
Do not append a line ending to the bytes being hashed.

These cases cover selected behaviors of [the draft format](../../docs/SPEC.md).
They do not cover every schema, origin, trace, inference or transport rule.
Passing them cannot establish execution, permission, identity or full
interoperability. Report the implementation, commit, runtime, vector ID and
first difference using synthetic data.

Treat the expected values as review inputs. Never regenerate them to make
a failing implementation pass. Preserve old vectors when format semantics
change and add a separate version for incompatible expectations.
