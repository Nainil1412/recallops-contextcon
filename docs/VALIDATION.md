# Technical validation

The final regression suite has 58 tests and passed ten complete rounds (580 test executions). Run `npm ci`, then `npm run test:ten`. The runner writes all ten results, including failures, to `results/ten-pass-validation-v0.2.json`. Published evidence is in `output/evidence`.

Coverage includes source contracts, ambiguity and unsupported products, untrusted/expired/tampered/revoked evidence, concurrent approval and revocation, retrieval failure parsing, isolated worker failures, authentication and session expiry, role/tenant/CSRF boundaries, SQLite transactions and stale writers, real backup restore, legacy migration, restart persistence, bounded queues, UI roles and escaping, human corrections, rejection of reused proposals, and exclusion of rejected outcomes from accepted-reuse counts.

The model checks are separate: 22/24 development outcomes and 19/20 frozen authored holdout outcomes were correct, with zero incorrect positive proposals and zero execution errors in those two runs. Supported cases were missed. These limited synthetic results do not establish general support accuracy. The app requires a human to confirm AI proposals and performs no customer-side remediation.

The local HTTP load check uses 100 requests at concurrency ten with SQLite, rules and no Meko or inference. The portable source archive also passed a clean extraction/startup/restart/reuse check without private credentials or model weights. Neither establishes production capacity.

DOM tests are not Chrome walkthroughs. A fresh Chrome walkthrough passed on an isolated authenticated rules fixture, including mobile layout, roles, corrections, reuse, rejection, revocation and escaped input. The earlier HackerEarth v0.1.2 entry was visibly Published; the current release update is pending. Independent practitioner feedback has not been collected. Passing tests does not establish absence of bugs or guarantee a contest result.

Final browser-control availability: earlier Chrome workflow and mobile-layout evidence is preserved. Browser control was later removed from this chat, so the final acceptance change is validated through engine regression and replay of recorded model decisions, rather than a new Chrome run. All 240 build/ticket/arm views in the public replay also passed DOM integration checks. The HackerEarth update has not been applied by the agent.
