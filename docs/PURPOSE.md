# Why RecallOps exists

Imagine a customer reports that payment notifications are failing. A support specialist discovers that middleware changed the request body and broke signature verification. The specialist fixes the issue, but the explanation stays inside one ticket.

Tomorrow a different customer describes the same problem in different words. Another agent starts again. That wastes effort and can produce inconsistent advice.

RecallOps preserves the verified fix so the next support run can find it. A person reviews the learning before it becomes reusable. Each fix carries its source, product version, customer scope and expiry. The next run checks those conditions and shows why it used or rejected the memory.

## Why Meko is needed

An agent's conversation is temporary and usually belongs to one tool. Meko provides a shared context layer outside that conversation. It stores knowledge, memories, conversations, artifacts and decision traces in one datapack. RecallOps uses it to carry approved fixes between resolution runs.

Meko is also a required technology for ContextCon. Merely adding a chat interface would not demonstrate the hackathon's core idea. The demo must show one run learning something that changes a later run.

## Why approval and expiry matter

A shared memory can spread a bad fix as efficiently as a good fix. An old workaround can become dangerous after a product update. A customer-specific solution may be wrong for another customer. RecallOps makes the decision to reuse a fix visible and revocable.

## Who could use it

A small software support team, a technical customer-success team, or an internal IT help desk handling recurring issues. The current demonstration uses fictional StudioCloud tickets. No real customer system is connected.

## Why this could compete

It demonstrates the central requirement in a short story: resolve, review, remember, reuse, revoke. The dashboard exposes the evidence. The paired benchmark is reproducible. The safety tests show that shared memory has controls. These are strengths against the published judging criteria; they do not guarantee a prize.

## What remains beyond the prototype

The default offline demo uses bounded deterministic stages. Optional local AI, role-based sessions and SQLite storage are implemented. A general-purpose support system still needs broader validated retrieval, reliable model evaluation on unseen real-world problems, production identity and stronger infrastructure isolation. Paid APIs are not enabled by this project.
