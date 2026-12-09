import { Link } from "react-router";
import Navbar from "../components/Navbar";
import CitationChip from "../components/ui/CitationChip";
import { FeatureCard } from "../components/Reuse";
import LogoIcon from "../shared/LogoIcon";
import "../styles/landing.css";

const exampleSource = { title: "NASA Earth facts", url: "https://science.nasa.gov/earth/facts/" };
const examplePassage = {
  id: "earth-orbit",
  excerpt: "It takes 365.25 days to complete one trip around the Sun.",
  retrievedAt: "2026-12-10",
};

const features = [
  { icon: "ri-link-m", title: "Evidence beside the claim", desc: "Open the cited passage and follow the link back to the original source." },
  { icon: "ri-bar-chart-grouped-line", title: "Compare search APIs", desc: "Enter your monthly volume and budget to see which plans fit and what still needs checking." },
  { icon: "ri-chat-history-line", title: "Pick up where you left off", desc: "Reopen a saved conversation with its answers, citations, and original assumptions together." },
];

export default function Landing() {
  return (
    <div className="landing">
      <Navbar />
      <main>
        <section className="landing-hero">
          <div className="landing-width landing-hero__layout">
            <div className="landing-hero__copy">
              <h1>Ask a question.<br /><em>Check the evidence.</em></h1>
              <p>ResearchAI brings web research, readable answers, and source passages into one conversation.</p>
              <div className="landing-hero__actions">
                <Link to="/register" className="btn-primary">Start researching <i className="ri-arrow-right-line" aria-hidden="true" /></Link>
                <a href="#example" className="landing-text-link">See an example <i className="ri-arrow-down-line" aria-hidden="true" /></a>
              </div>
            </div>

            <div className="landing-preview" id="example">
              <section className="landing-preview__shell" aria-labelledby="example-title">
                <div className="landing-preview__header">
                  <span className="landing-preview__icon" aria-hidden="true"><i className="ri-chat-3-line" /></span>
                  <h2 id="example-title">Example conversation</h2>
                </div>
                <div className="landing-preview__body">
                  <div className="landing-preview__question">How long does Earth take to orbit the Sun?</div>
                  <div className="landing-preview__answer">
                    <span className="brand-mark" aria-hidden="true"><LogoIcon size={15} color="currentColor" /></span>
                    <div>
                      <p>Earth takes about <strong>365.25 days</strong> to orbit the Sun.</p>
                      <CitationChip citation={exampleSource} index={1} passage={examplePassage} label="Inspect an example" />
                    </div>
                  </div>
                  <div className="landing-preview__source">
                    <i className="ri-links-line" aria-hidden="true" />
                    <span>NASA Earth facts</span>
                    <span className="landing-preview__domain">science.nasa.gov</span>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </section>

        <section className="landing-features landing-width" id="features">
          <h2>Research you can return to</h2>
          <div className="landing-features__grid">
            {features.map((feature) => <FeatureCard key={feature.title} {...feature} />)}
          </div>
        </section>

        <section className="landing-cta landing-width">
          <div>
            <h2>Start a research session</h2>
            <p>Save your conversations so you can revisit the evidence later.</p>
          </div>
          <Link to="/register" className="btn-primary">Create an account <i className="ri-arrow-right-line" aria-hidden="true" /></Link>
        </section>
      </main>

      <footer className="landing-footer landing-width">
        <Link to="/" className="landing-brand" aria-label="ResearchAI home">
          <span className="brand-mark" aria-hidden="true"><LogoIcon size={16} color="currentColor" /></span>
          <span>ResearchAI</span>
        </Link>
        <Link to="/login" className="landing-text-link">Sign in</Link>
      </footer>
    </div>
  );
}
