---
name: agent-evaluations
description: Engineering workflow for agent evaluations.
---

# Agent Evaluations

Read AGENTS.md first.

Maintain deterministic cases in evals/ and packages/agent. Mock Responses outputs; check schema and tool validation, prompt isolation, missing-information questions, user protections and no automatic writes. Live evals require explicit opt-in plus configured model access.

Keep handwritten code files under 200 lines and report actual verification.

Exercise prompt injection in documents with a tool-free interpreter. Check review_history and review_recurring for aggregate-only context. Run the optional synthetic check-documents probe only with authorized live model access.
