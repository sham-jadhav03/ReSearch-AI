import React from "react";

const ThinkingIndicator = ({ text = "AI is thinking", className = "" }) => {
  return (
    <div className={`flex items-center gap-2 pl-9 py-2 animate-fadeInUp ${className}`}>
      {/* Pulsing logo/robot icon */}
      <div className="flex items-center gap-2 mr-2">
        <div className="relative w-8 h-8">
          <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
          <div className="relative w-8 h-8 rounded-full bg-accent-soft flex items-center justify-center">
            <i className="ri-search-eye-line text-text-secondary text-lg" />
          </div>
        </div>
      </div>

      {/* Text and animated dots */}
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-text-primary">{text}</span>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-primary/70 animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 rounded-full bg-primary/70 animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 rounded-full bg-primary/70 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>

      {/* Status tooltip text */}
      <div className="ml-2 hidden items-center gap-2 border-l border-border-default pl-4 lg:flex">
        <div className="w-1 h-1 rounded-full bg-primary animate-pulse" />
        <span className="text-xs text-text-muted">Searching and reasoning</span>
      </div>
    </div>
  );
};

export default React.memo(ThinkingIndicator);