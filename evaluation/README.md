# Evaluation protocol

`cases.json` is the development set. Prompts and response schemas have been revised after examining these results. Its scores are not held-out performance.

`holdout.json` is a separate authored synthetic set frozen before the first 7B model evaluation. Its SHA-256 is stored in `holdout.sha256`. The scorer sends ticket fields only; expected sources and groups are not part of agent input. Freeze model configuration and prompts on the development set before running it. Do not tune prompts after seeing held-out outcomes and continue calling the same set untouched.

Both sets are authored by the project, not independently collected customer data. Source prediction and correct escalation are measured before human confirmation. An eligible proposal is not a completed customer remediation. Actual model tokens are measured by llama.cpp. Report errors and false positive proposals alongside accuracy.
