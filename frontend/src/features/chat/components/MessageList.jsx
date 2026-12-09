import React from "react";
import ReactMarkDown from "react-markdown";
import remarkGfm from "remark-gfm";
import LogoIcon from "../shared/LogoIcon";
import { MessageRenderer } from "./MessageRenderer";
import { buildMarkdownComponents, EMPTY_CITATIONS } from "./MarkdownComponents";
import { getSafeExternalUrl } from "../shared/safeExternalUrl";

const MessageItem = React.memo(({ message }) => {
  const isUser = message.role === "user";

  return (
    <div className={`research-message ${isUser ? "is-user" : "is-assistant"}`}>
      {!isUser && (
        <div className="research-message__mark" aria-label="ResearchAI response">
          <LogoIcon size={15} color="var(--color-primary-fg)" />
        </div>
      )}
      <div className={`research-message__content ${isUser ? "is-user" : ""}`}>
        <div
          className={`research-message__body ${isUser ? "is-user" : ""}`}
        >
          {isUser ? (
            <p>{message.content}</p>
          ) : message.parts && message.parts.length > 0 ? (
            <MessageRenderer parts={message.parts} citations={message.citations || EMPTY_CITATIONS} />
          ) : (
            <ReactMarkDown
              remarkPlugins={[remarkGfm]}
              components={buildMarkdownComponents(message.citations || [])}
            >
              {message.content}
            </ReactMarkDown>
          )}
        </div>

        {!isUser && message.hasCitations && message.citations?.length > 0 && (
          <div className="research-sources">
            <div className="research-sources__heading">
              <span><i className="ri-links-line" aria-hidden="true" /> References</span>
              <span>{message.citations.length} sources</span>
            </div>
            <div className="research-sources__list">
              {message.citations.map((citation, i) => {
                const safeUrl = getSafeExternalUrl(citation.url);
                const content = (
                  <>
                    <span className="research-source-card__index">
                      {citation.index}
                    </span>
                    <span className="research-source-card__copy">
                      <span className="research-source-card__title">{citation.title || "Untitled source"}</span>
                      {safeUrl && <span className="research-source-card__url">{new URL(safeUrl).hostname}</span>}
                    </span>
                    <i className="ri-arrow-up-right-line research-source-card__arrow" aria-hidden="true" />
                  </>
                );
                const className = "research-source-card";

                return safeUrl ? (
                  <a
                    key={citation.index}
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ animationDelay: `${i * 70}ms` }}
                    className={`${className} cursor-pointer`}
                  >
                    {content}
                  </a>
                ) : (
                  <span
                    key={citation.index}
                    aria-label={`${citation.title || "Source"} (link unavailable)`}
                    style={{ animationDelay: `${i * 70}ms` }}
                    className={`${className} is-unavailable`}
                  >
                    {content}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

const MessageList = ({ messages }) => {
  return (
    <>
      {messages.map((message, index) => (
        <MessageItem key={message.id ?? index} message={message} />
      ))}
    </>
  );
};

export default React.memo(MessageList);
