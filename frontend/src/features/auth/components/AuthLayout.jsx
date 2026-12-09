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
        <p className="auth-story__title">Pick up a question.<br /><em>Follow the evidence.</em></p>
        <div className="auth-story__notes">
          <div><i className="ri-links-line" aria-hidden="true" /><span>Open the excerpt behind a claim.</span></div>
          <div><i className="ri-chat-history-line" aria-hidden="true" /><span>Return to your saved research.</span></div>
        </div>
      </aside>

      <section className="auth-card">
        <div className="auth-card__heading">
          <p>{eyebrow}</p>
          <h1>{title}</h1>
          <span>{description}</span>
        </div>
        {children}
      </section>
    </div>
  </main>
);

export default AuthLayout;
