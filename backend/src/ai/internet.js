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
      timeout: 20,
      ...(includeDomains && { includeDomains, chunksPerSource: 3 }),
    });

    const sources = results.results ?? [];
    return { passages: buildSearchPassages(includeDomains ? expandSnippets(sources) : sources) };
  } catch (err) {
    return retrievalFailure("Web search", err);
  }
};

export const extractSource = async (source, query) => {
  try {
    const { results, failedResults } = await tavily.extract([source.url], {
      query,
      chunksPerSource: 3,
      extractDepth: "basic",
      format: "text",
      timeout: 15,
    });
    const excerpts = expandSnippets((results ?? []).slice(0, 1).map((result) => ({
      url: result.url,
      title: result.title || source.title,
      content: result.rawContent,
      publishedDate: source.publishedAt,
    })));
    const passages = buildSearchPassages(excerpts).filter(({ url }) => url === source.url);
    if (!passages.length && (failedResults?.length || results?.length)) {
      return { passages, error: "Could not read the selected source." };
    }
    return { passages };
  } catch (err) {
    return retrievalFailure("Source reading", err);
  }
};

function retrievalFailure(operation, err) {
  const message = err?.message ?? "";
  // The Tavily SDK can wrap an HTTP error in a plain Error.
  let reason = "is temporarily unavailable";
  if (err?.status === 429 || /\b429\b|rate limit/i.test(message)) {
    reason = "is rate-limited";
  } else if (err?.name === "TimeoutError" || /timed?\s*out|timeout/i.test(message)) {
    reason = "timed out";
  }
  console.warn(`${operation} ${reason}.`);
  return { passages: [], error: `${operation} ${reason}.` };
}
