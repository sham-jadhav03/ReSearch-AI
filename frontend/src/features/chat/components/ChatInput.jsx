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
        if (event.key !== "Escape" || !showSuggestions || event.nativeEvent.isComposing) return;
        event.stopPropagation();
        event.preventDefault();
        setShowSuggestions(false);
        if (suggestionsRef.current?.contains(event.target)) suggestionsButton.current?.focus();
      }}>
      {showSuggestions && (
        <div ref={suggestionsRef} id={suggestionsId} className="absolute bottom-full left-0 right-0 z-10 mb-2 grid gap-1 rounded-xl border border-border-default bg-surface-primary p-2 shadow-lg" aria-label="Prompt suggestions">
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
      <div className={`research-input-shell flex items-end gap-2 rounded-2xl border bg-surface-primary px-3 py-2 focus-within:border-border-strong ${remaining < 0 ? "border-danger" : "border-border-default"}`}>
        {suggestions.length > 0 && (
          <button ref={suggestionsButton} type="button" className="min-h-11 min-w-11 shrink-0 rounded-full text-text-secondary hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary" aria-label="Prompt suggestions" aria-expanded={showSuggestions} aria-controls={showSuggestions ? suggestionsId : undefined} onClick={() => setShowSuggestions((open) => !open)}>
            <i className="ri-lightbulb-line" aria-hidden="true" />
          </button>
        )}
        <textarea ref={textAreaRef} aria-label="Write your research prompt" aria-describedby={countId}
          aria-invalid={remaining < 0 || undefined} value={chatInput} rows={1}
          onChange={(event) => setChatInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) submit(event);
          }}
          placeholder="Ask a question or compare sources"
          className="min-h-11 max-h-30 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-2.5 text-base leading-relaxed text-text-primary outline-none placeholder:text-text-muted focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-text-primary" />
        <button type="submit" aria-label="Send message" disabled={!canSend}
          className="research-send-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary disabled:cursor-not-allowed disabled:bg-surface-elevated disabled:text-text-muted">
          <i className="ri-arrow-up-line text-lg" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-1 flex min-h-6 flex-wrap items-center justify-between gap-x-3 px-1 text-sm text-text-muted">
        <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line</span>
        <span id={countId} className={remaining < 0 ? "text-text-primary" : undefined} aria-live={remaining < 0 ? "polite" : undefined}>
          {remaining < 0 ? `Shorten your question by ${-remaining} ${remaining === -1 ? "character" : "characters"} before sending.` : remaining <= 400 ? `${remaining.toLocaleString()} characters remaining` : <span className="sr-only">4,000 character limit</span>}
        </span>
      </div>
    </form>
  );
}
