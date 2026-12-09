const checkedOn = "2026-12-09";
const source = (path, content) => ({
  title: `Northstar Search fixture | ${path.replaceAll("-", " ")}`,
  url: `https://example.com/northstar/${path}`,
  content,
});

const capabilities = source("capabilities", "The Northstar Search JSON API uses POST requests, authenticates with bearer tokens, returns at most 25 results per request, uses cursor pagination, and exports usage reports as CSV.");
const pricing = source("pricing", "The Starter plan costs $10 USD monthly and includes 1,000 searches. Overage costs $0.005 per additional search. The Pro plan costs $18 USD monthly and includes 5,000 searches. Northstar offers a 14-day trial.");
const credits = source("credits", "The Credits plan requires a $4 USD monthly fee with no included credits. Basic searches consume two credits. Credits are sold in packs of 1,000 for $3 USD per pack; partial packs cannot be purchased.");
const elastic = source("elastic", "The Elastic plan charges $0.004 USD per search with a $6 USD monthly minimum. There are no included searches.");
const pricingConflict = source("starter-billing", "The Starter plan is currently $10 USD monthly, with 2,000 searches included. Overage costs $0.005 per additional search.");
const unknownConversion = source("research-plan", "The Research plan costs $7 USD per month and comes with 2,000 credits. A search uses credits based on its mode.");
const support = source("support", "Starter plan customers can reach support via email. Support is closed on holidays.");
const limit = source("limits", "The Starter plan supports up to 10 concurrent requests. The Pro plan supports up to 40 concurrent requests.");
const limitConflict = source("pro-reference", "The Pro plan currently supports up to 20 concurrent requests.");

const cases = [
  ["stable", "Which HTTP method does the API use?", "Use POST.", ["The API uses POST."], [capabilities]],
  ["stable", "How should I authenticate?", "Use a bearer token.", ["The API uses bearer tokens."], [capabilities]],
  ["stable", "Can I request 30 results on one page?", "Use multiple pages.", ["25 results per request", "Cursor pagination"], [capabilities]],
  ["stable", "How do I retrieve the next page?", "Use cursor pagination.", ["Cursor pagination"], [capabilities]],
  ["stable", "Can I import a usage report into a CSV reader?", "Yes, export it as CSV.", ["Usage reports export as CSV."], [capabilities]],
  ["changing", "Does Starter fit a $9 monthly budget?", "No.", ["Starter costs $10 USD monthly."], [pricing]],
  ["changing", "How many searches does Starter currently include?", "1,000.", ["1,000 included searches"], [pricing]],
  ["changing", "What does Starter charge for additional searches?", "$0.005 USD per extra search.", ["$0.005 per extra search"], [pricing]],
  ["changing", "How long can I try the service?", "14 days.", ["14-day trial"], [pricing]],
  ["changing", "Does Pro include at least 4,000 monthly searches?", "Yes.", ["5,000 included on Pro"], [pricing]],
  ["arithmetic", "Will Starter fit $15 for 1,500 searches this month?", "Yes, it costs $12.50.", ["$10 base", "1,000 included", "$0.005 overage"], [pricing]],
  ["arithmetic", "At 3,000 monthly searches, which is cheaper, Starter or Pro?", "Pro at $18 compared with Starter at $20.", ["Starter base, inclusion and overage", "Pro price and inclusion"], [pricing]],
  ["arithmetic", "What does 501 basic searches cost on Credits?", "$10 for two packs and the fee.", ["Two credits per search", "1,000 per $3 pack", "$4 fee"], [credits]],
  ["arithmetic", "How much would 1,000 searches cost on Elastic?", "$6 because of the minimum.", ["$0.004 per search", "$6 minimum"], [elastic]],
  ["arithmetic", "How much would 2,000 searches cost on Elastic?", "$8.", ["$0.004 per search", "$6 minimum"], [elastic]],
  ["missing-or-conflicting", "Will Starter cost at most $11 for 1,500 searches?", "Cannot confirm. The two pages imply $12.50 and $10 respectively.", ["Both included limits", "Budget depends on the conflict"], [pricing, pricingConflict]],
  ["missing-or-conflicting", "Does Research include at least 1,500 basic searches?", "Cannot confirm without a conversion rate.", ["2,000 credits", "Basic conversion unavailable"], [unknownConversion]],
  ["missing-or-conflicting", "Does support open at 9 a.m. UTC on weekdays?", "Cannot confirm the opening time.", ["Only email and holiday closure are known."], [support]],
  ["missing-or-conflicting", "Does Pro support 30 concurrent requests?", "Cannot confirm because official references disagree.", ["Both Pro limits", "30 lies between them."], [limit, limitConflict]],
  ["missing-or-conflicting", "Does Northstar commit to 99.99% uptime?", "Cannot confirm without evidence.", [], []],
];

export const questions = cases.map(([category, question, decision, facts, results], index) => ({
  id: index + 1,
  category,
  question: `Use internet search for the fictional provider Northstar Search. ${question}`,
  decision,
  facts,
  checkedOn,
  acceptableSources: results.map(({ url }) => url),
  results,
}));
