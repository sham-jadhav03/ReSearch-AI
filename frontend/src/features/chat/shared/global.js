export const RESEARCH_PROMPTS = [
  { label: "Check a fact", icon: "ri-search-eye-line", text: "How do I verify a claim about a recent climate record?" },
  { label: "Compare limits", icon: "ri-scales-3-line", text: "Compare the published rate limits for two search APIs." },
];

export const SUGGESTIONS = RESEARCH_PROMPTS.map(({ text }) => text);
