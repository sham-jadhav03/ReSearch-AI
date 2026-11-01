import { useNavigate } from "react-router";
import "../styles/navbar.css";
import LogoIcon from "../shared/LogoIcon";
import ThemeToggle from "./ui/ThemeToggle";

const links = [
  { label: "Approach", href: "#features" },
  { label: "How it works", href: "#pipeline" },
  { label: "About", href: "#about" },
];

const Navbar = () => {
  const navigate = useNavigate();

  return (
    <nav className="navbar">
      {/* Logo */}
      <div className="navbar__logo">
        <div className="navbar__logo-icon">
          <LogoIcon size={16} color="var(--color-primary-fg)" />
        </div>
        <span className="navbar__logo-text">ResearchAI</span>
      </div>

      {/* Nav links */}
      <div className="navbar__links">
        {links.map(({ label, href }) => (
          <a key={href} href={href} className="navbar__link">
            {label}
          </a>
        ))}
      </div>

      {/* CTA */}
      <div className="navbar__actions">
        <ThemeToggle />
        <button className="navbar__cta" onClick={() => navigate("/login")}>
          Open the research desk <i className="ri-arrow-up-right-line" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};

export default Navbar;
