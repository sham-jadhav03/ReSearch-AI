import assert from "node:assert/strict";
import test from "node:test";
import { estimateMonthlyCost, renderComparison } from "../src/ai/comparison-pricing.js";
import { finalizeEvidence } from "../src/ai/evidence.js";
import { comparisonSchema } from "../src/validators/chat.validator.js";
import { fixtureProviders } from "../evals/comparison-fixture.js";

test("validates the comparison request independently of ordinary chat", () => {
  const comparison = { providerIds: ["brave", "exa"], monthlyRequests: 2000, budget: 15.01, currency: "USD" };
  assert.deepEqual(comparisonSchema.parse(comparison), comparison);
  for (const variation of [
    { providerIds: [] }, { providerIds: ["brave", "brave"] }, { providerIds: ["invalid"] },
    { currency: "EUR" }, { monthlyRequests: 0 }, { monthlyRequests: 3.2 }, { budget: 0.001 },
  ]) assert.equal(comparisonSchema.safeParse({ ...comparison, ...variation }).success, false);
});

test("calculates prorated overage, credits and whole packs, monthly minimums, and recurring spending credit", () => {
  const metered = { billingUnit: "requests", monthlyFee: 10, includedUnits: 1000, overage: "metered", overagePrice: 5, overageUnits: 1000 };
  assert.deepEqual(estimateMonthlyCost(metered, 1500, 15), { cost: 12.5, status: "qualifies" });
  assert.deepEqual(estimateMonthlyCost(metered, 3000, 15), { cost: 20, status: "over-budget" });
  const pack = { billingUnit: "credits", creditsPerRequest: 2, monthlyFee: 4, includedUnits: 0, overage: "packs", overagePrice: 3, overageUnits: 1000 };
  assert.deepEqual(estimateMonthlyCost(pack, 501, 10), { cost: 10, status: "qualifies" });
  const minimum = { ...metered, monthlyFee: 0, includedUnits: 0, minimumMonthly: 6, overagePrice: 4 };
  assert.equal(estimateMonthlyCost(minimum, 1000, 15).cost, 6);
  assert.equal(estimateMonthlyCost(minimum, 2000, 15).cost, 8);
  const credit = { ...minimum, minimumMonthly: 0, overagePrice: 5, includedSpend: 5 };
  assert.equal(estimateMonthlyCost(credit, 2000, 15).cost, 5);
  assert.deepEqual(estimateMonthlyCost({ monthlyFee: 30 }, 2000, 15), { cost: 30, status: "over-budget", lowerBound: true });
});

test("renders supported, missing, conflicting, and failed lookups and changes the decision across a limit", () => {
  const providers = [...fixtureProviders, { name: "Lookup failure", plans: [], passages: [] }];
  const text = renderComparison({ monthlyRequests: 2000, budget: 15 }, providers);
  assert.match(text, /Example One Starter has the lowest confirmed estimate at \$10\.00/);
  assert.match(text, /Example Two.*Could not confirm\. Missing billing unit or credits per basic search/);
  assert.match(text, /monthly request limit: 1,000 \[source\].*vs\. 3,000 \[source\].*Does not qualify.*\$12\.00 \(qualifies\)/);
  assert.match(text, /Lookup failure.*Official evidence lookup returned no passages/);
  const passages = new Map(providers.flatMap((provider) => provider.passages.map((passage) => [passage.id, passage])));
  const { citations } = finalizeEvidence([{ type: "text", text }], passages);
  assert.deepEqual(citations.map(({ url }) => url), [...passages.values()].map(({ url }) => url));

  const aboveCap = renderComparison({ monthlyRequests: 2001, budget: 15 }, fixtureProviders);
  assert.match(aboveCap, /^\*\*No plan could be confirmed within budget/);
  assert.match(aboveCap, /Example One.*Included usage is a hard limit/);
});

test("rejects quotes that cannot be located in the provider's own results", () => {
  const [provider] = structuredClone(fixtureProviders);
  provider.plans[0].facts.find(({ field }) => field === "monthlyFee").quote = "Fabricated text.";
  assert.match(renderComparison({ monthlyRequests: 2000, budget: 15 }, [provider]), /Could not confirm\. Missing monthly fee/);
});

test("retrieves only official provider passages and resolves the streamed comparison citations", async (t) => {
  for (const name of ["PORT", "MONGO_URI", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN", "JWT_SECRET", "EMAIL_SECRET", "GEMINI_API_KEY", "GROQ_API_KEY", "TAVILY_API_KEY"]) {
    process.env[name] ??= "test";
  }
  process.env.NODE_ENV = "test";
  const { FALLBACK_CHAIN, getModel, tavily } = await import("../src/ai/model.js");
  const { generateComparison } = await import("../src/services/comparison.service.js");
  const excerpt = "Starter costs $10 monthly and includes 2,000 basic searches.";
  const search = t.mock.method(tavily, "search", async () => ({ results: [
    { url: "https://api-dashboard.search.brave.com/documentation/pricing", content: excerpt },
    { url: "https://brave.com.example.org/pricing", content: "Unrelated pricing." },
    { url: "https://brave.com/blog/search-api-launch", content: "Pricing at launch." },
    { url: "https://api-dashboard.search.brave.com/news/legacy-pricing", content: "Legacy pricing." },
  ] }));
  t.mock.method(getModel(FALLBACK_CHAIN[0]), "withStructuredOutput", () => ({
    invoke: async (messages) => {
      const { passages } = JSON.parse(messages[1].content);
      assert.equal(passages.length, 1);
      return { plans: [{ name: "Starter", period: "monthly", facts: [
        { field: "monthlyFee", value: 10, quote: excerpt, passageId: passages[0].id },
        { field: "includedUnits", value: 2000, quote: excerpt, passageId: passages[0].id },
      ] }] };
    },
  }));

  const events = [];
  const result = await generateComparison({ providerIds: ["brave"], monthlyRequests: 2000, budget: 15 }, (event) => events.push(event));
  assert.equal(search.mock.callCount(), 2);
  assert.ok(search.mock.calls.every(({ arguments: args }) => args[1].includeDomains.includes("api-dashboard.search.brave.com")));
  assert.equal(result.citations.length, 1);
  assert.match(result.finalMessage, /Brave Search Starter has the lowest confirmed estimate at \$10\.00/);
  assert.deepEqual(events.map(({ type }) => type), [
    "tool-call-start", "tool-call-delta", "tool-call-start", "tool-call-delta",
    "tool-call-result", "tool-call-result", "text-delta",
  ]);
});
