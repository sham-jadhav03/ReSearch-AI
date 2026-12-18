import assert from "node:assert/strict";
import test from "node:test";
import { AIMessage, FakeToolCallingModel, HumanMessage, ToolMessage } from "langchain";
import { buildSearchPassages } from "../src/ai/passages.js";
import { finalizeEvidence, readSearchPassages } from "../src/ai/evidence.js";
import messageModel from "../src/models/message.model.js";
import { createMessageSchema } from "../src/validators/message.validator.js";

const retrievedAt = "2026-12-09T09:00:00.000Z";
const raw = [
  { title: "Example plans", url: "https://example.com/plans#a", content: "Includes 1,000 searches." },
  { title: "Example plans", url: "https://example.com/plans#b", content: "Costs $10 monthly.", publishedDate: "2026-12-01" },
  { title: "Uncited", url: "https://example.org/plans", content: "Includes 2,000 searches." },
];
const passages = buildSearchPassages(raw, retrievedAt);
const lookup = new Map(passages.map((passage) => [passage.id, passage]));
const marker = ({ id }) => `[source](#e-${id})`;

for (const name of [
  "PORT", "MONGO_URI", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REFRESH_TOKEN", "JWT_SECRET", "EMAIL_SECRET", "GEMINI_API_KEY",
  "GROQ_API_KEY", "TAVILY_API_KEY",
]) process.env[name] ??= "test";
process.env.NODE_ENV = "test";

test("passage IDs are stable across timestamps and distinguish excerpts on one page", () => {
  const [first, second] = passages;
  const same = buildSearchPassages([{ ...raw[0], url: second.url }], "2026-12-10T09:00:00Z");
  assert.equal(first.id, same[0].id);
  assert.equal(first.url, second.url);
  assert.notEqual(first.id, second.id);
  assert.equal(first.retrievedAt, retrievedAt);
  assert.equal(first.publishedAt, null);
  assert.equal(second.publishedAt, "2026-12-01");
});

test("validates URLs and excerpts, bounds storage, and ignores unusable dates", () => {
  const result = buildSearchPassages([
    { ...raw[0], url: "ftp://example.com/plans" },
    { ...raw[0], url: "https://user:pass@example.com/plans" },
    { ...raw[0], content: "   " },
    { ...raw[0], content: "x".repeat(600), publishedDate: "2026-02-31" },
  ], retrievedAt);
  assert.equal(result.length, 1);
  assert.equal(result[0].excerpt, "x".repeat(500));
  assert.equal(result[0].publishedAt, null);
  assert.deepEqual(readSearchPassages("Invalid JSON"), []);
  assert.deepEqual(readSearchPassages("[]"), []);
  assert.deepEqual(readSearchPassages(JSON.stringify(passages)), passages);
});

test("groups cited passages by URL, removes unknown links, and preserves literal Markdown", () => {
  const [first, second] = passages;
  const literal = "`[source](#e-dead)`\n\n```md\n[source](#e-beef)\n```";
  const text = `Includes 1,000 searches. ${marker(first)} [missing](#e-dead)\n\n| Cost | Source |\n| --- | --- |\n| $10 | ${marker(second)} ${marker(first)} |\n\n${literal}`;
  const result = finalizeEvidence([{ type: "text", text }], lookup);
  assert.equal(result.finalMessage, text.replace("[missing](#e-dead)", "Evidence unavailable"));
  assert.equal(result.parts[0].text, result.finalMessage);
  assert.equal(result.citations.length, 1);
  assert.deepEqual(result.citations[0].passages.map(({ id }) => id), [first.id, second.id]);
  assert.equal(result.citations[0].index, 1);
  assert.deepEqual(finalizeEvidence([{ type: "text", text }], new Map()).citations, []);
});

test("resolves reference-style links using their Markdown definitions", () => {
  const text = `See [pricing][cost] and [usage][missing].\n\n[cost]: #e-${passages[1].id}\n[missing]: #e-dead`;
  const result = finalizeEvidence([{ type: "text", text }], lookup);
  assert.match(result.finalMessage, /^See \[pricing\]\[cost\] and Evidence unavailable\./);
  assert.equal(result.citations[0].passages[0].id, passages[1].id);
});

test("the write path accepts enriched citations and preserves the legacy format", async () => {
  const { finalMessage, parts, citations } = finalizeEvidence([{ type: "text", text: marker(passages[0]) }], lookup);
  const legacy = { index: 2, title: "Legacy", url: "https://example.com/legacy" };
  const input = createMessageSchema.parse({
    chat: "507f191e810c19729de860ea",
    role: "ai",
    content: finalMessage,
    parts,
    citations: [...citations, legacy],
  });
  const saved = new messageModel(input);
  await saved.validate();
  const hydrated = messageModel.hydrate(saved.toObject()).toJSON();
  assert.deepEqual(hydrated.citations, [...citations, legacy]);
  assert.equal(hydrated.hasCitations, true);
});

test("cached agents resolve markers against only the current run's tool results", async (t) => {
  const { FALLBACK_CHAIN } = await import("../src/ai/model.js");
  const { searchAgent } = await import("../src/ai/agent/search.agent.js");
  const { generateResponse } = await import("../src/services/ai.service.js");
  const agent = searchAgent(FALLBACK_CHAIN[0]);
  const cited = marker(passages[0]);

  t.mock.method(agent, "stream", async function* ({ messages }) {
    const hasResults = messages.at(-1).content === "search";
    yield [{ type: "tool", tool_call_id: "search", name: "internetSearch", content: JSON.stringify(hasResults ? passages : []) }];
    yield [{ type: "ai", content: `Includes 1,000 searches. ${cited}` }];
  });

  const events = [];
  const [withResults, withoutResults] = await Promise.all([
    generateResponse([{ role: "user", content: "search" }]),
    generateResponse([{ role: "user", content: "no results" }], (event) => events.push(event)),
  ]);
  assert.equal(withResults.citations.length, 1);
  assert.ok(withResults.finalMessage.includes(cited));
  assert.deepEqual(withoutResults.citations, []);
  assert.equal(withoutResults.finalMessage, "Includes 1,000 searches. Evidence unavailable");
  assert.ok(events.some(({ type, delta }) => type === "text-delta" && delta.includes(cited)));
});

test("chat reads only this turn's search results and cites the extracted fact", async (t) => {
  const { FALLBACK_CHAIN, getModel, tavily } = await import("../src/ai/model.js");
  const { generateResponse } = await import("../src/services/ai.service.js");
  const results = [
    { url: "https://example.com/pricing", title: "Pricing", content: "Starter includes 1,000 searches." },
    { url: "https://example.com/limits", title: "Limits", content: "Read about limits." },
    { url: "https://example.com/faq", title: "FAQ", content: "Frequently asked questions." },
  ];
  const [pricing] = buildSearchPassages(results);
  const excerpt = "Extra searches cost $5 per 1,000 requests.";
  t.mock.method(tavily, "search", async () => ({ results }));
  const extract = t.mock.method(tavily, "extract", async ([url]) => url === pricing.url
    ? { results: [{ url, rawContent: excerpt }], failedResults: [] }
    : { results: [], failedResults: [{ url, error: "Page unavailable" }] });

  const read = (id, passageId) => ({ name: "readSource", id, args: { passageId, query: "price for extra searches" } });
  const useTools = (...toolCalls) => new AIMessage({ content: "", tool_calls: toolCalls });
  const fakeModel = new FakeToolCallingModel();
  const respond = (messages) => {
    const question = messages.findLast(HumanMessage.isInstance).content;
    const tools = messages.filter(ToolMessage.isInstance);
    if (question === "read old result") {
      if (!tools.length) return useTools(read("old", pricing.id));
      const result = JSON.parse(tools.at(-1).content);
      assert.match(result.error, /in this turn/);
      return new AIMessage("Search for the page in this turn.");
    }
    if (!tools.length) {
      return useTools({ name: "internetSearch", id: "search", args: { query: "starter overage" } });
    }
    if (tools.length === 1) {
      const [first, second, third] = readSearchPassages(tools[0].content);
      // These calls arrive as one batch and share the same per-answer budget.
      return useTools(
        read("first", first.id), read("duplicate", first.id),
        read("second", second.id), read("third", third.id),
      );
    }
    const output = (id) => JSON.parse(tools.find(({ tool_call_id }) => tool_call_id === id).content);
    assert.match(output("duplicate").error, /open each source once/);
    assert.match(output("third").error, /at most two sources/);
    assert.match(output("second").error, /Could not read/);
    const [passage] = output("first").passages;
    return new AIMessage(`${excerpt} ${marker(passage)} The limits page was unavailable.`);
  };
  t.mock.method(fakeModel, "_generate", async (messages) => {
    const message = respond(messages);
    return { generations: [{ text: message.content, message }] };
  });
  for (const modelId of FALLBACK_CHAIN) {
    t.mock.method(getModel(modelId), "bindTools", () => fakeModel);
  }

  const events = [];
  const answer = await generateResponse([{ role: "user", content: "Find the overage rate" }], (event) => events.push(event));
  assert.equal(answer.citations[0].url, pricing.url);
  assert.equal(answer.citations[0].passages[0].excerpt, excerpt);
  assert.equal(answer.citations[0].passages.length, 1);
  assert.match(answer.finalMessage, /limits page was unavailable/);
  assert.ok(events.some(({ type, toolName }) => type === "tool-call-result" && toolName === "readSource"));
  assert.deepEqual(extract.mock.calls.map(({ arguments: args }) => args[0]), [[pricing.url], [results[1].url]]);

  const followUp = await generateResponse([
    { role: "user", content: "Find the overage rate" },
    { role: "ai", content: answer.finalMessage },
    { role: "user", content: "read old result" },
  ]);
  assert.deepEqual(followUp.citations, []);
  assert.equal(extract.mock.callCount(), 2);
});

test("web search distinguishes an empty result from provider failures", async (t) => {
  const { tavily } = await import("../src/ai/model.js");
  const { internetSearch } = await import("../src/ai/internet.js");
  t.mock.method(tavily, "search", async (query) => {
    if (query === "timeout") throw new Error("Request timed out after 20 seconds.");
    if (query === "rate limited") throw new Error("429 Error");
    return { results: [] };
  });

  assert.deepEqual(await internetSearch({ query: "empty" }), { passages: [] });
  assert.match((await internetSearch({ query: "timeout" })).error, /timed out/);
  assert.match((await internetSearch({ query: "rate limited" })).error, /rate-limited/);
});
