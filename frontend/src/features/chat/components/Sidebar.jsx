import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useSelector } from "react-redux";
import { useAuth } from "../../auth/hooks/useAuth";
import LogoIcon from "../shared/LogoIcon";
import ThemeToggle from "./ui/ThemeToggle";

const isToday = (value) => {
  if (!value) return false;
  return new Date(value).toDateString() === new Date().toDateString();
};

const Sidebar = ({
  deleteChat,
  startNewChat,
  openChat,
  chats,
  currentChatId,
  isLoadingChats,
  deletingChatId,
  isMobileOpen,
  onClose,
  collapsed,
  onToggleCollapsed,
}) => {
  const navigate = useNavigate();
  const { handleLogout } = useAuth();
  const user = useSelector((state) => state.auth.user);
  const [query, setQuery] = useState("");
  const isCollapsed = collapsed && !isMobileOpen;
  const desktopSidebar = useRef(null);
  const mobileDrawer = useRef(null);

  useEffect(() => {
    const dialog = mobileDrawer.current;
    if (!isMobileOpen) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
      dialog.querySelector(".sidebar-mobile-close")?.focus();
    }
    const mobile = window.matchMedia("(max-width: 760px)");
    const closeOnDesktop = (event) => { if (!event.matches) dialog.close(); };
    mobile.addEventListener("change", closeOnDesktop);
    return () => mobile.removeEventListener("change", closeOnDesktop);
  }, [isMobileOpen]);

  useEffect(() => {
    const handleShortcut = (event) => {
      const target = event.target;
      const isEditing = target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA"].includes(target.tagName));
      const sidebar = mobileDrawer.current?.open ? mobileDrawer.current : desktopSidebar.current;
      const search = sidebar?.querySelector("input[type='search']");
      if (event.key === "/" && !event.isComposing && !isEditing && search?.getClientRects().length) {
        event.preventDefault();
        search.focus();
      }
    };

    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, []);

  const chatGroups = useMemo(() => {
    const filteredChats = Object.values(chats ?? {})
      .filter((chat) => chat.title?.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0));

    return [
      { title: "Today", chats: filteredChats.filter((chat) => isToday(chat.lastUpdated)) },
      { title: "Earlier", chats: filteredChats.filter((chat) => !isToday(chat.lastUpdated)) },
    ].filter((group) => group.chats.length > 0);
  }, [chats, query]);

  const onLogout = async () => {
    await handleLogout();
    navigate("/");
  };

  const handleNewChat = () => {
    startNewChat();
    onClose?.();
  };

  const selectChat = (chatId) => {
    openChat(chatId);
    onClose?.();
  };

  const content = (
    <>
      <div className={`sidebar-brand ${isCollapsed ? "is-collapsed" : ""}`}>
        <button
          type="button"
          className="sidebar-brand__identity"
          onClick={() => navigate("/")}
          aria-label="ResearchAI home"
        >
          <span className="sidebar-brand__mark">
            <LogoIcon size={17} color="var(--color-primary-fg)" />
          </span>
          {!isCollapsed && (
            <span className="sidebar-brand__wordmark">
              <span>Research</span>
              <span>desk</span>
            </span>
          )}
        </button>
        <button
          type="button"
          className="sidebar-icon-button sidebar-collapse-button"
          onClick={onToggleCollapsed}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <i className={isCollapsed ? "ri-sidebar-unfold-line" : "ri-sidebar-fold-line"} />
        </button>
        <button
          type="button"
          className="sidebar-icon-button sidebar-mobile-close"
          onClick={onClose}
          aria-label="Close navigation"
        >
          <i className="ri-close-line" />
        </button>
      </div>

      <div className={`sidebar-actions ${isCollapsed ? "is-collapsed" : ""}`}>
        <button
          type="button"
          onClick={handleNewChat}
          className={`sidebar-new ${isCollapsed ? "is-collapsed" : ""}`}
          title={isCollapsed ? "New research" : undefined}
        >
          <i className="ri-add-line" aria-hidden="true" />
          {!isCollapsed && <span>New research</span>}
          {!isCollapsed && <kbd>⌘ K</kbd>}
        </button>
      </div>

      <div className={`sidebar-history ${isCollapsed ? "is-collapsed" : ""}`}>
        {!isCollapsed && (
          <div className="sidebar-history__heading">
            <p className="sidebar-section-label">Your research</p>
            <span>{Object.keys(chats ?? {}).length}</span>
          </div>
        )}
        {!isCollapsed && Object.keys(chats ?? {}).length > 0 && (
          <label className="sidebar-search">
            <i className="ri-search-line" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a session"
              aria-label="Find a research session"
            />
            <kbd>/</kbd>
          </label>
        )}
        {isLoadingChats && Object.keys(chats ?? {}).length === 0 && (
          <div className="sidebar-skeleton" role="status" aria-label="Loading research history">
            {[0, 1, 2].map((item) => <span key={item} />)}
          </div>
        )}
        {!isLoadingChats && !isCollapsed && Object.keys(chats ?? {}).length === 0 && (
          <p className="sidebar-empty">Your saved research will appear here.</p>
        )}
        {!isCollapsed && query && chatGroups.length === 0 && (
          <p className="sidebar-empty">No sessions match “{query}”.</p>
        )}
        {!isCollapsed && (
          <div className="sidebar-history__list">
            {chatGroups.map((group) => (
              <section key={group.title} className="sidebar-history-group">
                <h3>{group.title}</h3>
                {group.chats.map((chat) => (
                  <div
                    key={chat.id}
                    className={`sidebar-chat ${currentChatId === chat.id ? "is-active" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => selectChat(chat.id)}
                      className="sidebar-chat__select"
                      aria-current={currentChatId === chat.id ? "page" : undefined}
                    >
                      <i className="ri-file-text-line" aria-hidden="true" />
                      <span>{chat.title || "Untitled research"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => deleteChat(event, chat.id)}
                      disabled={Boolean(deletingChatId)}
                      aria-label={`Delete ${chat.title || "research session"}`}
                      className="sidebar-chat__delete"
                    >
                      <i className={deletingChatId === chat.id ? "ri-loader-4-line animate-spin" : "ri-more-2-fill"} />
                    </button>
                  </div>
                ))}
              </section>
            ))}
          </div>
        )}
        {isCollapsed && (
          <div className="sidebar-history__collapsed">
            {Object.values(chats ?? {}).slice(0, 12).map((chat) => (
              <button
                type="button"
                key={chat.id}
                onClick={() => selectChat(chat.id)}
                className={`sidebar-collapsed-chat ${currentChatId === chat.id ? "is-active" : ""}`}
                title={chat.title || "Untitled research"}
                aria-label={chat.title || "Open research"}
                aria-current={currentChatId === chat.id ? "page" : undefined}
              >
                <i className="ri-file-text-line" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={`sidebar-footer ${isCollapsed ? "is-collapsed" : ""}`}>
        <button
          type="button"
          onClick={() => { navigate("/profile"); onClose?.(); }}
          className={`sidebar-profile ${isCollapsed ? "is-collapsed" : ""}`}
          aria-label="Account settings"
          title={isCollapsed ? "Profile" : undefined}
        >
          <span className="sidebar-profile__avatar">{(user?.username || user?.email || "R").charAt(0).toUpperCase()}</span>
          {!isCollapsed && (
            <span className="sidebar-profile__copy">
              <span>{user?.username || "Researcher"}</span>
              <span>{user?.email || "Personal workspace"}</span>
            </span>
          )}
          {!isCollapsed && <i className="ri-arrow-right-s-line" aria-hidden="true" />}
        </button>
        <ThemeToggle />
        <button
          type="button"
          onClick={onLogout}
          aria-label="Log out"
          title="Log out"
          className="sidebar-logout"
        >
          <i className="ri-logout-box-r-line" aria-hidden="true" />
        </button>
      </div>
    </>
  );

  return (
    <>
      <aside ref={desktopSidebar} className={`research-sidebar ${collapsed ? "is-collapsed" : ""}`}>
        {content}
      </aside>
      <dialog ref={mobileDrawer} id="research-history-drawer" className="sidebar-mobile-dialog" aria-label="Research history"
        onClose={() => { if (!mobileDrawer.current?.open) onClose?.(); }}
        onClick={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
        {isMobileOpen && <div className="research-sidebar research-sidebar--mobile">{content}</div>}
      </dialog>
    </>
  );
};

export default Sidebar;
