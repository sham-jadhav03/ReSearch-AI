import { useCallback, useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import { useNavigate } from "react-router";
import { useChat } from "../hooks/useChat";
import { useDispatch, useSelector } from "react-redux";
import { setCurrentChatId, setError } from "../state/chat.slices";
import ThemeToggle from "../components/ui/ThemeToggle";
import LogoIcon from "../shared/LogoIcon";
import Sidebar from "../components/Sidebar";
import ChatInput from "../components/ChatInput";
import ErrorBanner from "../components/ErrorBanner";
import DeleteChatDialog from "../components/DeleteChatDialog";
import EmptyState from "../components/EmptyState";
import { SUGGESTIONS } from "../shared/global";
import MessageList from "../components/MessageList";
import { countMessageCharacters, MESSAGE_LIMIT } from "../shared/messageLength";
import StreamingBubble from "../components/StreamingBubble";
import "../styles/research-workspace.css";

const DashBoard = () => {
  const chat = useChat();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { streamingParts, isStreaming, handleGetChats } = chat;

  const [chatInput, setChatInput] = useState("");
  const [chatToDelete, setChatToDelete] = useState(null);
  const [historyNotice, setHistoryNotice] = useState("");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("research-ai-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [scrollPosition, setScrollPosition] = useState(null);
  const followLatestRef = useRef(true);
  const previousChatRef = useRef(null);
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

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (previousChatRef.current !== currentChatId) {
      previousChatRef.current = currentChatId;
      followLatestRef.current = true;
    }
    if (container && followLatestRef.current) container.scrollTop = container.scrollHeight;
  }, [currentMessages, streamingParts, currentChatId]);

  const handleTranscriptScroll = (event) => {
    const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
    const following = scrollHeight - scrollTop - clientHeight <= 64;
    followLatestRef.current = following;
    setScrollPosition((previous) => {
      if (following) return null;
      return previous?.chatId === currentChatId ? previous : { chatId: currentChatId };
    });
  };

  const jumpToLatest = () => {
    const container = scrollContainerRef.current;
    followLatestRef.current = true;
    setScrollPosition(null);
    container.scrollTop = container.scrollHeight;
  };

  useEffect(() => {
    handleGetChats();
  }, [handleGetChats]);

  const handleSubmit = () => {
    const trimmedMessage = chatInput.trim();
    if (!trimmedMessage || chat.isSending || countMessageCharacters(chatInput) > MESSAGE_LIMIT) return;
    setHistoryNotice("");

    chat.handleSendMessage({
      message: trimmedMessage,
      chatId: currentChatId,
      onAccepted: () => setChatInput((current) => current === chatInput ? "" : current),
    });
  };

  const openChat = (chatId) => {
    chat.handleOpenChat(chatId);
  };

  const handleSuggestion = (text) => {
    setChatInput(text);
    textAreaRef.current?.focus();
  };

  const handleComparison = (comparison) => {
    chat.handleSendMessage({ message: "Compare search APIs", chatId: currentChatId, comparison });
  };

  const deleteChat = (e, chatId) => {
    e.stopPropagation();
    setHistoryNotice("");
    setChatToDelete({ id: chatId, title: chats[chatId]?.title || "Untitled research" });
  };

  const confirmDeleteChat = async (chatId) => {
    const deleted = await chat.handleDeleteChat(chatId);
    if (deleted) {
      setHistoryNotice("Conversation deleted.");
      if (isMobileSidebarOpen) setIsMobileSidebarOpen(false);
      else requestAnimationFrame(() => textAreaRef.current?.focus());
    }
    return deleted;
  };

  const startNewChat = useCallback(() => {
    dispatch(setCurrentChatId(null));
    setIsMobileSidebarOpen(false);
    textAreaRef.current?.focus();
  }, [dispatch]);

  useEffect(() => {
    const handleNewResearchShortcut = (event) => {
      if (event.isComposing || event.target.closest?.("dialog")) return;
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
    chat.streamingChatId === currentChatId;
  const visibleRequestStatus = isSendingCurrentChat || isStreamingCurrentChat ? chat.requestStatus : "";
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

      <section className={`research-main${isEmpty ? " is-empty" : ""}`}>
        <header className="research-topbar">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            aria-label="History"
            aria-haspopup="dialog"
            aria-controls="research-history-drawer"
            className="research-mobile-menu"
          >
            <i className="ri-menu-line" aria-hidden="true" />
          </button>
          <div className="research-topbar__title">
            <i className="ri-chat-3-line" aria-hidden="true" />
            <span>{currentChatTitle || "New conversation"}</span>
          </div>
          <ThemeToggle />
          <button type="button" onClick={startNewChat} aria-label="New research" className="research-mobile-menu">
            <i className="ri-add-line" aria-hidden="true" />
          </button>
        </header>

        {/* Error Banner — error may be a plain string (non-stream paths) or
            { message, code } from send failures; ErrorBanner reads both. */}
        {error && (
          <ErrorBanner
            message={error}
            errorCode={typeof error === "object" ? error.code : undefined}
            onDismiss={handleDismissError}
            onRetry={chat.retryPayload ? chat.retryLastMessage : undefined}
            onReopen={error.chatId ? () => {
              handleDismissError();
              chat.handleOpenChat(error.chatId, { refresh: true });
            } : undefined}
            onLogin={() => navigate("/login")}
          />
        )}

        {/* Messages */}
        <div ref={scrollContainerRef} className="research-scroll" onScroll={handleTranscriptScroll}>
          <div className="research-transcript">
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

            {isStreamingCurrentChat && <StreamingBubble streamingParts={streamingParts} />}
          </div>
        </div>

        {/* Input Area */}
        <div className="research-composer">
          {isEmpty && (
            <div className="research-intro">
              <LogoIcon size={46} />
              <h1>What would you like to <em>research?</em></h1>
            </div>
          )}
          <div className="research-composer-tools">
            <span role="status" className="text-sm text-text-secondary">{visibleRequestStatus || historyNotice}</span>
            {!isEmpty && scrollPosition?.chatId === currentChatId && (
              <button type="button" onClick={jumpToLatest} className="research-jump-button">
                Jump to latest <i className="ri-arrow-down-line" aria-hidden="true" />
              </button>
            )}
          </div>
          <ChatInput
            chatInput={chatInput}
            setChatInput={setChatInput}
            handleSubmit={handleSubmit}
            isLoading={chat.isSending}
            textAreaRef={textAreaRef}
            suggestions={SUGGESTIONS}
          />
          {isEmpty && (
            <EmptyState key={currentChatId} handleSuggestion={handleSuggestion} handleComparison={handleComparison} disabled={chat.isSending} />
          )}
        </div>
      </section>
      {chatToDelete && <DeleteChatDialog chat={chatToDelete} onDelete={confirmDeleteChat} onDismiss={() => setChatToDelete(null)} />}

    </main>
  );
};

export default DashBoard;
