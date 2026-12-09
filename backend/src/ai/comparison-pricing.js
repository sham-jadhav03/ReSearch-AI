import { z } from "zod";

const fieldRules = {
  billingUnit: z.enum(["requests", "credits"]),
  monthlyFee: z.number().min(0).max(1_000_000),
  minimumMonthly: z.number().min(0).max(1_000_000),
  includedUnits: z.number().min(0).max(1_000_000_000),
  includedSpend: z.number().min(0).max(1_000_000),
  creditsPerRequest: z.number().positive().max(1_000_000),
  maxRequests: z.number().int().min(0).max(1_000_000_000),
  overage: z.enum(["blocked", "metered", "packs"]),
  overagePrice: z.number().min(0).max(1_000_000),
  overageUnits: z.number().positive().max(1_000_000_000),
};

const fieldLabels = {
  billingUnit: "billing unit",
  monthlyFee: "monthly fee",
  minimumMonthly: "minimum monthly charge",
  includedUnits: "included usage",
  includedSpend: "included spending credit",
  creditsPerRequest: "credits per basic search",
  maxRequests: "monthly request limit",
  overage: "overage rule",
  overagePrice: "overage price",
  overageUnits: "units per overage price",
};

export const pricingSchema = z.object({
  plans: z.array(z.object({
    name: z.string(),
    period: z.enum(["monthly", "pay-as-you-go"]),
    facts: z.array(z.object({
      field: z.enum(Object.keys(fieldRules)),
      value: z.union([z.number(), z.string()]),
      passageId: z.string(),
      quote: z.string(),
    })),
  })),
});

const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 6 });
const currencyFields = new Set(["monthlyFee", "minimumMonthly", "includedSpend", "overagePrice"]);
const formatValue = (field, value) => typeof value !== "number"
  ? value
  : (currencyFields.has(field) ? usd : quantity).format(value);

export const estimateMonthlyCost = (facts, requests, budget) => {
  const floor = Math.max(facts.minimumMonthly ?? 0, facts.monthlyFee ?? 0);
  const unknown = (reason) => floor > budget
    ? { status: "over-budget", cost: floor, lowerBound: true }
    : { status: "unknown", reason };
  if (facts.maxRequests !== undefined && requests > facts.maxRequests) {
    return { status: "limited", reason: `Monthly limit of ${quantity.format(facts.maxRequests)} searches` };
  }
  const unitsPerRequest = facts.billingUnit === "requests" ? 1 : facts.creditsPerRequest;
  if (facts.billingUnit === undefined || unitsPerRequest === undefined) return unknown("Missing billing unit or credits per basic search.");
  if (facts.monthlyFee === undefined || facts.includedUnits === undefined) return unknown("Missing monthly fee or included usage.");

  const units = Math.max(0, Math.round((requests * unitsPerRequest - facts.includedUnits) * 1_000_000) / 1_000_000);
  let usageCharge = 0;
  if (units > 0) {
    if (facts.overage === "blocked") return { status: "limited", reason: "Included usage is a hard limit" };
    if (!facts.overage || facts.overagePrice === undefined || facts.overageUnits === undefined) return unknown("Missing overage rules or price.");
    const rateUnits = units / facts.overageUnits;
    usageCharge = facts.overagePrice * (facts.overage === "packs" ? Math.ceil(rateUnits) : rateUnits);
  }

  const cost = Math.max(facts.minimumMonthly ?? 0, facts.monthlyFee + Math.max(0, usageCharge - (facts.includedSpend ?? 0)));
  const rounded = Math.round((cost + Number.EPSILON) * 1_000_000) / 1_000_000;
  return { cost: rounded, status: rounded <= budget ? "qualifies" : "over-budget" };
};

const escapeCell = (value) => String(value).replace(/[\\|<>\[\]`*_~]/g, "\\$&").replace(/\s+/g, " ").trim();
const normalizeWhitespace = (text) => text.replace(/\s+/g, " ").trim();
const cite = (id) => `[source](#e-${id})`;

const addFact = (fields, field, value, passageId) => {
  if (!fields.has(field)) fields.set(field, new Map());
  const values = fields.get(field);
  if (!values.has(value)) values.set(value, new Set());
  values.get(value).add(passageId);
};

const billingUnitFromQuote = (field, value, quote) => {
  if (field === "creditsPerRequest" && /credits?\b/i.test(quote)) return "credits";
  if (field !== "includedUnits") return undefined;
  for (const [, amount, unit] of quote.matchAll(/([\d,.]+)\s+(?:(?:basic|web|api|monthly)\s+){0,2}(credits?|search(?:es)?|requests?|quer(?:y|ies))\b/gi)) {
    if (Number(amount.replaceAll(",", "")) === value) return /^credit/i.test(unit) ? "credits" : "requests";
  }
};

const collectPlans = (plans, passages) => {
  const byName = new Map();
  const lookup = new Map(passages.map((passage) => [passage.id, passage]));
  for (const candidate of plans) {
    const name = candidate.name.trim().replace(/\s+/g, " ").slice(0, 120);
    if (!name) continue;
    const key = `${candidate.period}:${name.toLowerCase()}`;
    const plan = byName.get(key) ?? { name, period: candidate.period, fields: new Map() };
    for (const { field, value, quote, passageId } of candidate.facts) {
      const passage = lookup.get(passageId);
      const normalizedQuote = normalizeWhitespace(quote);
      if (!passage || normalizedQuote.length < 3 || !normalizeWhitespace(passage.excerpt).includes(normalizedQuote) || !fieldRules[field]?.safeParse(value).success) continue;
      addFact(plan.fields, field, value, passageId);
      const derivedUnit = billingUnitFromQuote(field, value, normalizedQuote);
      if (derivedUnit) addFact(plan.fields, "billingUnit", derivedUnit, passageId);
    }
    if (plan.fields.size > 0) byName.set(key, plan);
  }
  return [...byName.values()];
};

const describeEstimate = ({ status, reason, cost, lowerBound }) => {
  if (status === "unknown") return `Could not confirm${reason ? `. ${reason}` : ""}`;
  if (status === "limited") return `Does not qualify. ${reason}.`;
  return `${lowerBound ? "At least " : ""}${usd.format(cost)}${status === "over-budget" ? " (over budget)" : " (qualifies)"}`;
};

const comparePlan = (plan, requests, budget) => {
  const fields = Object.fromEntries([...plan.fields].filter(([, values]) => values.size === 1).map(([field, values]) => [field, values.keys().next().value]));
  const conflicts = [...plan.fields].filter(([, values]) => values.size > 1);
  const passages = new Set([...plan.fields.values()].flatMap((values) => [...values.values()].flatMap((ids) => [...ids])));
  const estimate = conflicts.length ? { status: "unknown" } : estimateMonthlyCost(fields, requests, budget);
  const notes = conflicts.map(([field, values]) => {
    const alternatives = [...values].map(([value, ids]) => `${escapeCell(formatValue(field, value))} ${[...ids].map(cite).join(" ")}`);
    const outcomes = [...values.keys()].map((value) => estimateMonthlyCost({ ...fields, [field]: value }, requests, budget));
    const impact = conflicts.length === 1 && outcomes.every(({ status }) => status !== "unknown")
      ? outcomes.map(describeEstimate).join(" / ")
      : "The cost or eligibility at this volume depends on which terms apply.";
    return `${fieldLabels[field]}: ${alternatives.join(" vs. ")}. ${impact}`;
  });
  return { ...plan, fields, notes, estimate, passages };
};

export const renderComparison = ({ monthlyRequests, budget }, providers) => {
  const rows = [];
  const notes = [];
  const pricingInputs = [];
  const qualifying = [];
  let unknown = false;
  for (const { name, plans, passages } of providers) {
    const candidates = collectPlans(plans, passages);
    if (candidates.length === 0) {
      unknown = true;
      const gap = passages.length ? "Could not confirm from retrieved excerpts" : "Official evidence lookup returned no passages";
      rows.push(`| ${name} | — | — | — | Could not confirm | ${gap} |`);
    }
    for (const candidate of candidates) {
      const plan = comparePlan(candidate, monthlyRequests, budget);
      const { fields, estimate } = plan;
      const planName = escapeCell(plan.name);
      if (estimate.status === "qualifies") qualifying.push({ label: `${name} ${planName}`, cost: estimate.cost });
      if (estimate.status === "unknown") unknown = true;
      const units = fields.billingUnit ?? "Could not confirm";
      const included = fields.includedUnits === undefined ? "Could not confirm" : `${quantity.format(fields.includedUnits)} ${fields.billingUnit ?? "units"}`;
      const usage = fields.includedSpend === undefined ? included : [fields.includedUnits ? included : "", `${usd.format(fields.includedSpend)} credit`].filter(Boolean).join(" plus ");
      const title = plan.name.toLowerCase() === plan.period ? planName : `${planName} (${plan.period})`;
      rows.push(`| ${name} | ${title} | ${units} | ${usage} | ${describeEstimate(estimate)} | ${[...plan.passages].map(cite).join(" ")} |`);
      notes.push(...plan.notes.map((note) => `- **${name} ${planName} (${plan.period})** — ${note}`));
      const inputs = Object.entries(fields).filter(([field]) => !["billingUnit", "includedUnits", "includedSpend"].includes(field));
      if (inputs.length) {
        pricingInputs.push(`- **${name} ${planName} (${plan.period})** — ${inputs.map(([field, value]) => `${fieldLabels[field]} ${formatValue(field, value)}`).join(", ")}.`);
      }
    }
  }

  const best = qualifying.sort((a, b) => a.cost - b.cost)[0];
  const decision = best ? `${best.label} has the lowest confirmed estimate at ${usd.format(best.cost)} per month.` : "No plan could be confirmed within budget.";
  return [
    `**${decision}**`,
    `Volume: ${quantity.format(monthlyRequests)} basic web searches per month. Budget: ${usd.format(budget)} USD per month.`,
    "| Provider | Plan | Billing unit | Included usage per month | Estimated monthly cost | Evidence |\n| --- | --- | --- | --- | --- | --- |\n" + rows.join("\n"),
    ...(pricingInputs.length ? [`## Pricing inputs\n${pricingInputs.join("\n")}`] : []),
    ...(notes.length ? [`## Conflicting terms\n${notes.join("\n")}`] : []),
    ...(unknown ? ["Plans marked ‘Could not confirm’ need more evidence before they can be recommended."] : []),
  ].join("\n\n");
};
