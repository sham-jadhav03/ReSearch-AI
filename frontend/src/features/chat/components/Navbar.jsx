import { Link } from "react-router";
import { useRef, useState } from "react";
import LogoIcon from "../shared/LogoIcon";
import ThemeToggle from "./ui/ThemeToggle";

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);

  return (
    <header className="landing-header">
      <nav aria-label="Main navigation" className="landing-nav landing-width"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (open && event.key === "Escape") {
            setOpen(false);
            menu.current.focus();
          }
        }}
      >
        <Link to="/" className="brand" aria-label="ResearchAI home">
          <LogoIcon />ResearchAI
        </Link>
        <div className="landing-nav__actions">
          <ThemeToggle />
          <Link to="/login" className="landing-signin">Sign in</Link>
          <Link to="/register" className="landing-join">Get started <i className="ri-arrow-right-up-line" aria-hidden="true" /></Link>
          <button ref={menu} type="button" className="landing-menu" aria-label="Navigation menu"
            aria-expanded={open} aria-controls="landing-links" onClick={() => setOpen(!open)}>
            <i className={open ? "ri-close-line" : "ri-menu-line"} aria-hidden="true" />
          </button>
        </div>
        <div id="landing-links" className="landing-nav__links" data-open={open} onClick={() => setOpen(false)}>
          <a href="#features">Features</a>
          <a href="#example">How it works</a>
          <a href="#faq">FAQ</a>
        </div>
      </nav>
    </header>
  );
};

export default Navbar;
