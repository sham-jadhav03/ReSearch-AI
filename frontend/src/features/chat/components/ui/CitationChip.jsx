import { useId, useRef, useState } from "react";
import CitationToolTips from "./CitationToolTips";
import { getSafeExternalUrl } from "../../shared/safeExternalUrl";

const chipClass = "mx-1 inline-flex min-h-6 min-w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-default bg-surface-secondary px-1 text-xs font-semibold text-text-primary no-underline transition-colors hover:border-border-strong hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary focus-visible:ring-offset-2 focus-visible:ring-offset-app";

const EvidenceChip = ({ citation, index, passage, label }) => {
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
        {label ?? index}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={excerptId}
        className="m-auto max-h-[85dvh] w-[min(32rem,calc(100%-2rem))] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-5 text-sm font-normal text-text-primary shadow-xl backdrop:bg-black/60"
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <span className="self-center text-sm text-text-muted">Search excerpt</span>
          <button type="button" className="min-h-11 min-w-11 cursor-pointer rounded px-2 text-text-secondary hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary" onClick={() => dialog.current.close()}>
            Close
          </button>
        </div>
        <blockquote id={excerptId} className="mb-4 break-words border-l-2 border-border-strong pl-3 text-base leading-relaxed">
          {passage.excerpt}
        </blockquote>
        <h2 id={titleId} className="text-base font-semibold">{citation.title}</h2>
        {safeUrl && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
            <span className="min-w-0 wrap-anywhere text-sm text-text-secondary">{new URL(safeUrl).hostname}</span>
            <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-text-primary">
              Open original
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
      </dialog>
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

const CitationChip = ({ citation, index, passage, label }) => passage ? (
  <EvidenceChip citation={citation} index={index} passage={passage} label={label} />
) : (
  <LegacyCitationChip citation={citation} index={index} />
);

export default CitationChip;
