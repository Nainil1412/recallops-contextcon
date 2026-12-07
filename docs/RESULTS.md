# Measured free-tier results

Live Meko retrieval with deterministic stages, rerun after the logic audit. Thirty synthetic tickets per arm, six concurrent issue families per batch.

| Measurement | Full-context baseline | Shared memory |
| --- | ---: | ---: |
| Source-correct fixture resolutions | 30 / 30 | 30 / 30 |
| Verified fixes reused | 0 | 22 |
| Estimated input tokens, bytes / 4 | 25,348 | 19,831 |
| Sum of per-task latency | 323.25 s | 483.03 s |
| Mean per-task latency under concurrency | 10.78 s | 16.10 s |
| Paid model API calls | 0 | 0 |

The shared arm sent approximately 21.8% less estimated stage-input context. It was slower because retrieval added remote calls. This does not demonstrate latency savings or actual LLM token savings.

Six tickets introduce issue families; 24 repeat them. 22 of those repeats reused an approved fix. Retrieval misses fell back to the same source runbooks. Accuracy measures fixture source adherence, not real-world support quality. The benchmark uses a synthetic reviewer.

The raw rows and sanitized traces are in output/evidence. Account identifiers are removed from the published trace copy. Earlier release results remain historical observations. See METHODOLOGY.md and LOGIC-AUDIT.md for controls and limitations.

## Version 0.2 technical checks

The expanded suite passed ten full rounds of 58 tests (580 test executions). It covers authenticated operator/reviewer roles, tenant isolation, CSRF, isolated agent workers, transactional SQLite, restart/backup recovery, migration, proposed-resolution confirmation and rejection, and DOM-based interface behavior. DOM tests do not substitute for a Chrome walkthrough.

A local HTTP/SQLite rules-mode load check completed 100 requests at concurrency 10 with zero failures and 100 persisted runs. Its p95 was 57.13 ms. This excludes model inference and Meko and is not a production capacity result.

The Qwen 1.5B development evaluation produced 14/24 correct outcomes and seven incorrect positive proposals. Those historical runs predate mandatory proposal confirmation and labelled positives “resolved”; that label does not establish real resolution. No customer actions occurred. The model is not ready for autonomous support. Model development results are reported separately from deterministic fixture adherence.

## Frozen 7B development configuration

The pinned Qwen 2.5 7B Q3_K_M model scored 22/24 correct on the development set, with zero incorrect positive proposals, all 12 negative cases correctly escalated, and zero execution errors. Two supported cases were missed. Actual local inference usage was 35,975 input and 450 output tokens. These are development cases, not unseen customer data. All proposals require human confirmation in the app.

## Frozen authored holdout

With unchanged model weights, prompts and response schema, the separate 20-case synthetic holdout scored 19/20 correct: zero incorrect positive proposals, all eight negative cases correctly escalated, one supported upload case missed, and zero execution errors. Actual inference usage was 30,596 input and 392 output tokens. Configuration and dataset checksums are in `evaluation/frozen-configuration.json`. These are authored examples, not independent customer tickets. Development and holdout quality runs shared the local inference service; their latency rows include contention and are not a capacity benchmark.

## Final acceptance policy and measured trade-off

The last complete live measurement recorded 29/30 source-correct baseline proposals and 28/30 shared proposals, with no service errors. Raw outputs contained a callback-to-upload routing mistake in each arm. The final cross-family acceptance guard rejects both. Its result is verified by deterministic replay of all 60 recorded decisions and by an end-to-end engine regression test; it is not presented as a new live inference run. All original outputs and configuration hashes are preserved.

Under the final acceptance policy, the same 60 recorded decisions yield 29/30 correct baseline proposals and 28/30 correct shared proposals, with zero incorrect accepted proposals. Shared memory supplies 18 correct reuses. Measured input tokens were 46,043 baseline and 41,096 shared (10.74% lower). Recorded mean latency at concurrency three was 64.41s baseline and 58.30s shared. Those timing measurements predate the final acceptance check and do not measure its overhead. Shared mode had one additional escalation; equal quality or real-world productivity is not claimed.
