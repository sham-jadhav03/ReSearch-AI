import React, { useState } from "react";
import LogoIcon from "../shared/LogoIcon";
import { SUGGESTIONS } from "../shared/global";
import CompareSearchForm from "./CompareSearchForm";

const EmptyState = ({ handleSuggestion, handleComparison, disabled }) => {
  const [showComparison, setShowComparison] = useState(false);

  return (
  <div className="research-welcome">
    <div className="research-welcome__meta">
      <span className="research-welcome__ornament"><LogoIcon size={20} color="var(--color-primary-fg)" /></span>
      <span>YOUR RESEARCH DESK</span>
    </div>
    <h1>Good questions<br /><em>open new worlds.</em></h1>
    <p className="research-welcome__description">
      Start with a question. We’ll explore the live web, gather reliable sources, and bring the useful details together.
    </p>
    <div className="research-welcome__suggestions" aria-label="Suggested research prompts">
      <button type="button" onClick={() => setShowComparison(true)} aria-expanded={showComparison} className="research-prompt-card">
        <i className="ri-bar-chart-grouped-line" aria-hidden="true" />
        <span>Compare search APIs</span>
        <i className="ri-arrow-up-right-line" aria-hidden="true" />
      </button>
      {SUGGESTIONS.map((suggestion, index) => (
        <button
          key={suggestion}
          type="button"
          onClick={() => handleSuggestion(suggestion)}
          className="research-prompt-card"
        >
          <span className="research-prompt-card__number">0{index + 1}</span>
          <span>{suggestion}</span>
          <i className="ri-arrow-up-right-line" aria-hidden="true" />
        </button>
      ))}
    </div>
    {showComparison && <CompareSearchForm onSubmit={handleComparison} onCancel={() => setShowComparison(false)} disabled={disabled} />}
  </div>
  );
};

export default React.memo(EmptyState);
