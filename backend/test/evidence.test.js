import assert from "node:assert/strict";
import test from "node:test";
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
  for (const name of [
    "PORT", "MONGO_URI", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN", "JWT_SECRET", "EMAIL_SECRET", "GEMINI_API_KEY",
    "GROQ_API_KEY", "TAVILY_API_KEY",
  ]) process.env[name] ??= "test";
  process.env.NODE_ENV = "test";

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
