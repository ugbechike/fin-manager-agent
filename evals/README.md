# Manager evaluations

`scenarios.json` lists product-level acceptance scenarios. Automated deterministic coverage lives in `packages/agent/src/*.test.ts` and the financial-engine tests. Model calls are mocked; running the default suite sends no financial data externally.

For an optional live evaluation, configure `OPENAI_API_KEY` and the exact `OPENAI_MODEL`, create synthetic account/goal/bill data, and explicitly enable model sharing in Manager. The client verifies model access and never substitutes a model. Review the result against every scenario's `expect` text; live quality remains a manual release gate. Never use actual statements or personal data in evaluations.

The manager's numeric results are supplied only by deterministic tools and rendered separately. Model-generated prose with digits/currency/percentage symbols is rejected to prevent unverified quantitative advice. This is a conservative interface constraint, not a claim that LLM prose cannot be mistaken.
