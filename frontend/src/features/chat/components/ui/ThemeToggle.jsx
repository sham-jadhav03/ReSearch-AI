import { useTheme } from "../../../../APP/useTheme";

const ThemeToggle = ({ className = "" }) => {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${nextTheme} theme`}
      title={`Switch to ${nextTheme} theme`}
      className={`theme-toggle ${className}`}
    >
      <i
        className={theme === "dark" ? "ri-sun-line" : "ri-moon-line"}
        aria-hidden="true"
      />
      <span className="sr-only">Switch to {nextTheme} theme</span>
    </button>
  );
};

export default ThemeToggle;
