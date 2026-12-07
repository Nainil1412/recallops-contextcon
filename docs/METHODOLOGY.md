# Reproducible comparison

## Task and controls

Thirty synthetic tickets cover six issue families with five phrasings each. The first six tickets introduce each family; subsequent tickets repeat them with different text. Ground-truth source IDs live in `answers` and are used only by the scorer. The deterministic classifier does not receive those IDs or issue labels in ticket input.

Both arms use the same tickets, ordering, runbooks and agent implementations. Both execute in batches of six independent issue families, waiting for each batch before the next. Per-task latency is measured under that concurrency and should not be interpreted as isolated service latency. The baseline supplies all six runbooks to the specialist for every task. The shared arm searches memory, validates approved evidence, and supplies a single valid learned fix when available; it falls back to the same runbooks when no eligible fix is found. When broad context search misses an approved fix, focused memory search is attempted; this adds retrieval time and is included in latency. This is an intentionally simple full-context baseline, not an optimized RAG baseline. Do not generalize its payload reduction to all retrieval architectures.

The benchmark uses a fresh local approval registry per arm. It automatically approves source-verified candidate memories as a synthetic benchmark reviewer. Manual human approval is demonstrated separately in the dashboard. Meko may already contain old synthetic test memories, but only IDs in the current registry are eligible; old records cannot contaminate reuse counts.

## Measurements

- Accuracy: resolved status plus expected source ID; this measures fixture routing/source adherence, not semantic customer satisfaction.
- Reuse: a valid memory returned by retrieval and accepted by the local gate.
- Latency: elapsed time for each complete resolution, including remote calls in live mode. Approval latency is outside the task timing.
- Input/output token estimates: UTF-8 bytes/4 of the serialized stage payloads. No tokenizer or model provider is used.
- Cost: no paid model API calls. Free service quotas are consumed. No dollar saving is claimed.

Raw rows include both arms, and the report contains a dataset digest. The report distinguishes offline and Meko modes. Live Meko observations and fixture observations must never be pooled as equivalent measurements.

## Limitations and next experiments

The dataset is small and authored with the runbooks. The rule-based triage recognizes a fixed vocabulary. It is not a held-out natural-language benchmark. Three agent stages do not establish independent-model collaboration. Tenant checks use fixture metadata; they do not establish security isolation. Production comparison should add unseen paraphrases, ambiguous issues, multilingual tickets, model-based reasoning, an optimized retrieval baseline, randomized arm order, repeated trials and confidence intervals.

The free benchmark deliberately does not call a paid model to produce impressive token numbers. Remote model APIs are disabled in this free-only build.

## Local AI extension (v0.2)

`npm run benchmark:local` uses separate triage/specialist/reviewer workers and actual llama.cpp token usage. It creates separate Meko conversations and agent namespaces using one service credential. It compares the same 30 fixtures per arm at concurrency three, with fresh local approval registries. Baseline runs first, so model/cache/network ordering can confound results. A source-correct candidate is approved by an explicitly synthetic oracle reviewer to test reuse. This is a benchmark device, not human feedback or evidence of a completed customer remediation. Approval is outside task latency.

`npm run evaluate:local` scores the development set; `npm run evaluate:local -- --holdout` scores the separate frozen authored set. Expected labels are withheld from agents. Correct proposals and escalations are evaluated before human confirmation. Earlier small-model failures remain in the evidence package. No real-user success rate or dollar savings are inferred.

Approved memory examples retain the observed problem. In shared mode, Meko retrieves eligible examples before triage; only locally approved, current, same-tenant references are passed to the agent. Authority is rechecked after retrieval, so concurrent revocation prevents an example from being presented as reviewed. The specialist receives a compact source/problem/steps projection after the gate, while the full envelope remains in the audit registry.

Token and latency analysis of the local-AI comparison uses the intersection of tasks completed in both arms. A failed task’s partial inference usage is unavailable; it is excluded from both sides of token/latency comparison instead of being treated as zero. Quality and error counts retain all unique attempted tickets. Post-proposal confirmation/recording errors, when present, are reported separately from source-selection quality. `node src/analyze-local.mjs` reproduces this analysis.
