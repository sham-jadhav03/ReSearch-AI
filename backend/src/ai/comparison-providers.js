export const comparisonProviders = {
  brave: {
    name: "Brave Search",
    domains: ["api-dashboard.search.brave.com"],
    documentationPath: /^\/(?:app\/(?:plans|documentation)|documentation|api-reference)(?:\/|$)/,
    billingQuery: "Search API help pricing prepaid free monthly dollar credits $0 prepay Search requests per 1000",
  },
  tavily: {
    name: "Tavily",
    domains: ["tavily.com", "docs.tavily.com", "app.tavily.com"],
    documentationPath: /^\/(?:pricing|documentation|docs|guides|faq|api-reference|billing)(?:\/|$)/,
    billingQuery: "Tavily API Credits & Pricing Basic Search one credit per request monthly pricing pay as you go credit limit",
  },
  exa: {
    name: "Exa",
    domains: ["exa.ai", "docs.exa.ai", "dashboard.exa.ai"],
    documentationPath: /^\/(?:pricing|docs|billing|reference|search|admin)(?:\/|$)/,
    billingQuery: "Exa pricing Lite search per 1000 requests Starter free credit per month Developer plan no subscription minimum spend",
  },
};
