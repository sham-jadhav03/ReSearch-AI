import { useLayoutEffect, useMemo, useState } from "react";
import { ThemeContext } from "./ThemeContext";

const getInitialTheme = () => {
  try {
    const savedTheme = localStorage.getItem("research-ai-theme");
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
  } catch {
    // Theme persistence is optional in restricted browser contexts.
  }
  return "light";
};

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(getInitialTheme);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#111425" : "#fbfaf7");
    try {
      localStorage.setItem("research-ai-theme", theme);
    } catch {
      // Keep the current theme for this session when storage is unavailable.
    }
  }, [theme]);

  const value = useMemo(
    () => ({
      theme,
      toggleTheme: () => setTheme((current) => current === "dark" ? "light" : "dark"),
    }),
    [theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
