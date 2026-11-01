import { Link } from "react-router";
import LogoIcon from "../../chat/shared/LogoIcon";
import ThemeToggle from "../../chat/components/ui/ThemeToggle";
import "./auth-layout.css";

const AuthLayout = ({ children, eyebrow, title, description }) => (
  <main className="auth-page">
    <header className="auth-topbar">
      <Link to="/" className="auth-brand" aria-label="ResearchAI home">
        <span className="auth-brand__mark"><LogoIcon size={16} color="var(--color-primary-fg)" /></span>
        <span>ResearchAI</span>
      </Link>
      <ThemeToggle />
    </header>

    <div className="auth-layout">
      <aside className="auth-story">
        <span className="auth-story__eyebrow"><i className="ri-global-line" /> A quieter way to explore</span>
        <h1>Research that<br /><em>goes somewhere.</em></h1>
        <p>Follow a question beyond the first answer. Explore live web sources and keep the useful context close.</p>
        <div className="auth-story__notes">
          <div><i className="ri-links-line" /><span>Evidence you can follow</span></div>
          <div><i className="ri-chat-history-line" /><span>Sessions you can return to</span></div>
          <div><i className="ri-book-open-line" /><span>Answers made for reading</span></div>
        </div>
        <span className="auth-story__seal"><LogoIcon size={19} color="var(--color-primary-fg)" /></span>
      </aside>

      <section className="auth-card">
        <div className="auth-card__heading">
          <p>{eyebrow}</p>
          <h2>{title}</h2>
          <span>{description}</span>
        </div>
        {children}
      </section>
    </div>
    <footer className="auth-footer">A considered space for curious minds.</footer>
  </main>
);

export default AuthLayout;
