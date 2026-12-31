# Runtime financial skills

`registry.json` is the versioned source of runtime instructions loaded by the financial manager. These are product skills, separate from `.agents/skills/` developer workflows.

Selection depends on the classified user intent and missing confirmed context. Raw user messages are classified locally and are never transmitted to the model. Model tools can only read minimized financial context and run the deterministic engine; they cannot confirm facts, change records, approve plans or perform transactions.

Changing a skill version requires running deterministic tests and the evaluation scenarios. Provider responses remain untrusted, even when they satisfy a JSON schema.
