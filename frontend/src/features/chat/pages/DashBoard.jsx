import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { useNavigate } from "react-router";
import { useChat } from "../hooks/useChat";
import { useDispatch, useSelector } from "react-redux";
import { setCurrentChatId, setError } from "../state/chat.slices";
import Sidebar from "../components/Sidebar";
import ChatInput from "../components/ChatInput";
import ErrorBanner from "../components/ErrorBanner";
import EmptyState from "../components/EmptyState";
import { SUGGESTIONS } from "../shared/global";
import MessageList from "../components/MessageList";
import ThinkingIndicator from "../components/ThinkingIndicator";
import StreamingBubble from "../components/StreamingBubble";
import "../styles/research-workspace.css";

const DashBoard = () => {
  const chat = useChat();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { streamingParts, isStreaming, handleGetChats } = chat;

  const [chatInput, setChatInput] = useState("");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("research-ai-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [elapsedTime, setElapsedTime] = useState(0);
  const messageEndRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const textAreaRef = useRef(null);

  const chats = useSelector((state) => state.chat.chats);
  const currentChatId = useSelector((state) => state.chat.currentChatId);
  const isLoadingChats = useSelector((state) => state.chat.isLoadingChats);
  const loadingChatId = useSelector((state) => state.chat.loadingChatId);
  const deletingChatId = useSelector((state) => state.chat.deletingChatId);
  const error = useSelector((state) => state.chat.error);

  const currentMessages = useMemo(
    () => chats[currentChatId]?.messages || [],
    [chats, currentChatId]
  );

  const currentChatTitle = useMemo(
    () => chats[currentChatId]?.title || null,
    [chats, currentChatId]
  );

  // Smart auto-scroll logic
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <= 100;

    if (isStreaming && chat.streamingChatId === currentChatId) {
      if (isNearBottom) {
        container.scrollTop = container.scrollHeight;
      }
    } else {
      messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [currentMessages, streamingParts, isStreaming, chat.streamingChatId, currentChatId]);

  useEffect(() => {
    handleGetChats();
  }, [handleGetChats]);

  // Stream elapsed-time ticker (seconds) — drives StreamingProgress stats.
  // Reset lives in the cleanup (runs when isStreaming flips) rather than in the
  // effect body, per react-hooks/set-state-in-effect.
  useEffect(() => {
    if (!isStreaming) return;
    const start = Date.now();
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => {
      clearInterval(interval);
      setElapsedTime(0);
    };
  }, [isStreaming]);

  const handleSubmit = (e) => {
    e?.preventDefault();

    const trimmedMessage = chatInput.trim();
    if (!trimmedMessage || chat.isSending) {
      return;
    }

    chat.handleSendMessage({ message: trimmedMessage, chatId: currentChatId });
    setChatInput("");
    if (textAreaRef.current) textAreaRef.current.style.height = "auto";
  };

  const openChat = (chatId) => {
    chat.handleOpenChat(chatId);
  };

  const handleSuggestion = (text) => {
    chat.handleSendMessage({ message: text, chatId: null });
  };

  const handleComparison = (comparison) => {
    chat.handleSendMessage({ message: "Compare search APIs", chatId: currentChatId, comparison });
  };

  const deleteChat = (e, chatId) => {
    e.stopPropagation();
    chat.handleDeleteChat(chatId);
  };

  const startNewChat = useCallback(() => {
    dispatch(setCurrentChatId(null));
    setIsMobileSidebarOpen(false);
    textAreaRef.current?.focus();
  }, [dispatch]);

  useEffect(() => {
    const handleNewResearchShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        startNewChat();
      }
    };
    document.addEventListener("keydown", handleNewResearchShortcut);
    return () => document.removeEventListener("keydown", handleNewResearchShortcut);
  }, [startNewChat]);

  const toggleSidebar = () => {
    setIsSidebarCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem("research-ai-sidebar-collapsed", String(next));
      } catch {
        // Keep the selected layout for this session when storage is unavailable.
      }
      return next;
    });
  };

  const handleDismissError = () => {
    dispatch(setError(null));
  };

  const isLoadingCurrentChat =
    loadingChatId !== null && loadingChatId === currentChatId;
  const isStreamingCurrentChat =
    isStreaming && chat.streamingChatId === currentChatId;
  const isSendingCurrentChat =
    chat.isSending &&
    !isStreaming &&
    (!chat.streamingChatId || chat.streamingChatId === currentChatId);
  const isEmpty =
    currentMessages.length === 0 &&
    !isStreamingCurrentChat &&
    !isSendingCurrentChat &&
    !isLoadingCurrentChat;

  return (
    <main className="research-workspace">
      <Sidebar
        deleteChat={deleteChat}
        startNewChat={startNewChat}
        openChat={openChat}
        chats={chats}
        currentChatId={currentChatId}
        isLoadingChats={isLoadingChats}
        deletingChatId={deletingChatId}
        isMobileOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
        collapsed={isSidebarCollapsed}
        onToggleCollapsed={toggleSidebar}
      />

      <section className="research-main">
        <header className="research-topbar">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            aria-label="Open sidebar"
            className="research-mobile-menu"
          >
            <i className="ri-menu-line" />
          </button>
          <div className="research-topbar__title">
            <span className="research-topbar__eyebrow">Research workspace</span>
            <span className="research-topbar__session">{currentChatTitle || "Untitled research"}</span>
          </div>
          <div className="research-mode-badge">
            <span />
            <i className="ri-global-line" aria-hidden="true" />
            <span>Live web research</span>
          </div>
        </header>

        {/* Error Banner — error may be a plain string (non-stream paths) or
            { message, code } from send failures; ErrorBanner reads both. */}
        {error && (
          <ErrorBanner
            message={error}
            errorCode={typeof error === "object" ? error.code : undefined}
            onDismiss={handleDismissError}
            onRetry={chat.retryPayload ? chat.retryLastMessage : undefined}
            onLogin={() => navigate("/login")}
          />
        )}

        {/* Messages */}
        <div ref={scrollContainerRef} className="research-scroll">
          <div className="research-transcript">
            {/* Empty state */}
            {isEmpty && <EmptyState key={currentChatId} handleSuggestion={handleSuggestion} handleComparison={handleComparison} disabled={chat.isSending} />}

            {isLoadingCurrentChat && (
              <div
                role="status"
                className="research-loading"
              >
                Loading conversation...
              </div>
            )}

            {/* Message list */}
            {currentMessages.length > 0 && (
              <MessageList messages={currentMessages} />
            )}

            {/* Thinking dots — before first token */}
            {isSendingCurrentChat && (
              <ThinkingIndicator text="Connecting..." />
            )}

            {/* Streaming bubble */}
            {isStreamingCurrentChat && (
              <StreamingBubble
                streamingParts={streamingParts}
                elapsedTime={elapsedTime}
              />
            )}

            <div ref={messageEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="research-composer">
          <ChatInput
            chatInput={chatInput}
            setChatInput={setChatInput}
            handleSubmit={handleSubmit}
            isLoading={chat.isSending}
            textAreaRef={textAreaRef}
            suggestions={SUGGESTIONS}
          />
        </div>
      </section>

      {/* Blinking cursor keyframe */}
      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </main>
  );
};

export default DashBoard;
