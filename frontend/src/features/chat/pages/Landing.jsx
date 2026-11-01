import { useNavigate } from "react-router";
import Navbar from "../components/Navbar";
import "../styles/landing.css";
import LogoIcon from "../shared/LogoIcon";
import { FEATURES, Pipeline } from "../shared/global";
import { FeatureCard } from "../components/Reuse";

const Landing = () => {
  const navigate = useNavigate();

  return (
    <div className="landing">
      <Navbar />

      {/* Hero */}
      <section className="hero">
        <div className="hero__layout">
          <div className="hero__copy">
            <div className="hero__badge">
              <span className="hero__badge-dot" />
              A research workspace with the live web in reach
            </div>
            <h1 className="hero__headline">
              Go beyond<br />the <em>first answer.</em>
            </h1>
            <p className="hero__subheadline">
              Explore questions with live web research, thoughtful answers, and sources you can follow for yourself.
            </p>
            <div className="hero__ctas">
              <button className="btn-primary" onClick={() => navigate("/login")}>
                Start your research <i className="ri-arrow-right-line" aria-hidden="true" />
              </button>
              <a className="btn-secondary" href="#features">Discover the approach</a>
            </div>
            <div className="hero__note">
              <i className="ri-links-line" aria-hidden="true" />
              Every answer is designed to lead you back to its sources.
            </div>
          </div>
          <div className="hero__preview" aria-label="Illustration of the ResearchAI workspace">
            <div className="preview-window">
              <div className="preview-window__top">
                <div className="preview-window__dots"><i /><i /><i /></div>
                <span>RESEARCH DESK</span>
                <i className="ri-more-2-fill" />
              </div>
              <div className="preview-mode"><span /> LIVE WEB RESEARCH</div>
              <div className="preview-question">
                <span>YOUR QUESTION</span>
                <p>What makes a source useful for understanding a complex topic?</p>
              </div>
              <div className="preview-answer">
                <div className="preview-answer__mark"><LogoIcon size={13} color="var(--color-primary-fg)" /></div>
                <div>
                  <span>RESEARCH NOTE</span>
                  <p>A strong starting point is to compare evidence, context, and the original source—not just the summary.</p>
                  <div className="preview-citations">
                    <span><b>01</b> Source context</span>
                    <span><b>02</b> Supporting evidence</span>
                  </div>
                </div>
              </div>
              <div className="preview-window__composer">
                <span>Continue exploring…</span>
                <i className="ri-arrow-up-line" />
              </div>
              <div className="preview-window__caption">A considered place to follow an idea.</div>
            </div>
            <span className="hero__preview-orbit hero__preview-orbit--one" />
            <span className="hero__preview-orbit hero__preview-orbit--two" />
          </div>
        </div>
      </section>
      <section id="features" className="features">
        <div className="features__header">
          <p className="section-label">WHAT IT DOES</p>
          <h2 className="section-title">
            Built different from regular chatbots
          </h2>
        </div>
        <div className="features__grid">
          {FEATURES.map((f) => (
            <FeatureCard key={f.title} {...f} />
          ))}
        </div>
      </section>

      <section id="pipeline" className="pipeline">
        <p className="section-label">THE PIPELINE</p>
        <h2 className="pipeline__title">How every answer is built</h2>

        <div className="pipeline__steps">
          {Pipeline.map((item, i, arr) => (
            <div key={item.step} className="pipeline__step-wrapper">
              <div className="pipeline__step">
                <div className="pipeline__step-box">{item.step}</div>
                <p className="pipeline__step-label">{item.label}</p>
                <p className="pipeline__step-sub">{item.sub}</p>
              </div>
              {i < arr.length - 1 && <div className="pipeline__connector" />}
            </div>
          ))}
        </div>
      </section>

      <section id="about" className="cta-section">
        <h2 className="cta-section__headline">
          Stop guessing.
          <br />
          Start knowing.
        </h2>
        <p className="cta-section__sub">
          Real answers. Real sources. Right now.
        </p>
        <button className="btn-cta" onClick={() => navigate("/login")}>
          Launch ResearchAI →
        </button>
      </section>

      <footer className="footer">
        <div className="footer__logo">
          <div className="footer__logo-icon">
            <LogoIcon size={12} color="var(--color-primary-fg)" />
          </div>
          <span className="footer__logo-text">ResearchAI</span>
        </div>
        <p className="footer__copy">Built with Gemini · Mistral · LangChain · Tavily</p>
      </footer>
    </div>
  );
};

export default Landing;
