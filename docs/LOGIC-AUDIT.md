# Logic audit

The earlier 16-test suite did not cover several important boundary conditions. Seven added regression tests reproduced failures before the fixes. The v0.1.2 suite included 28 tests, with ten complete passing runs recorded in `output/evidence/ten-pass-tests.json`.

| Area                         | Previous behavior                                            | Audited behavior                                             |
| ---------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| Ambiguous issue              | First matching keyword selected a fix                        | Multiple matching issue families escalate                    |
| Unsupported product          | StudioCloud runbooks could resolve another product           | Unsupported products escalate                                |
| Approval expiry              | Expired pending evidence could be approved                   | Approval checks expiry before and after remote work          |
| Evidence integrity           | Stored hash was not recomputed over the local envelope       | Modified approved content is rejected                        |
| Approval / revocation race   | Delayed approval could overwrite revocation                  | Commit rechecks candidate revision and status                |
| Resolution / revocation race | A running resolution could claim revoked evidence as reused  | Evidence is rechecked at commit; changed authority escalates |
| Retrieval failure            | Nested per-source errors could resemble no matching memories | Failed retrieval sources produce an explicit error           |

Additional checks cover unrelated questions that merely mention an issue keyword, single evaluation of each rule-stage result, restart persistence of approvals and revocations, corrupt state rejection, file permissions, inherited object-property URL paths, and malformed request targets without server termination.

The interface labels escalations as requiring human review and suppresses proposed instruction lists for those outcomes. This UI change was inspected in source during this audit; a new browser walkthrough has not been performed while the final-submission handoff is pending.

## Historical v0.1.2 scope

This remains a rule-based prototype. It recognizes a bounded vocabulary and symptom patterns; it does not provide general language understanding. A customer identity and product scope are supplied by the synthetic fixture, not authenticated against a production system. The digest detects accidental envelope changes; it is not a signature against an attacker with write access to the local registry. Human approval uses a supplied reviewer name, without an authenticated reviewer identity.

No customer-side remediation executes. Real integration still requires authenticated approvals, tenant-isolated storage, an appropriately evaluated reasoning model, and independent security review. Passing these checks does not establish absence of defects or guarantee a competition outcome.

The HackerEarth attachment created before this audit must be replaced with the audited source ZIP before final entry. GitHub releases preserve earlier versions for provenance.

## Version 0.2 changes

Live and local-AI modes now require authenticated sessions. Operator and reviewer authority and tenant scope come from server-side accounts. SQLite WAL transactions persist run updates as well as memory status; a regression test verifies confirmation/rejection across restart. Revision checks reject stale writers. A first-time legacy migration preserves the original JSON file.

Local inference uses three isolated workers, separate Meko agent namespaces, structured source selection and actual token counts. Proposed instructions match canonical steps but may still select the wrong problem. Local-AI and custom-ticket results therefore remain proposals until a reviewer confirms them. Reviewers can reject pending learnings with a reason. Reused proposals recheck revocation before confirmation.

The interface exposes proposed steps to reviewers, hides approval controls from operators, escapes ticket text, and clears private evidence on sign-out. Tests cover the DOM and HTTP role boundaries. The current UI passed a fresh Chrome walkthrough on authenticated offline fixtures; model quality is verified separately by recorded inference evaluations. These checks do not establish absence of bugs or autonomous model accuracy.

Approved memory examples retain the observed problem. In shared mode, Meko retrieves eligible examples before triage; only locally approved, current, same-tenant references are passed to the agent. Authority is rechecked after retrieval, so concurrent revocation prevents an example from being presented as reviewed. The specialist receives a compact source/problem/steps projection after the gate, while the full envelope remains in the audit registry.

## Memory relevance regression

The initial live local-AI comparison returned 28/30 correct baseline proposals and 27/30 shared proposals. It exposed a cross-family incorrect proposal and avoidable unrelated approved examples. Filtering those examples alone did not eliminate the model routing error. The final acceptance guard therefore also rejects conflicts with the recognized issue family. Approval and tenant validity alone do not establish relevance. Pre-triage examples now require the same recognized issue family; unknown wording receives only an exact normalized reviewed precedent. Other cases remain model-routed without unrelated labels. This is a bounded lexical context guard, not a claim of general semantic matching.

Regression tests cover cross-family exclusion, reviewed unknown repeats, authority changes during remote retrieval, and human rejection without invalidating a generally useful memory. A fresh 12-case context evaluation scored 11/12, with all six negative cases correctly escalated and no incorrect positive proposals. A supported upload case was missed. The initial result remains preserved; the full corrected live comparison is measured separately.
