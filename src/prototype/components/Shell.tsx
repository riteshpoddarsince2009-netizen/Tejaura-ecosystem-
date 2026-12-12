import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Archive,
  Bot,
  CheckSquare,
  ChevronDown,
  ExternalLink,
  FolderKanban,
  KeyRound,
  LogOut,
  Menu as MenuIcon,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation, ConversationGroup, Theme } from '../types.ts';
import { Avatar, Badge, IconButton, Menu, SampleBadge, SearchField, cn } from './Ui.tsx';

const GROUPS: ConversationGroup[] = ['Today', 'Yesterday', 'Previous 7 days', 'Older'];

interface ShellProps {
  children: ReactNode;
  routeName: string;
  routeKey: string;
  navigate: (path: string) => void;
  conversations: Conversation[];
  activeConversationId?: string;
  search: string;
  onSearchChange: (value: string) => void;
  showArchived: boolean;
  onToggleArchived: () => void;
  onNewChat: () => void;
  onOpenConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onArchiveConversation: (id: string) => void;
  onRequestDeleteConversation: (conversation: Conversation) => void;
  theme: Theme;
  onToggleTheme: () => void;
  ownerName: string;
  pendingApprovals: number;
  onSignOut: () => void;
}

function ConversationRow({
  conversation,
  active,
  onOpen,
  onRename,
  onArchive,
  onDelete,
}: {
  conversation: Conversation;
  active: boolean;
  onOpen: () => void;
  onRename: (title: string) => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(conversation.title);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function commitRename() {
    const title = draft.trim();
    if (title && title !== conversation.title) onRename(title);
    if (!title) setDraft(conversation.title);
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="rounded-xl border border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)] p-2">
        <input
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitRename}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commitRename();
            if (event.key === 'Escape') {
              setDraft(conversation.title);
              setEditing(false);
            }
          }}
          aria-label="Rename conversation"
          className="tj-focus h-9 w-full rounded-md border border-[var(--tj-accent-border)] bg-[var(--tj-surface)] px-2 text-sm text-[var(--tj-text)] outline-none"
        />
        <p className="mt-1 text-[11px] text-[var(--tj-text-tertiary)]">
          Enter to save · Esc to cancel
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'tj-conversation-row group relative flex min-h-[54px] items-stretch rounded-xl border transition-colors',
        active
          ? 'border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)]'
          : 'border-transparent hover:bg-[var(--tj-surface-muted)]',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="tj-focus min-w-0 flex-1 rounded-xl px-3 py-2 text-left"
        title={conversation.title}
        aria-current={active ? 'page' : undefined}
      >
        <span className="block truncate text-[13px] font-medium text-[var(--tj-text)]">
          {conversation.title}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[var(--tj-text-tertiary)]">
          {conversation.archived && <Archive className="h-3 w-3" aria-hidden="true" />}
          <span className="truncate">{conversation.updatedLabel}</span>
        </span>
      </button>
      <div ref={menuRef} className="relative flex items-center pr-1">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setMenuOpen((value) => !value);
          }}
          aria-label={`Actions for ${conversation.title}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="tj-focus inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--tj-text-tertiary)] opacity-100 hover:bg-[var(--tj-surface)] hover:text-[var(--tj-text)] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
        {menuOpen && (
          <Menu
            onClose={() => setMenuOpen(false)}
            className="absolute right-0 top-9 z-30 w-40 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] p-1 shadow-[var(--tj-shadow)]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setEditing(true);
              }}
              className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Rename
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onArchive();
              }}
              className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              {conversation.archived ? 'Restore' : 'Archive'}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onDelete();
              }}
              className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-danger)] hover:bg-[var(--tj-danger-soft)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          </Menu>
        )}
      </div>
    </div>
  );
}

function Sidebar({
  conversations,
  activeConversationId,
  search,
  onSearchChange,
  showArchived,
  onToggleArchived,
  onNewChat,
  onOpenConversation,
  onRenameConversation,
  onArchiveConversation,
  onRequestDeleteConversation,
  navigate,
  theme,
  onToggleTheme,
  ownerName,
  pendingApprovals,
  onSignOut,
  mobile = false,
  onClose,
}: Omit<ShellProps, 'children' | 'routeName' | 'routeKey'> & {
  mobile?: boolean;
  onClose?: () => void;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const archivedCount = conversations.filter((conversation) => conversation.archived).length;

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return conversations.filter((conversation) => {
      if (!showArchived && conversation.archived) return false;
      if (!query) return true;
      return (
        conversation.title.toLowerCase().includes(query) ||
        conversation.messages.some((message) => message.text.toLowerCase().includes(query))
      );
    });
  }, [conversations, search, showArchived]);

  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col bg-[var(--tj-surface)]',
        mobile ? 'w-[min(88vw,340px)] border-r border-[var(--tj-border)]' : 'w-[272px] border-r border-[var(--tj-border)]',
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--tj-border)] px-4">
        <button
          type="button"
          onClick={() => {
            navigate('/chat');
            onClose?.();
          }}
          className="tj-focus flex min-w-0 items-center gap-2 rounded-lg text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)] text-[var(--tj-accent-strong)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold tracking-[-0.01em] text-[var(--tj-text)]">
              TEJAURA
            </span>
            <span className="block text-[11px] text-[var(--tj-text-tertiary)]">
              Owner control panel
            </span>
          </span>
        </button>
        {mobile && (
          <IconButton
            label="Close conversation history"
            onClick={onClose}
            data-autofocus
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        )}
      </div>

      <div className="shrink-0 space-y-2 p-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onClose?.();
          }}
          className="tj-focus flex min-h-10 w-full items-center gap-2 rounded-lg bg-[var(--tj-accent-solid)] px-3 text-sm font-medium text-white transition-colors hover:bg-[var(--tj-accent-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New chat
        </button>
        <SearchField
          value={search}
          onChange={onSearchChange}
          placeholder="Search conversations"
          label="Search conversations"
          inputRef={searchRef}
        />
      </div>

      <div className="tj-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {GROUPS.map((group) => {
          const groupItems = filtered.filter((conversation) => conversation.group === group);
          if (!groupItems.length) return null;
          return (
            <section key={group} className="mb-4" aria-labelledby={`group-${group}`}>
              <h2
                id={`group-${group}`}
                className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--tj-text-tertiary)]"
              >
                {group}
              </h2>
              <div className="space-y-1">
                {groupItems.map((conversation) => (
                  <ConversationRow
                    key={conversation.id}
                    conversation={conversation}
                    active={conversation.id === activeConversationId}
                    onOpen={() => {
                      onOpenConversation(conversation.id);
                      onClose?.();
                    }}
                    onRename={(title) => onRenameConversation(conversation.id, title)}
                    onArchive={() => onArchiveConversation(conversation.id)}
                    onDelete={() => onRequestDeleteConversation(conversation)}
                  />
                ))}
              </div>
            </section>
          );
        })}

        {!filtered.length && (
          <div className="px-3 py-8 text-center">
            <p className="text-sm font-medium text-[var(--tj-text)]">
              {search ? 'No matching conversations' : 'No conversations yet'}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--tj-text-tertiary)]">
              {search
                ? 'Try a shorter search or clear the field.'
                : 'Start a new chat to begin.'}
            </p>
          </div>
        )}

        {archivedCount > 0 && (
          <button
            type="button"
            onClick={onToggleArchived}
            className="tj-focus mt-1 flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[11px] font-medium text-[var(--tj-text-tertiary)] hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]"
          >
            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
            {showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
          </button>
        )}
      </div>

      <div className="shrink-0 border-t border-[var(--tj-border)] p-3">
        <div className="mb-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              navigate('/approvals');
              onClose?.();
            }}
            className="tj-focus flex min-h-9 flex-1 items-center gap-2 rounded-lg px-2 text-xs font-medium text-[var(--tj-text-secondary)] hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]"
          >
            <CheckSquare className="h-4 w-4" aria-hidden="true" />
            Approvals
            {pendingApprovals > 0 && (
              <span className="ml-auto rounded-full bg-[var(--tj-warning-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--tj-warning)]">
                {pendingApprovals}
              </span>
            )}
          </button>
          <div ref={moreRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((value) => !value)}
              aria-label="More prototype destinations"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              className="tj-focus inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--tj-text-secondary)] hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
            {moreOpen && (
              <Menu
                onClose={() => setMoreOpen(false)}
                className="absolute bottom-10 right-0 z-30 w-52 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] p-1 shadow-[var(--tj-shadow)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate('/projects');
                    onClose?.();
                  }}
                  className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
                >
                  <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                  Project History
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate('/agents');
                    onClose?.();
                  }}
                  className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
                >
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  AI &amp; Agents
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate('/settings');
                    onClose?.();
                  }}
                  className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  Settings
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate('/vault');
                    onClose?.();
                  }}
                  className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Secret Vault preview
                </button>
                <a
                  href="/index.html"
                  role="menuitem"
                  className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Production control plane
                </a>
              </Menu>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] p-2">
          <Avatar name={ownerName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-[var(--tj-text)]">{ownerName}</p>
            <p className="truncate text-[11px] text-[var(--tj-text-tertiary)]">Owner · prototype</p>
          </div>
          <IconButton label="Toggle theme" size="sm" onClick={onToggleTheme}>
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </IconButton>
          <IconButton label="Open settings" size="sm" onClick={() => navigate('/settings')}>
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="tj-focus mt-1 flex min-h-8 w-full items-center gap-2 rounded-lg px-2 text-[11px] text-[var(--tj-text-tertiary)] hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign out (prototype only)
        </button>
        <p className="mt-2 px-1 text-[11px] leading-4 text-[var(--tj-text-tertiary)]">
          Local sample data only. No model, agent, approval, or database is connected.
        </p>
      </div>
    </div>
  );
}

function AccountMenu({
  theme,
  onToggleTheme,
  navigate,
  onSignOut,
  onClose,
}: {
  theme: Theme;
  onToggleTheme: () => void;
  navigate: (path: string) => void;
  onSignOut: () => void;
  onClose: () => void;
}) {
  return (
    <Menu
      onClose={onClose}
      className="absolute right-0 top-12 z-40 w-56 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] p-1 shadow-[var(--tj-shadow)]"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          navigate('/settings');
          onClose();
        }}
        className="tj-focus flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
      >
        <Settings className="h-4 w-4" aria-hidden="true" />
        Settings
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={onToggleTheme}
        className="tj-focus flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
      >
        {theme === 'dark' ? (
          <Sun className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4" aria-hidden="true" />
        )}
        {theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
      </button>
      <a
        href="/index.html"
        role="menuitem"
        className="tj-focus flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
      >
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
        Production control plane
      </a>
      <div className="my-1 border-t border-[var(--tj-border)]" />
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onSignOut();
          onClose();
        }}
        className="tj-focus flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-danger)] hover:bg-[var(--tj-danger-soft)]"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Sign out (prototype only)
      </button>
    </Menu>
  );
}

export function Shell({
  children,
  routeName,
  routeKey,
  navigate,
  conversations,
  activeConversationId,
  search,
  onSearchChange,
  showArchived,
  onToggleArchived,
  onNewChat,
  onOpenConversation,
  onRenameConversation,
  onArchiveConversation,
  onRequestDeleteConversation,
  theme,
  onToggleTheme,
  ownerName,
  pendingApprovals,
  onSignOut,
}: ShellProps) {
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const hasMounted = useRef(false);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }
    mainRef.current?.focus();
  }, [routeKey]);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!mobileHistoryOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const drawer = drawerRef.current;
    const getFocusable = () =>
      Array.from(
        drawer?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
    const timer = window.setTimeout(() => {
      const target =
        drawer?.querySelector<HTMLElement>('[data-autofocus]') ??
        drawer?.querySelector<HTMLElement>('[aria-label="Close conversation history"]') ??
        getFocusable()[0];
      target?.focus();
    }, 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileHistoryOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      if (!focusable.length) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
      window.setTimeout(() => previous?.focus(), 0);
    };
  }, [mobileHistoryOpen]);

  return (
    <div className="flex h-dvh min-h-0 overflow-hidden bg-[var(--tj-canvas)] text-[var(--tj-text)]">
      <a
        href="#prototype-main"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
          mainRef.current?.scrollIntoView();
        }}
        className="tj-skip tj-focus z-[60] rounded-lg bg-[var(--tj-surface)] text-sm font-medium text-[var(--tj-text)] shadow-[var(--tj-shadow)]"
      >
        Skip to main content
      </a>
      <aside className="hidden shrink-0 lg:flex" aria-label="Conversation history">
        <Sidebar
          conversations={conversations}
          activeConversationId={activeConversationId}
          search={search}
          onSearchChange={onSearchChange}
          showArchived={showArchived}
          onToggleArchived={onToggleArchived}
          onNewChat={onNewChat}
          onOpenConversation={onOpenConversation}
          onRenameConversation={onRenameConversation}
          onArchiveConversation={onArchiveConversation}
          onRequestDeleteConversation={onRequestDeleteConversation}
          navigate={navigate}
          theme={theme}
          onToggleTheme={onToggleTheme}
          ownerName={ownerName}
          pendingApprovals={pendingApprovals}
          onSignOut={onSignOut}
        />
      </aside>

      {mobileHistoryOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close conversation history"
            onClick={() => setMobileHistoryOpen(false)}
            className="absolute inset-0 bg-black/45"
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Conversation history"
            className="tj-drawer relative h-full"
          >
            <Sidebar
              conversations={conversations}
              activeConversationId={activeConversationId}
              search={search}
              onSearchChange={onSearchChange}
              showArchived={showArchived}
              onToggleArchived={onToggleArchived}
              onNewChat={onNewChat}
              onOpenConversation={onOpenConversation}
              onRenameConversation={onRenameConversation}
              onArchiveConversation={onArchiveConversation}
              onRequestDeleteConversation={onRequestDeleteConversation}
              navigate={navigate}
              theme={theme}
              onToggleTheme={onToggleTheme}
              ownerName={ownerName}
              pendingApprovals={pendingApprovals}
              onSignOut={onSignOut}
              mobile
              onClose={() => setMobileHistoryOpen(false)}
            />
          </div>
        </div>
      )}

      <div
        className="flex min-h-0 min-w-0 flex-1 flex-col"
        aria-hidden={mobileHistoryOpen || undefined}
        inert={mobileHistoryOpen || undefined}
      >
        <header className="shrink-0 border-b border-[var(--tj-border)] bg-[var(--tj-surface)]">
          <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <IconButton
                label="Open conversation history"
                onClick={() => setMobileHistoryOpen(true)}
                className="lg:hidden"
              >
                <MenuIcon className="h-5 w-5" aria-hidden="true" />
              </IconButton>
              <button
                type="button"
                onClick={() => navigate('/chat')}
                className="tj-focus flex items-center gap-2 rounded-lg lg:hidden"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)] text-[var(--tj-accent-strong)]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-[var(--tj-text)]">TEJAURA</span>
              </button>
              <div className="hidden items-center gap-2 lg:flex">
                <SampleBadge>Prototype</SampleBadge>
                <button
                  type="button"
                  onClick={() => navigate('/agents')}
                  className="tj-focus inline-flex min-h-9 items-center gap-2 rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] px-3 text-xs font-medium text-[var(--tj-text-secondary)] transition-colors hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]"
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                  AI &amp; Agents
                </button>
              </div>
              <span className="hidden truncate text-xs text-[var(--tj-text-tertiary)] xl:block">
                {routeName}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate('/projects')}
                aria-label="Project History"
                className="tj-focus inline-flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-[var(--tj-text-secondary)] transition-colors hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)] sm:px-3"
              >
                <FolderKanban className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline" aria-hidden="true">Project History</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/approvals')}
                aria-label={`Approvals, ${pendingApprovals} sample pending`}
                className="tj-focus relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--tj-text-secondary)] hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]"
              >
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
                {pendingApprovals > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--tj-warning-soft)] px-1 text-[11px] font-semibold text-[var(--tj-warning)]">
                    {pendingApprovals}
                  </span>
                )}
              </button>
              <IconButton label="Toggle theme" onClick={onToggleTheme} className="hidden sm:inline-flex">
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </IconButton>
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((value) => !value)}
                  aria-label="Open account menu"
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                  className="tj-focus inline-flex h-11 items-center gap-1 rounded-lg px-1 hover:bg-[var(--tj-surface-muted)]"
                >
                  <Avatar name={ownerName} size="sm" />
                  <ChevronDown className="hidden h-3.5 w-3.5 text-[var(--tj-text-tertiary)] sm:block" aria-hidden="true" />
                </button>
                {accountOpen && (
                  <AccountMenu
                    theme={theme}
                    onToggleTheme={onToggleTheme}
                    navigate={navigate}
                    onSignOut={onSignOut}
                    onClose={() => setAccountOpen(false)}
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-[var(--tj-border)] px-3 py-1.5 lg:hidden">
            <button
              type="button"
              onClick={() => navigate('/agents')}
              className="tj-focus inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] px-3 text-[11px] font-medium text-[var(--tj-text-secondary)]"
            >
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              AI &amp; Agents
            </button>
            <span className="text-[11px] text-[var(--tj-text-tertiary)]">
              Sample data · no backend
            </span>
          </div>
        </header>

        <main
          ref={mainRef}
          id="prototype-main"
          tabIndex={-1}
          aria-label="Main content"
          className="tj-main flex min-h-0 min-w-0 flex-1 flex-col"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  backLabel,
  onBack,
  actions,
}: {
  title: string;
  description?: string;
  backLabel?: string;
  onBack?: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-[var(--tj-border)] bg-[var(--tj-surface)] px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="tj-focus mb-1.5 inline-flex min-h-7 items-center gap-1 rounded-md text-[11px] font-medium text-[var(--tj-text-tertiary)] hover:text-[var(--tj-text)]"
            >
              <span aria-hidden="true">←</span>
              {backLabel ?? 'Back'}
            </button>
          )}
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-[var(--tj-text)] sm:text-2xl">
            {title}
          </h1>
          {description && (
            <p className="mt-1 max-w-2xl text-xs leading-5 text-[var(--tj-text-secondary)] sm:text-sm">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function ProjectTypePill({ children }: { children: ReactNode }) {
  return (
    <Badge tone="neutral">
      <span className="normal-case tracking-normal">{children}</span>
    </Badge>
  );
}
