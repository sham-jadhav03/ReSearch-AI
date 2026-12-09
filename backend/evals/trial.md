# Developer trial

Recruit a few developers and assign them alternately to the two orders below. Give each participant only their task prompt. Use the same instructions, a ten-minute limit, and the same starting state for both workflows.

| Order | First task | Second task |
| --- | --- | --- |
| 1 | Task A with Research-AI | Task B with usual web search |
| 2 | Task A with usual web search | Task B with Research-AI |

## Task A

You need 2,000 basic web searches per month and can spend up to $15 USD. Compare Brave Search and Tavily. Identify the lowest confirmed monthly cost and any plan you cannot verify. Submit the plan, estimated cost, arithmetic, and links supporting the price and usage assumptions.

## Task B

You need 1,100 basic web searches per month and can spend up to $10 USD. Compare Exa and Tavily. Identify the lowest confirmed monthly cost and any plan you cannot verify. Submit the plan, estimated cost, arithmetic, and links supporting the price and usage assumptions.

## Facilitation and scoring

Before each session, check both tasks against each provider’s official documentation and write down the date, decision, arithmetic, and supporting passages. Use that answer key to grade both workflows. Start timing when the participant sees the task. Stop at submission or at the time limit. Mark an outcome correct only if the decision and arithmetic agree with the dated key or it accurately describes a gap in the official evidence. Mark it sourced only if the links support the material claims.

Start with each provider’s pricing and billing documentation. [Brave Search](https://api-dashboard.search.brave.com/app/plans?tab=normal), [Tavily](https://docs.tavily.com/documentation/api-credits), [Exa](https://exa.ai/pricing).

Save one JSON object per attempt in an array. Use anonymous participant IDs and record both completed and unsuccessful attempts. This is the input format, with blank values represented by `null` until a participant completes a task.

```json
[{ "participant": "P01", "task": "A", "workflow": "research-ai", "seconds": null, "correct": false, "sourced": false }]
```

Run `node evals/score.js trial <attempts.json>` from `backend` to report success counts and the median time among correct, sourced outcomes for each workflow.
