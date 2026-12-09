import { Link } from "react-router";
import LogoIcon from "../shared/LogoIcon";
import ThemeToggle from "./ui/ThemeToggle";

const Navbar = () => {
  return (
    <header className="landing-header">
      <nav aria-label="Main navigation" className="landing-nav landing-width">
        <Link to="/" className="landing-brand" aria-label="ResearchAI home">
          <span className="brand-mark" aria-hidden="true"><LogoIcon size={17} color="currentColor" /></span>
          <span>ResearchAI</span>
        </Link>
        <div className="landing-nav__links">
          <a href="#features">Features</a>
          <a href="#example">Evidence demo</a>
        </div>
        <div className="landing-nav__actions">
          <ThemeToggle />
          <Link to="/login" className="btn-secondary">Sign in</Link>
        </div>
      </nav>
    </header>
  );
};

export default Navbar;
