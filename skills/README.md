# Runtime financial skills

`registry.json` is the versioned source of runtime instructions loaded by the financial manager. These are product skills, separate from `.agents/skills/` developer workflows.

Selection depends on the classified user intent and missing confirmed context. Raw user messages are classified locally and are never transmitted to the model. Model tools can only read minimized financial context and run the deterministic engine; they cannot confirm facts, change records, approve plans or perform transactions.

The review_recurring tool receives bounded observations from approved history. Candidate indices correspond to the owner's recurring list. Business labels, source descriptions, identifiers and transaction rows stay out of model requests. Ask before interpreting cost changes, overlapping subscriptions or uncertain spending. Respect manual-only histories.

Changing a skill version requires running deterministic tests and the evaluation scenarios. Provider responses remain untrusted, even when they satisfy a JSON schema.
