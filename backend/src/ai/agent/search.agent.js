import { createAgent, tool, ToolMessage } from "langchain";
import { z } from "zod";
import { getModel } from "../model.js";
import { extractSource, internetSearch } from "../internet.js";
import { readSearchPassages } from "../evidence.js";

const searchInternetTool = tool(async (args, runtime) => {
  runtime.signal?.throwIfAborted();
  const result = await internetSearch(args);
  runtime.signal?.throwIfAborted();
  return JSON.stringify(result);
}, {
  name: "internetSearch",
  description: "Use this to get the latest information from the internet.",
  schema: z.object({
    query: z.string().describe("The search query to look up on the internet."),
  }),
});

const MAX_SOURCE_READS = 2;
const readSourceTool = tool(async ({ passageId, query }, runtime) => {
  const source = (runtime.state?.messages ?? [])
    .filter((message) => ToolMessage.isInstance(message) && message.name === "internetSearch")
    .flatMap((message) => readSearchPassages(message.content))
    .find(({ id }) => id === passageId);

  if (!source) {
    return JSON.stringify({ passages: [], error: "Choose a passage ID returned by web search in this turn." });
  }

  const readUrls = runtime.context?.readSourceUrls;
  if (!readUrls || readUrls.size >= MAX_SOURCE_READS || readUrls.has(source.url)) {
    return JSON.stringify({ passages: [], error: "Read at most two sources per answer and open each source once." });
  }

  runtime.signal?.throwIfAborted();
  readUrls.add(source.url);
  const result = await extractSource(source, query);
  runtime.signal?.throwIfAborted();
  return JSON.stringify(result);
}, {
  name: "readSource",
  description: "Read a page found by internetSearch in this turn when its excerpt lacks a key fact. Returns citation-ready passages from the page.",
  schema: z.object({
    passageId: z.string().trim().min(1).max(64).describe("The complete ID of a passage returned by internetSearch in this turn."),
    query: z.string().trim().min(1).max(500).describe("The specific fact to look for on the page."),
  }),
});

const agentCache = new Map();

export const searchAgent = (modelId) => {
  if (!agentCache.has(modelId)) {
    agentCache.set(
      modelId,
      createAgent({
        model: getModel(modelId),
        tools: [searchInternetTool, readSourceTool],
      }),
    );
  }

  return agentCache.get(modelId);
};
