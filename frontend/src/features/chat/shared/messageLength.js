export const MESSAGE_LIMIT = 4000;

export function countMessageCharacters(message) {
  const text = message.trim();
  // Count UTF-16 pairs and emoji presentation selectors as the API validator does.
  const pairs = text.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g)?.length ?? 0;
  const selectors = text.match(/[^\uFE0F\uFE0E][\uFE0F\uFE0E]/g)?.length ?? 0;
  return text.length - pairs - selectors;
}
