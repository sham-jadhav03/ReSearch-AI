import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CitationToolTips from "./CitationToolTips";
import { getSafeExternalUrl } from "../../shared/safeExternalUrl";

const chipClass = "citation-chip";

const EvidenceChip = ({ citation, index, passage, label, question }) => {
  const dialog = useRef(null);
  const titleId = useId();
  const excerptId = useId();
  const safeUrl = getSafeExternalUrl(citation.url);
  const passageNumber = (citation.passages?.findIndex((item) => item.id === passage.id) ?? -1) + 1;

  return (
    <>
      <button
        type="button"
        className={label ? "btn-secondary" : chipClass}
        aria-label={label ?? `Evidence ${index}${citation.passages?.length > 1 ? `, passage ${passageNumber}` : ""} from ${citation.title}`}
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
      >
        {label ? <><i className="ri-book-open-line" aria-hidden="true" />{label}</> : index}
      </button>
      {createPortal(<dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={excerptId}
        className="evidence-dialog"
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <span className="self-center text-sm text-text-muted"><i className="ri-double-quotes-l" aria-hidden="true" /> Source passage</span>
          <button type="button" aria-label="Close" className="dialog-close" onClick={() => dialog.current.close()}>
            <i className="ri-close-line" aria-hidden="true" />
          </button>
        </div>
        {question && <p className="mb-4 text-lg font-semibold">{question}</p>}
        <blockquote id={excerptId} className="mb-4 break-words border-l-2 border-border-strong pl-3 text-base leading-relaxed">
          {passage.excerpt}
        </blockquote>
        <h2 id={titleId} className="wrap-anywhere text-base font-semibold">{citation.title}</h2>
        {safeUrl && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
            <span className="min-w-0 wrap-anywhere text-sm text-text-secondary">{new URL(safeUrl).hostname}</span>
            <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-text-primary">
              Open original <i className="ri-arrow-right-up-line" aria-hidden="true" />
            </a>
          </div>
        )}
        <dl className="mb-3 space-y-1 text-sm text-text-secondary">
          <div className="flex flex-wrap gap-x-2">
            <dt>Retrieved</dt>
            <dd><time dateTime={passage.retrievedAt}>{passage.retrievedAt.includes("T") ? new Date(passage.retrievedAt).toLocaleString() : passage.retrievedAt}</time></dd>
          </div>
          {passage.publishedAt && (
            <div className="flex flex-wrap gap-x-2">
              <dt>Published</dt>
              <dd><time dateTime={passage.publishedAt}>{passage.publishedAt.slice(0, 10)}</time></dd>
            </div>
          )}
        </dl>
      </dialog>, document.body)}
    </>
  );
};

const LegacyCitationChip = ({ citation, index }) => {
  const [hovered, setHovered] = useState(false);
  const safeUrl = getSafeExternalUrl(citation.url);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      {safeUrl ? (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={chipClass}
        >
          {index}
        </a>
      ) : (
        <span
          aria-label={`Source ${index} link unavailable`}
          className="mx-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border-default bg-surface-secondary text-[10px] font-semibold text-text-muted"
        >
          {index}
        </span>
      )}
      {/* Tooltip */}
      {hovered && safeUrl && <CitationToolTips citation={citation} />}
    </span>
  );
};

const CitationChip = ({ citation, index, passage, label, question }) => passage ? (
  <EvidenceChip citation={citation} index={index} passage={passage} label={label} question={question} />
) : (
  <LegacyCitationChip citation={citation} index={index} />
);

export default CitationChip;
