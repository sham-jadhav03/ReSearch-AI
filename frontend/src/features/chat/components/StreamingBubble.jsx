import LogoIcon from "../shared/LogoIcon";
import MessageRenderer from "./MessageRenderer";

export default function StreamingBubble({ streamingParts }) {
  const answerParts = streamingParts.filter((part) => part.type === "text");
  if (!answerParts.length) return null;

  return (
    <div className="research-message is-assistant">
      <span className="research-message__mark" aria-hidden="true">
        <LogoIcon size={15} color="var(--color-primary-fg)" />
      </span>
      <div className="research-message__content">
        <div className="research-message__body">
          <MessageRenderer parts={answerParts} streaming />
        </div>
      </div>
    </div>
  );
}
