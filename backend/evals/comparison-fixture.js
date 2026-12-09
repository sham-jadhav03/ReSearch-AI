import { buildSearchPassages } from "../src/ai/passages.js";

const asProvider = (name, records) => {
  const passages = buildSearchPassages(records.map(({ url, excerpt }) => ({ title: `${name} pricing`, url, content: excerpt })), "2026-12-09T09:00:00Z");
  const plans = records.map(({ plan, facts }, index) => ({
    name: plan,
    period: "monthly",
    facts: Object.entries(facts).map(([field, value]) => ({ field, value, passageId: passages[index].id, quote: passages[index].excerpt })),
  }));
  return { name, plans, passages };
};

export const fixtureProviders = [
  asProvider("Example One", [{
    url: "https://example.com/one/pricing", plan: "Starter",
    excerpt: "Starter costs $10 monthly and includes 2,000 basic searches. Additional requests are blocked.",
    facts: { billingUnit: "requests", monthlyFee: 10, includedUnits: 2000, overage: "blocked" },
  }]),
  asProvider("Example Two", [{
    url: "https://example.org/two/pricing", plan: "Credits",
    excerpt: "Credits costs $7 monthly and includes 2,000 credits. Credit usage varies by search mode.",
    facts: { billingUnit: "credits", monthlyFee: 7, includedUnits: 2000 },
  }]),
  asProvider("Example Three", [{
    url: "https://example.net/three/pricing", plan: "Pro",
    excerpt: "Pro costs $12 monthly and includes 3,000 requests. The Pro plan allows at most 1,000 requests monthly.",
    facts: { billingUnit: "requests", monthlyFee: 12, includedUnits: 3000, maxRequests: 1000 },
  }, {
    url: "https://example.net/three/limits", plan: "Pro",
    excerpt: "The Pro plan allows at most 3,000 requests monthly.",
    facts: { maxRequests: 3000 },
  }]),
];
