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
