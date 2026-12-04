# Measured free-tier results

Live Meko retrieval with deterministic stages; 30 synthetic tickets per arm, six concurrent issue families per batch.

| Measurement                             | Full-context baseline | Shared memory |
| --------------------------------------- | --------------------: | ------------: |
| Source-correct fixture resolutions      |               30 / 30 |       30 / 30 |
| Verified fixes reused                   |                     0 |            20 |
| Estimated input tokens, bytes / 4       |                25,348 |        20,211 |
| Sum of per-task latency                 |              305.33 s |      457.32 s |
| Mean per-task latency under concurrency |               10.18 s |       15.24 s |
| Paid model API calls                    |                     0 |             0 |

The shared arm sent approximately 20.3% less estimated stage-input context. It was slower in this experiment because context retrieval, including focused retries, added remote calls. This prototype does not demonstrate latency savings or actual LLM token savings.

Six tickets introduce issue families; 24 repeat them. Twenty of those 24 repeats reused an approved fix. Retrieval misses fell back to the same source runbooks. Accuracy measures fixture source adherence, not real-world support quality. The synthetic reviewer automatically approved valid benchmark learnings.

The raw rows and sanitized traces are in `output/evidence`. The original local results remain ignored. Account identifiers are removed from the published trace copy. See METHODOLOGY.md for controls and limitations.
