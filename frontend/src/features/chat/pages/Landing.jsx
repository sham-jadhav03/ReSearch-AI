import { Link } from "react-router";
import Navbar from "../components/Navbar";
import CitationChip from "../components/ui/CitationChip";
import { FeatureCard } from "../components/Reuse";
import LogoIcon from "../shared/LogoIcon";
import "../styles/landing.css";

const exampleQuestion = "How long does Earth take to orbit the Sun?";
const exampleSource = { title: "NASA Earth facts", url: "https://science.nasa.gov/earth/facts/" };
const examplePassage = {
  id: "earth-orbit",
  excerpt: "It takes 365.25 days to complete one trip around the Sun.",
  retrievedAt: "2026-12-10",
};

const features = [
  { icon: "ri-global-line", title: "Web research", desc: "Explore current information across the web in a single conversation." },
  { icon: "ri-double-quotes-l", title: "Traceable answers", desc: "Open a citation to read the exact passage behind a claim." },
  { icon: "ri-bookmark-3-line", title: "Saved conversations", desc: "Pick up where you left off, with your questions and sources together." },
];

const questions = [
  ["Does every answer include citations?", "Citations appear when an answer uses passages from a web search. A general explanation may have no citations."],
  ["Can I compare search API costs?", "Yes. Choose Compare search APIs in a new conversation. Select providers, enter your monthly search volume and budget in USD, then review the estimates and their sources."],
  ["How do I find a past conversation?", "Sign in and search your history by title. On a phone, open the menu in the upper left of your workspace to see your conversations."],
];

export default function Landing() {
  return (
    <div className="landing">
      <Navbar />
      <main>
        <section className="landing-hero">
          <div className="landing-width landing-hero__copy">
            <h1>Ask a question.<br /><em>Check the evidence.</em></h1>
            <p>ResearchAI searches the web, explains what it finds, and shows you the sources behind the answer.</p>
            <div className="landing-hero__actions">
              <Link to="/register" className="btn-primary">Start researching <i className="ri-arrow-right-line" aria-hidden="true" /></Link>
              <CitationChip citation={exampleSource} index={1} passage={examplePassage} label="Inspect an example" question={exampleQuestion} />
            </div>
          </div>
        </section>

        <section className="landing-features landing-width" id="features" aria-label="Features">
          {features.map((feature) => <FeatureCard key={feature.title} {...feature} />)}
        </section>

        <section className="landing-example landing-width" id="example">
          <div>
            <h2>How it works</h2>
            <p>Ask a question in your own words. When ResearchAI cites a source, select the number beside the answer to see the passage in context.</p>
            <p>Try the citation in this example, then open NASA’s page to read the original.</p>
          </div>
          <div className="landing-conversation">
            <p>{exampleQuestion}</p>
            <div>
              <LogoIcon size={26} />
              <p>Earth takes about <strong>365.25 days</strong> to orbit the Sun. <CitationChip citation={exampleSource} index={1} passage={examplePassage} /></p>
            </div>
            <a href={exampleSource.url} target="_blank" rel="noopener noreferrer">
              <i className="ri-earth-line" aria-hidden="true" /> NASA Earth facts
              <i className="ri-arrow-right-up-line" aria-hidden="true" />
            </a>
          </div>
        </section>

        <section className="landing-faq landing-width" id="faq">
          <h2>Common questions</h2>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>{question} <i className="ri-add-line" aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="landing-footer landing-width">
        <Link to="/" className="brand" aria-label="ResearchAI home"><LogoIcon size={28} />ResearchAI</Link>
        <Link to="/login" className="landing-signin">Sign in</Link>
        <Link to="/register" className="btn-primary">Create an account <i className="ri-arrow-right-line" aria-hidden="true" /></Link>
      </footer>
    </div>
  );
}
