import { tavily } from "./model.js";
import { buildSearchPassages, MAX_EXCERPT_LENGTH } from "./passages.js";

const expandSnippets = (results) => results.flatMap((result) => {
  const content = typeof result?.content === "string" ? result.content.trim() : "";
  const excerpts = [];
  for (let offset = 0; offset < content.length && excerpts.length < 4; offset += MAX_EXCERPT_LENGTH - 100) {
    excerpts.push({ ...result, content: content.slice(offset, offset + MAX_EXCERPT_LENGTH) });
    if (offset + MAX_EXCERPT_LENGTH >= content.length) break;
  }
  return excerpts;
});

export const internetSearch = async ({ query, includeDomains }) => {
  try {
    const results = await tavily.search(query, {
      maxResults: includeDomains ? 3 : 5,
      searchDepth: "advanced",
      ...(includeDomains && { includeDomains, chunksPerSource: 3, timeout: 20 }),
    });

    const sources = results.results ?? [];
    return JSON.stringify(buildSearchPassages(includeDomains ? expandSnippets(sources) : sources));
  } catch (err) {
    console.error("internetSearch failed:", err);
    return JSON.stringify([]);
  }
};
