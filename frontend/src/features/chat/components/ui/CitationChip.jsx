import { useId, useRef, useState } from "react";
import CitationToolTips from "./CitationToolTips";
import { getSafeExternalUrl } from "../../shared/safeExternalUrl";

const chipClass = "mx-0.5 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-default bg-surface-secondary text-[10px] font-semibold text-text-secondary no-underline transition-colors hover:border-border-strong hover:bg-surface-elevated hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary focus-visible:ring-offset-2 focus-visible:ring-offset-app";

const EvidenceChip = ({ citation, index, passage }) => {
  const dialog = useRef(null);
  const titleId = useId();
  const excerptId = useId();
  const safeUrl = getSafeExternalUrl(citation.url);

  return (
    <>
      <button
        type="button"
        className={chipClass}
        aria-label={`Evidence ${index} from ${citation.title}`}
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
      >
        {index}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={excerptId}
        className="m-auto max-h-[85vh] w-[min(30rem,calc(100%-2rem))] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-5 text-sm font-normal text-text-primary shadow-xl backdrop:bg-black/60"
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <span className="text-xs text-text-muted">Search excerpt</span>
            <h2 id={titleId} className="text-base font-semibold">{citation.title}</h2>
          </div>
          <button type="button" className="cursor-pointer rounded px-2 py-1 text-text-secondary hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-text-primary" onClick={() => dialog.current.close()}>
            Close
          </button>
        </div>
        <blockquote id={excerptId} className="mb-4 break-words border-l-2 border-border-strong pl-3 leading-relaxed">
          {passage.excerpt}
        </blockquote>
        <dl className="mb-3 space-y-1 text-xs text-text-secondary">
          <div className="flex flex-wrap gap-x-2">
            <dt>Retrieved</dt>
            <dd><time dateTime={passage.retrievedAt}>{new Date(passage.retrievedAt).toLocaleString()}</time></dd>
          </div>
          {passage.publishedAt && (
            <div className="flex flex-wrap gap-x-2">
              <dt>Published</dt>
              <dd><time dateTime={passage.publishedAt}>{passage.publishedAt.slice(0, 10)}</time></dd>
            </div>
          )}
        </dl>
        {safeUrl && (
          <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-text-primary">
            Open original
          </a>
        )}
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

const CitationChip = ({ citation, index, passage }) => passage ? (
  <EvidenceChip citation={citation} index={index} passage={passage} />
) : (
  <LegacyCitationChip citation={citation} index={index} />
);

export default CitationChip;
