# RecallOps — Verified Collective Memory for Support Teams

## Theme

Challenge 2: Never Solve It Twice.

## Description

RecallOps carries a reviewed support fix between independent agent runs through Meko. Triage, specialist and reviewer workers use separate Meko agent conversations with one service credential. A signed-in reviewer confirms, corrects or rejects a proposed resolution before its learning becomes reusable. The evidence gate checks tenant, product, version, expiry, integrity and revocation. A relevance guard excludes unrelated approved examples before triage; unknown wording receives only an exact reviewed precedent.

Meko stores searchable runbooks, approved fix envelopes, ticket exchanges, measured local-model usage and benchmark artifacts. SQLite preserves review outcomes and audit history across restarts. The dashboard exposes canonical source steps and decision traces. No customer-system changes are executed.

The free local Qwen model scored 22/24 on authored development cases and 19/20 on a separate frozen authored holdout, with no incorrect positive proposals in either run. A fresh 12-case approved-memory robustness set scored 11/12, with all negative cases correctly escalated. Supported cases were missed. These are synthetic evaluations, not independent customer accuracy or real-user productivity claims.

The initial 30-task-per-arm local-AI comparison exposed unrelated-memory interference. Its raw results are preserved. The measured comparison and a clearly labelled replay of the final acceptance guard accompany the release. The last guard adds no model calls; recorded token and latency values are retained, not re-measured. A synthetic oracle supplies benchmark approvals; this is not real-user feedback.

The current suite passed 58 tests across ten rounds (580 test executions). Chrome checks cover authenticated roles, review, correction, rejection, reuse, revocation, literal rendering of injected HTML, and mobile layout. The public replay distinguishes actual local-AI recordings from historical rules-mode evidence.

## Run instructions

Use Node.js 24 or newer. Extract recallops-source.zip and open the recallops folder. Copy .env.example to .env, run npm start, and open http://127.0.0.1:4317 for the explicitly labelled offline rules fixture. This quick-start requires no account or JavaScript package installation.

For live Meko, configure your own free Meko key and default datapack ID in the private .env file. Run npm run doctor, node --env-file-if-exists=.env src/setup.mjs, and npm run setup:accounts. Generated operator/reviewer passwords are stored privately in .data/credentials.json. Do not publish that file.

For local AI, install Python 3.12 and run npm run setup:local. This downloads approximately 3.8 GB of free, checksum-pinned model weights and installs pinned inference dependencies. Run npm run local:model in one terminal, then npm start in another. Model files are not included in the archive. The current machine uses Apple Metal; other machines need compatible llama.cpp support and sufficient memory.

Run npm ci before npm test or npm run test:ten. Run npm run benchmark for the historical rules comparison or npm run benchmark:local for local AI. Free Meko quotas apply. No paid model API, subscription or cloud compute is provisioned.

## Demo

Public recorded walkthrough: https://nainil1412.github.io/recallops-contextcon/replay/

Operator proposes a synthetic ticket; reviewer inspects its source and confirms or corrects the diagnosis. A later run recalls the approved learning. The reviewer may decline a particular reused proposal without revoking a generally useful memory, or revoke the memory globally. Unsupported cases escalate.

## Remaining scope beyond the contest prototype

Independent support-practitioner feedback has not been collected. Public production deployment would require hardened identity, separated production context infrastructure and broader evaluation. Test results do not establish absence of bugs or guarantee a prize.
