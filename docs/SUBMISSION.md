# RecallOps - Verified collective memory for support teams

## Theme

Agentic support: Never Solve It Twice.

## Description

RecallOps helps support teams carry a verified fix from one resolution to the next. Triage, specialist and reviewer stages share context through Meko. A human approves a candidate learning before it becomes reusable. Every reuse checks tenant, product version, expiry and revocation, and the dashboard exposes the source and decision trace.

The demonstration uses 30 synthetic support tickets across six recurring issue types. Resolve a signature-verification problem, approve the learning, then watch another run retrieve it for a differently worded ticket. Revoke the memory and the next run rejects it. Unknown or unsupported issues escalate instead of inventing instructions.

Meko stores approved memories, ticket conversations, searchable runbooks and the benchmark report artifact. A local evidence registry prevents retrieved text from claiming its own approval. The default offline demonstration uses deterministic rules. Optional local AI uses three isolated worker agents, measured local inference tokens and mandatory human confirmation. No paid model calls are configured. Benchmarks distinguish measured latency and reuse from estimated context size; no provider token or cost saving is claimed.

## Instructions to run

Install Node.js 24 or newer. Extract the source archive, copy .env.example to .env and run npm start. Open http://127.0.0.1:4317. No dependency installation is needed. Offline fixtures work without an account. For live mode, configure your own free Meko key and default datapack ID, run npm run doctor, then node --env-file-if-exists=.env src/setup.mjs, then npm run setup:accounts before restarting npm start. Run npm ci before npm test. Run npm run benchmark for the rules-only paired comparison. For authenticated review and SQLite, run npm run setup:accounts. Optional local AI: npm run setup:local, then npm run local:model in another terminal.

## Demonstration sequence

T-1001 -> inspect pending learning -> enter reviewer name -> approve -> T-1007 -> inspect reused memory and Meko trace -> revoke -> T-1013 -> inspect rejection.

## Honest scope

This is a bounded support prototype. No actual customer changes occur, no independent-user knowledge promotion is claimed, and no paid infrastructure is provisioned. Authenticated local operator/reviewer roles and SQLite persistence are implemented. Public production deployment still needs hardened identity, separate production datapacks and broader model evaluation.
