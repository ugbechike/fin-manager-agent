# Deterministic financial engine

All amounts are integer minor units and validated against shared contracts. Mixed-currency aggregation fails explicitly; currency conversion is not implied. Decimal.js handles precision-sensitive division and interest.

- `generatePaydays(income, from, to)`: semi-monthly (15th and last day), monthly (capped anchor day) and anchored biweekly schedules; optional previous/next business day adjustment and explicit holidays. Maximum ten-year horizon.
- `calculatePlan({ accounts, obligations, income, date })`: chequing balances verified on the plan date (existing savings remain protected), existing reserves, per-bill funding opportunities, same-day settlement caution, minimum cash and projected known-bill shortages. Does not add expected salary to current balances. Recurring due dates are never silently advanced as if paid.
- `allocateGoals(goals, income, headroom)`: payday contributions toward goals in recorded order, capped by remaining targets and safe cash. `calculatePlan` includes these goal allocations and deducts them from discretionary cash; no contributions are proposed during a shortage. Monthly targets use 24/12/26 annual payments depending on schedule, with the biweekly approximation stated.
- `assessGoals(overview, date?)`: conditional deadline scenarios from the lower of observed/configured income and the larger of historical costs/recorded recurring bills. Current goal scenarios share one surplus; each alternative is explicitly a mutually exclusive full-surplus scenario. Missing baseline or income yields unknown feasibility. Pass the assessment date explicitly; the deterministic default is the latest account date or baseline end.
- `summarize(transactions)`: separates consumption/refunds, income, savings, investments, debt principal and interest. Transfers, borrowing and card repayments are not consumption or income.
- `reconcile(existing, incoming, source, createId?)`: exact idempotency and manual-to-import reconciliation. Caller can supply an ID factory for deterministic tests; default uses Web Crypto random UUIDs.
- `detectRecurring(transactions)`: repeated same-amount category candidates separated by 20–40 days. Candidates require review; merchant identity and subscription usage cannot be inferred.
- `netWorth(accounts)`: sums signed assets and liabilities. Amounts owed are negative balances.
- `projectCashFlow(initial, events, minimumCash?)`, `budgetRemaining(limit, spent)` and `projectSavings(current, monthly, months)` use explicit inputs; savings assumes no return.
- `assessGoal(goal, date, sustainableMonthlyContribution)`: compares a verified contribution with the target and timeline; does not invent affordable contributions.
- `simulateDebt(input)`: capped monthly cash, minimum-payment warnings, APR, rounding and actual monthly payment dates. Fixed monthly accrual is an explicit assumption; lender-specific daily interest, fees, variable rates and minimum rules require additional data.

Reserve allocations are proposals, not money movements. Updating balances, confirming bill payments, advancing due dates and approving plans remain application/user responsibilities. Known-bill cash projections are conditional on expected income and recorded expenses; incomplete obligations cannot establish a safe discretionary budget.
