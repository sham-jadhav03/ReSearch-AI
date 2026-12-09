import { useRef, useState } from "react";
import { RESEARCH_PROMPTS } from "../shared/global";
import CompareSearchForm from "./CompareSearchForm";
import LogoIcon from "../shared/LogoIcon";

export default function EmptyState({ handleSuggestion, handleComparison, disabled }) {
  const [showComparison, setShowComparison] = useState(false);
  const comparisonButton = useRef(null);
  const closeComparison = () => {
    setShowComparison(false);
    comparisonButton.current?.focus();
  };

  return (
    <div className="research-welcome" onKeyDown={(event) => {
      if (showComparison && event.key === "Escape" && !event.nativeEvent.isComposing) {
        event.stopPropagation();
        closeComparison();
      }
    }}>
      <div className="research-welcome__intro">
        <span className="brand-mark" aria-hidden="true"><LogoIcon size={19} color="currentColor" /></span>
        <h1>What would you like to research?</h1>
        <p>Write your own question below, or start with an example.</p>
      </div>
      <div className="research-welcome__suggestions" aria-label="Suggested research prompts">
        {RESEARCH_PROMPTS.map(({ label, icon, text }) => (
          <button key={text} type="button" onClick={() => handleSuggestion(text)} className="research-prompt-card">
            <i className={icon} aria-hidden="true" />
            <span><strong>{label}</strong><small>{text}</small></span>
            <i className="ri-arrow-up-right-line" aria-hidden="true" />
          </button>
        ))}
        <button ref={comparisonButton} type="button" onClick={() => setShowComparison(!showComparison)} aria-expanded={showComparison} className="research-prompt-card research-prompt-card--comparison">
          <i className="ri-bar-chart-grouped-line" aria-hidden="true" />
          <span><strong>Compare search APIs</strong><small>Check providers against your budget and monthly volume.</small></span>
          <i className="ri-arrow-up-right-line" aria-hidden="true" />
        </button>
      </div>
      {showComparison && <CompareSearchForm onSubmit={handleComparison} onCancel={closeComparison} disabled={disabled} />}
    </div>
  );
}
