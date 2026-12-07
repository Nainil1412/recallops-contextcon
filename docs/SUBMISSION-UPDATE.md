# Ready-to-apply HackerEarth update

The earlier entry was verified Published. This v0.2 package has not been applied by the agent because browser control is unavailable in the current chat. Open the existing entry and choose Edit Submission. Keep the current theme and repository URL. Replace the following fields and attachments, then review and perform Update yourself. Do not use Save as Draft on the already Published entry.

## Description

RecallOps shares reviewed support fixes through Meko across triage, specialist and reviewer workers. Signed-in reviewers confirm, reject, correct and revoke learnings. Each reuse checks approval, tenant, product/version, expiry and integrity. Domain relevance and final acceptance guards prevent a recognized failure from accepting a different issue family's fix.

The free local Qwen model has recorded development and frozen synthetic evaluations, including 19/20 correct on the frozen holdout. The final code passed 58 tests across ten rounds (580 test executions). Authenticated Chrome workflow and mobile-layout checks, SQLite restart/backup tests, and all 240 recorded replay views are documented.

The measured 30-ticket-per-arm comparison used 46,043 input tokens baseline and 41,096 shared, with 18 correct memory reuses. Recorded mean latency was 64.41s baseline and 58.30s shared at concurrency three. The final acceptance guard is explicitly replayed over those preserved real model outputs; it was not represented as a new live measurement. Final-policy outcomes are 29/30 correct baseline proposals and 28/30 shared, with zero incorrect accepted proposals on that replay. Shared mode had one additional escalation. These are authored synthetic cases, not production accuracy or customer productivity claims.

No customer-system action occurs. No paid model API, subscription or cloud compute is provisioned. The public recorded demo separates measured runs, earlier failures, rules-mode evidence and the final policy replay. Independent practitioner feedback has not been collected.

## Video URL

https://github.com/Nainil1412/recallops-contextcon/releases/download/v0.2.0-contextcon/recallops-v0.2.0-demo.mp4

## Demo Link

https://nainil1412.github.io/recallops-contextcon/replay/

## Repository URL

https://github.com/Nainil1412/recallops-contextcon

## Presentation attachment

recallops-v0.2.0-pitch.pdf from output/final-submission.

## Source Code attachment

recallops-v0.2.0-source.zip from output/final-submission.

## Instructions to Run

Node.js 24+ required. Extract the source ZIP into a folder, copy .env.example to .env and run npm start. Open http://127.0.0.1:4317 for the labelled offline rules fixture; no account or JavaScript package installation is needed for this quick-start.

For real Meko, configure your own free Meko key and initial default datapack ID privately in .env. Run npm run doctor, node --env-file-if-exists=.env src/setup.mjs, and npm run setup:accounts. Generated local login details stay in the ignored .data/credentials.json.

For local AI, Python 3.12 and compatible llama.cpp support are required. Run npm run setup:local to download the free checksum-pinned 3.8 GB model and install inference dependencies. Start npm run local:model in one terminal and npm start in another. Run npm ci before npm test or npm run test:ten. Free Meko quotas apply. See README and docs/METHODOLOGY.md for limits and measurement methods.

## Optional fields

Leave G2 Review Submission Link blank unless you personally have a genuine review. The portable recorded replay ZIP can be supplied as Additional File if desired.
