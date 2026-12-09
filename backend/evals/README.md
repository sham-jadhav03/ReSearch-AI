# Research-AI evaluation

`questions.js` freezes search results, expected decisions, material facts, and acceptable source URLs for 20 questions about a fictional provider. The runner replaces Tavily responses with those fixtures and uses the configured live answer model. The URLs identify fixture records. The questions measure reasoning and citation behavior on fixed inputs.

From `backend`, run `npm run eval -- evals/current.json` with the backend environment configured. To evaluate an older revision, pass its `backend` directory as the second argument. It needs the backend dependencies available and uses the environment in the current working directory. Add `--resume` to fill missing or failed cases in the same report.

For each answer, score the cited claim–passage pairs that fully support the claim, and record the count over all cited pairs. Separately count the material claims backed by sufficient evidence over all material claims. Use “not applicable” when the denominator is zero. Record omitted facts, and compare the recommendation and arithmetic against the dated key. The baseline uses the original URL-only citation format.

For the review, use an object keyed by run name with an array of question reviews. Each review contains a question `id`, a `decision` of `correct`, `incorrect`, or `no answer`, an `omitted` array, and a `claims` array. For each claim, record `text` and a `pairs` array with one Boolean per cited passage. If several passages jointly support a claim, set `supported` explicitly based on the combined evidence. Run `node evals/score.js reviews <reviews.json>` to aggregate the judgments.

The [developer trial](trial.md) includes counterbalanced tasks and a command for computing completion time and success rates from participant records.
