import CitationChip from "./ui/CitationChip";
import { getSafeExternalUrl } from "../shared/safeExternalUrl";

export const createMarkdownLink = (citations, streaming) => {
  const evidence = new Map();
  for (const citation of citations) {
    for (const passage of citation.passages ?? []) {
      evidence.set(passage.id, { citation, passage });
    }
  }

  return function MarkdownLink({ children, href }) {
    if (href?.startsWith("#e-")) {
      if (streaming) return <span className="text-text-muted">{children}</span>;

      const match = evidence.get(href.slice(3));
      return match ? (
        <CitationChip citation={match.citation} index={match.citation.index} passage={match.passage} />
      ) : (
        <span className="text-text-muted">Evidence unavailable</span>
      );
    }

    if (href?.startsWith("#")) return <a href={href} className="underline">{children}</a>;
    const safeUrl = getSafeExternalUrl(href);
    if (!safeUrl) return <span>{children}</span>;

    return (
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all font-medium text-text-primary underline decoration-border-strong underline-offset-2 transition-colors hover:text-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
      >
        {children}
      </a>
    );
  };
};
