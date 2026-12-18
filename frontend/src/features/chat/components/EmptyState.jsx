import { useRef } from "react";
import { RESEARCH_PROMPTS } from "../shared/global";
import CompareSearchForm from "./CompareSearchForm";

export default function EmptyState({ handleSuggestion, handleComparison, disabled }) {
  const comparison = useRef(null);

  return (
    <div className="research-starters" role="group" aria-label="Suggested research prompts">
      {RESEARCH_PROMPTS.map(({ label, icon, text }) => (
        <button key={text} type="button" className="research-starter" onClick={() => handleSuggestion(text)}
          aria-label={label + " — " + text} title={text}>
          <i className={icon} aria-hidden="true" />{label}
        </button>
      ))}
      <button type="button" className="research-starter" aria-haspopup="dialog" disabled={disabled}
        onClick={() => comparison.current.showModal()}>
        <i className="ri-bar-chart-grouped-line" aria-hidden="true" />Compare search APIs
      </button>
      <dialog ref={comparison} className="comparison-dialog" aria-labelledby="compare-heading">
        <CompareSearchForm disabled={disabled} onCancel={() => comparison.current.close()} onSubmit={(settings) => {
          comparison.current.close();
          handleComparison(settings);
        }} />
      </dialog>
    </div>
  );
}
