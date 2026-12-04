# Logic audit

The earlier 16-test suite did not cover several important boundary conditions. Seven added regression tests reproduced failures before the fixes. The expanded suite now includes 28 tests, with ten complete passing runs recorded in `output/evidence/ten-pass-tests.json`.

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

## Scope

This remains a rule-based prototype. It recognizes a bounded vocabulary and symptom patterns; it does not provide general language understanding. A customer identity and product scope are supplied by the synthetic fixture, not authenticated against a production system. The digest detects accidental envelope changes; it is not a signature against an attacker with write access to the local registry. Human approval uses a supplied reviewer name, without an authenticated reviewer identity.

No customer-side remediation executes. Real integration still requires authenticated approvals, tenant-isolated storage, an appropriately evaluated reasoning model, and independent security review. Passing these checks does not establish absence of defects or guarantee a competition outcome.

The HackerEarth attachment created before this audit must be replaced with the audited source ZIP before final entry. GitHub releases preserve earlier versions for provenance.
