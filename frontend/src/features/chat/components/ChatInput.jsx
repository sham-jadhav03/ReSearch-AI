import { useId, useLayoutEffect, useRef, useState } from "react";
import { countMessageCharacters, MESSAGE_LIMIT } from "../shared/messageLength";

export default function ChatInput({ chatInput, setChatInput, handleSubmit, isLoading, textAreaRef, suggestions = [] }) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestionsRef = useRef(null);
  const suggestionsButton = useRef(null);
  const suggestionsId = useId();
  const countId = useId();
  const remaining = MESSAGE_LIMIT - countMessageCharacters(chatInput);
  const canSend = Boolean(chatInput.trim()) && !isLoading && remaining >= 0;

  useLayoutEffect(() => {
    const textarea = textAreaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
    // Re-measure when the draft changes.
  }, [chatInput, textAreaRef]);

  const submit = (event) => {
    event.preventDefault();
    if (!canSend) return;
    setShowSuggestions(false);
    handleSubmit();
  };

  return (
    <form className="research-composer-inner relative" aria-label="Ask a question" onSubmit={submit}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setShowSuggestions(false);
      }}
      onKeyDown={(event) => {
        if (!showSuggestions || event.nativeEvent.isComposing) return;
        if (event.target === suggestionsButton.current && ["ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          suggestionsRef.current?.querySelector("button")?.focus();
          return;
        }
        if (event.key !== "Escape") return;
        event.stopPropagation();
        event.preventDefault();
        setShowSuggestions(false);
        if (suggestionsRef.current?.contains(event.target)) suggestionsButton.current?.focus();
      }}>
      <div className="research-input-shell">
        <textarea ref={textAreaRef} aria-label="Write your research prompt" aria-describedby={countId}
          aria-invalid={remaining < 0 || undefined} value={chatInput} rows={1}
          onChange={(event) => setChatInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) submit(event);
          }}
          placeholder="Ask a question or compare sources…"
          className="research-textarea" />
        <div className="research-input-actions">
          {suggestions.length > 0 && (
            <button ref={suggestionsButton} type="button" className="research-suggest-button"
              aria-label="Prompt suggestions" aria-expanded={showSuggestions}
              aria-controls={showSuggestions ? suggestionsId : undefined} onClick={() => setShowSuggestions((open) => !open)}>
              <i className="ri-lightbulb-line" aria-hidden="true" />
              <span>Prompt suggestions</span>
              <i className="ri-arrow-down-s-line" aria-hidden="true" />
            </button>
          )}
          {showSuggestions && (
            <div ref={suggestionsRef} id={suggestionsId} className="research-suggestion-menu" aria-label="Prompt suggestions">
              {suggestions.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => {
                  setChatInput(suggestion);
                  setShowSuggestions(false);
                  textAreaRef.current?.focus();
                }} className="min-h-11 rounded-md px-3 py-2 text-left text-sm text-text-primary hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary">
                  {suggestion}
                </button>
              ))}
            </div>
          )}
          <span className="research-input-hint">Shift + Enter for a new line</span>
          <button type="submit" aria-label="Send message" disabled={!canSend} className="research-send-button">
            <i className="ri-arrow-up-line" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div id={countId} className={remaining < 0 ? "research-counter text-danger" : "research-counter"}
        aria-live={remaining < 0 ? "polite" : undefined}>
        {remaining < 0 ? `Shorten your question by ${-remaining} ${remaining === -1 ? "character" : "characters"} before sending.`
          : remaining <= 400 ? `${remaining.toLocaleString()} characters remaining`
          : <span className="sr-only">4,000 character limit</span>}
      </div>
    </form>
  );
}
