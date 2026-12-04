# RecallOps

Support teams should not solve the same problem twice. RecallOps turns a resolved ticket into a reviewed, versioned learning that another support run can reuse through Meko. Each answer links to its source and an inspectable decision trace.

ContextCon entry: **Agentic support / Never Solve It Twice**. The app uses three bounded agents (triage, specialist, reviewer) and an evidence gate. Free mode uses deterministic agents, not a language model. This is a working prototype, not a claim of production readiness or a guaranteed competition result.

## Run for free

Node 22.12+; no npm dependencies or install step.

```sh
cp .env.example .env
npm start
```

Open http://127.0.0.1:4317. Offline mode is clearly labelled and uses local fixtures.

For real Meko retrieval, create a free Meko account, create a key in Settings > API Keys, and enter `MEKO_API_KEY` and an initial `MEKO_DATAPACK_ID` in `.env`. Keep this file private. Then:

```sh
npm run doctor
node --env-file-if-exists=.env src/setup.mjs
npm start
```

Setup creates or reuses the `recallops-contextcon` datapack, uploads six synthetic runbooks, and sets live mode in `.env`. It never upgrades an account, provisions paid compute, or calls a paid model. Meko's free quotas still apply. Setup preserves the existing default datapack. A first setup needs that default datapack ID to create its setup conversation.

## Five-minute judge walkthrough

1. Resolve T-1001 with collective memory enabled. Triage classifies the issue, the specialist proposes source steps, and the reviewer checks them.
2. Inspect the pending learning. Enter your reviewer name and approve it. Approval writes an evidence envelope to Meko memory.
3. Resolve T-1007. The ticket wording differs, but it has the same underlying problem. After Meko indexing, the trace should show the approved learning reused. A fresh, unindexed memory may require a later search; a missing match is never reported as reuse.
4. Open the trace and inspect the retrieval, gate decision, source and reviewer result.
5. Revoke the learning, then resolve T-1013. The local approval authority rejects revoked evidence even if Meko still retrieves it.

The app does not execute changes in customer systems. All tickets are synthetic and all proposed steps are human-readable instructions.

## Validation and benchmarks

```sh
npm test
npm run benchmark
```

The benchmark runs 30 tickets per arm on the same inputs and writes raw rows, summaries and traces to ignored `results/`. In live mode, it uses actual Meko calls and stores a report artifact there. Benchmark approvals use an explicitly labelled synthetic reviewer; they are not human approvals. The run consumes free-tier requests and does not buy credits.

No model API is used by the default server or benchmark. Reported token estimates use UTF-8 bytes divided by four; they are payload proxies, not billed tokens. Latency includes network calls and differs substantially between local fixture and live Meko runs. These results cannot establish LLM answer quality, provider cost savings or production support performance.

## Architecture

Browser -> loopback Node server -> triage -> Meko context_search -> evidence gate -> specialist -> reviewer -> pending learning -> human approval -> Meko memory_add -> next resolution.

The same Meko datapack stores conversations, approved fixes, searchable runbooks and a benchmark artifact. Agent roles share a service principal; they are distinct logical stages, not separate authenticated users. A local approval registry validates remote memory references. This is cross-stage/cross-session reuse for one service account; team-wide knowledge promotion is not implemented. Traces contain inputs, outputs and concise evidence, not hidden model reasoning.

The free prototype keeps source documents locally for deterministic resolution and uploads them to Meko for retrieval inspection. It does not depend solely on Meko knowledge for its source-of-truth validation. The context layer is therefore genuinely integrated, with clear limits on what is measured.

## Evidence gate

Retrieval text cannot approve itself. A reusable learning must match a locally approved ID and a recomputed digest, belong to the ticket's tenant and product, match its product version, remain unexpired and have approved status. Approval rechecks the source, expiry and candidate revision after remote writes. The final local commit rechecks reused evidence so an in-flight operation cannot override revocation. The reviewer additionally requires every proposed step to match the current authoritative source. Unknown, ambiguous and unsupported-product issues escalate.

Local mode is bound to 127.0.0.1 and has host, origin and request-token checks. It has no user authentication, secure team approval identity, database-backed multiuser authorization, or hardened public deployment. Tenant matching is an application check inside one synthetic datapack, not a substitute for production datapack separation.

The JSON store supports a single server process. Do not run multiple servers on different ports against the same `.data` directory. See [the logic audit](docs/LOGIC-AUDIT.md) for reproduced defects, fixes and verification boundaries.

## Files

- `src/engine.mjs`: agent stages, approval and evidence gate
- `src/meko.mjs`: Streamable HTTP MCP client, live tool discovery and error handling
- `src/fixtures.mjs`: 30 tickets, six runbooks and rejected evidence fixtures
- `src/benchmark.mjs`: paired comparison and raw output
- `public/`: dependency-free dashboard
- `test/`: safety, reuse and protocol checks
- `docs/`: purpose, methodology and submission text

## Sources

[ContextCon requirements](https://www.hackerearth.com/lp/challenges/contextcon), [Meko MCP reference](https://docs.mekodata.ai/reference/mcp-server/), [Meko datapack API](https://docs.mekodata.ai/reference/datapack-api/).

## License

MIT. See LICENSE. Meko is a separate product with its own license and service terms.
