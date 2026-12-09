export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "")
  || (import.meta.env.DEV ? "http://localhost:4000" : "");
