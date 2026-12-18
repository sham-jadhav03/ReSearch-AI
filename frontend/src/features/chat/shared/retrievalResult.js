export const isRetrievalTool = (name) => name === "internetSearch" || name === "readSource";

export const retrievalProgress = (name) => name === "readSource" ? "Reading source…" : "Searching the web…";

export function readRetrievalResult(result) {
  try {
    const value = typeof result === "string" ? JSON.parse(result) : result;
    const passages = Array.isArray(value) ? value : value?.passages;
    return {
      passages: Array.isArray(passages) ? passages.filter((source) => source && typeof source === "object") : [],
      error: typeof value?.error === "string" ? value.error : "",
    };
  } catch {
    return { passages: [], error: "Could not display the retrieval result." };
  }
}
