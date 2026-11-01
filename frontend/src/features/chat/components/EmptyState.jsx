import React from "react";
import LogoIcon from "../shared/LogoIcon";
import { SUGGESTIONS } from "../shared/global";

const EmptyState = ({ handleSuggestion }) => (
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
  </div>
);

export default React.memo(EmptyState);
