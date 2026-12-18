import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { searchSourceSchema } from "./passages.js";

const markdown = unified().use(remarkParse).use(remarkGfm).freeze();

export const readSearchPassages = (output) => {
  let results;
  try {
    results = typeof output === "string" ? JSON.parse(output) : output;
  } catch {
    return [];
  }
  const passages = Array.isArray(results) ? results : results?.passages;
  if (!Array.isArray(passages)) return [];

  return passages.flatMap((result) => {
    const parsed = searchSourceSchema.safeParse(result);
    return parsed.success ? [parsed.data] : [];
  });
};

function* markdownNodes(node) {
  yield node;
  for (const child of node.children ?? []) yield* markdownNodes(child);
}

function* evidenceLinks(text) {
  const links = [];
  const definitions = new Map();
  for (const node of markdownNodes(markdown.parse(text))) {
    if (node.type === "link" || node.type === "linkReference") links.push(node);
    if (node.type === "definition" && !definitions.has(node.identifier)) {
      definitions.set(node.identifier, node.url);
    }
  }

  for (const link of links) {
    const url = link.type === "link" ? link.url : definitions.get(link.identifier);
    if (url?.startsWith("#e-")) yield { id: url.slice(3), position: link.position };
  }
}

export const finalizeEvidence = (parts, passages) => {
  const sources = new Map();
  const citedPassages = new Set();

  const finalParts = parts.map((part) => {
    if (part.type !== "text") return part;

    let text = "";
    let offset = 0;
    for (const { id, position } of evidenceLinks(part.text)) {
      const evidence = passages.get(id);
      if (!evidence) {
        text += part.text.slice(offset, position.start.offset) + "Evidence unavailable";
        offset = position.end.offset;
        continue;
      }
      if (citedPassages.has(id)) continue;

      const { title, url, ...passage } = evidence;
      if (!sources.has(url)) {
        sources.set(url, { index: sources.size + 1, title, url, passages: [] });
      }
      sources.get(url).passages.push(passage);
      citedPassages.add(id);
    }
    return { ...part, text: text + part.text.slice(offset) };
  });

  return {
    finalMessage: finalParts.filter((part) => part.type === "text").map((part) => part.text).join(""),
    parts: finalParts,
    citations: [...sources.values()],
  };
};
