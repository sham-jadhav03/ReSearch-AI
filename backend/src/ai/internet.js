import { tavily } from "./model.js";
import { buildSearchPassages } from "./passages.js";

export const internetSearch = async ({ query }) => {
  try {
    const results = await tavily.search(query, {
      maxResults: 5,
      searchDepth: "advanced",
    });

    return JSON.stringify(buildSearchPassages(results.results ?? []));
  } catch (err) {
    console.error("internetSearch failed:", err);
    return JSON.stringify([]);
  }
};
