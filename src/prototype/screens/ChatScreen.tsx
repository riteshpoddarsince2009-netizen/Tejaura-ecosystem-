import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  Bot,
  ChevronDown,
  Copy,
  FileText,
  FolderKanban,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { ActionCard, Conversation, Project } from '../types.ts';
import { Button, EmptyState, IconButton, Menu, SampleBadge, cn } from '../components/Ui.tsx';
import { PageHeader } from '../components/Shell.tsx';

interface ChatScreenProps {
  conversation?: Conversation;
  conversationNotFound?: boolean;
  project?: Project;
  agents: string[];
  draft: string;
  onDraftChange: (value: string) => void;
  sending: boolean;
  onSend: (text: string, attachment?: string) => void;
  onStop: () => void;
  onOpenProject: (id: string) => void;
  onRename: (title: string) => void;
  onArchive: () => void;
  onRequestDelete: () => void;
  onOpenAction: (action: ActionCard) => void;
  onToast: (message: string) => void;
  onBackToChat: () => void;
  autoFocusComposer?: boolean;
}

function MessageAction({ action, onOpen }: { action: ActionCard; onOpen: () => void }) {
  const kindLabel =
    action.kind === 'mission'
      ? 'Mission draft'
      : action.kind === 'approval'
        ? 'Approval request'
        : 'Task reference';
  return (
    <div className="mt-3 rounded-xl border border-[var(--tj-border-strong)] bg-[var(--tj-surface-raised)] p-3">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)] text-[var(--tj-accent-strong)]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
              {kindLabel}
            </span>
            <SampleBadge>Sample</SampleBadge>
          </div>
          <p className="mt-1 text-sm font-medium text-[var(--tj-text)]">{action.title}</p>
          <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
            {action.description}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--tj-text-tertiary)]">{action.meta}</span>
            <Button size="sm" variant="secondary" onClick={onOpen}>
              Open sample
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageItem({
  message,
  onOpenAction,
}: {
  message: Conversation['messages'][number];
  onOpenAction: (action: ActionCard) => void;
}) {
  if (message.role === 'system') {
    return (
      <div className="tj-message flex justify-center py-2">
        <span className="rounded-full border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] px-3 py-1 text-[11px] text-[var(--tj-text-tertiary)]">
          {message.text}
        </span>
      </div>
    );
  }

  const isUser = message.role === 'user';
  return (
    <article
      className={cn('tj-message flex w-full', isUser ? 'justify-end' : 'justify-start')}
      aria-label={isUser ? 'Your message' : 'Sample assistant message'}
    >
      <div className={cn('min-w-0', isUser ? 'max-w-[88%] sm:max-w-[78%]' : 'max-w-[760px]')}>
        {isUser ? (
          <div className="rounded-2xl rounded-br-md bg-[var(--tj-accent-soft)] px-4 py-3 text-sm leading-6 text-[var(--tj-text)]">
            {message.attachment && (
              <span className="mb-2 flex items-center gap-1.5 rounded-lg border border-[var(--tj-accent-border)] bg-[var(--tj-surface)] px-2 py-1 text-[11px] text-[var(--tj-text-secondary)]">
                <Paperclip className="h-3 w-3" aria-hidden="true" />
                {message.attachment}
              </span>
            )}
            <p className="whitespace-pre-wrap break-words">{message.text}</p>
          </div>
        ) : (
          <div className="py-1">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--tj-surface-muted)] text-[var(--tj-text-secondary)]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                TEJAURA
              </span>
              {message.sample && <SampleBadge>Sample response</SampleBadge>}
            </div>
            <div className="whitespace-pre-wrap break-words text-[15px] leading-7 text-[var(--tj-text)]">
              {message.text}
            </div>
            {message.citations && message.citations.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {message.citations.map((citation) => (
                  <button
                    key={citation.label}
                    type="button"
                    onClick={() => onOpenAction({
                      kind: 'task',
                      title: citation.label,
                      description: citation.meta,
                      meta: 'Prototype citation · no source was fetched',
                    })}
                    className="tj-focus inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--tj-border)] bg-[var(--tj-surface)] px-2.5 py-1 text-left text-[11px] text-[var(--tj-text-secondary)] hover:bg-[var(--tj-surface-muted)]"
                  >
                    <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{citation.label}</span>
                  </button>
                ))}
              </div>
            )}
            {message.action && (
              <MessageAction action={message.action} onOpen={() => onOpenAction(message.action!)} />
            )}
          </div>
        )}
        <div className={cn('mt-1.5 text-[11px] text-[var(--tj-text-tertiary)]', isUser && 'text-right')}>
          {message.time} · local sample
        </div>
      </div>
    </article>
  );
}

export function ChatScreen({
  conversation,
  conversationNotFound = false,
  project,
  agents,
  draft,
  onDraftChange,
  sending,
  onSend,
  onStop,
  onOpenProject,
  onRename,
  onArchive,
  onRequestDelete,
  onOpenAction,
  onToast,
  onBackToChat,
  autoFocusComposer = false,
}: ChatScreenProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(conversation?.title ?? '');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [agent, setAgent] = useState(conversation?.agentName ?? 'Auto agent');
  const [agentMenuOpen, setAgentMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTitleDraft(conversation?.title ?? '');
  }, [conversation?.id, conversation?.title]);

  useEffect(() => {
    setAgent(conversation?.agentName ?? 'Auto agent');
    setAgentMenuOpen(false);
  }, [conversation?.id, conversation?.agentName]);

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
    if (editingTitle) {
      titleRef.current?.focus();
      titleRef.current?.select();
    }
  }, [editingTitle]);

  useEffect(() => {
    if (!autoFocusComposer || !window.matchMedia('(min-width: 768px)').matches) return;
    const frame = window.requestAnimationFrame(() => textareaRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [autoFocusComposer, conversation?.id]);

  useEffect(() => {
    const list = messagesListRef.current;
    if (!list) return;
    const scrollToBottom = () => {
      list.scrollTop = list.scrollHeight;
    };
    scrollToBottom();
    const frame = window.requestAnimationFrame(scrollToBottom);
    const timeout = window.setTimeout(scrollToBottom, 120);
    const observer = new ResizeObserver(scrollToBottom);
    observer.observe(list);
    void document.fonts?.ready.then(scrollToBottom);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
      observer.disconnect();
    };
  }, [conversation?.id, conversation?.messages.length, sending]);

  function autoGrow() {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 176)}px`;
  }

  function submit() {
    const text = draft.trim();
    if (!text || sending) return;
    onSend(text, attachment ?? undefined);
    setAttachment(null);
    onDraftChange('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  }

  function commitTitle() {
    const next = titleDraft.trim();
    if (next && next !== conversation?.title) onRename(next);
    if (!next) setTitleDraft(conversation?.title ?? '');
    setEditingTitle(false);
  }

  if (conversationNotFound) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <PageHeader
          title="Conversation not found"
          description="This sample route does not match a conversation in local prototype state."
          backLabel="Chat history"
          onBack={onBackToChat}
          actions={<SampleBadge>Sample route</SampleBadge>}
        />
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
          <EmptyState
            icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
            title="No conversation matches this route"
            description="The conversation may have been deleted or the link may be from an older sample set."
            action={<Button onClick={onBackToChat}>Start a new chat</Button>}
          />
        </div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-10">
          <div className="w-full max-w-[720px]">
            <div className="mb-8 text-center">
              <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)] text-[var(--tj-accent-strong)]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[var(--tj-text)] sm:text-3xl">
                What should we work on?
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--tj-text-secondary)]">
                Ask TEJAURA to research, plan, build, or review something. This is a local
                prototype; no model is connected.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                ['Research a market', 'Outline the questions and sources for a market scan.'],
                ['Draft a product plan', 'Turn a rough idea into a scoped first release.'],
                ['Review a project', 'Check a project plan for gaps and verification steps.'],
              ].map(([title, prompt]) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => {
                    onDraftChange(prompt);
                    window.requestAnimationFrame(() => {
                      autoGrow();
                      textareaRef.current?.focus();
                    });
                  }}
                  className="tj-focus rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-3 text-left transition-colors hover:border-[var(--tj-border-strong)] hover:bg-[var(--tj-surface-raised)]"
                >
                  <span className="block text-xs font-semibold text-[var(--tj-text)]">{title}</span>
                  <span className="mt-1 block text-[11px] leading-5 text-[var(--tj-text-secondary)]">
                    {prompt}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <Composer
          draft={draft}
          onDraftChange={onDraftChange}
          sending={sending}
          onSend={submit}
          onStop={onStop}
          attachment={attachment}
          onAttachment={setAttachment}
          agent={agent}
          agents={agents}
          agentMenuOpen={agentMenuOpen}
          onAgentMenu={() => setAgentMenuOpen((value) => !value)}
          onAgentMenuClose={() => setAgentMenuOpen(false)}
          onSelectAgent={(value) => {
            setAgent(value);
            setAgentMenuOpen(false);
          }}
          textareaRef={textareaRef}
          autoGrow={autoGrow}
          fileRef={fileRef}
          project={project}
          onOpenProject={onOpenProject}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-[var(--tj-border)] bg-[var(--tj-surface)] px-3 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[860px] items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="sr-only">{conversation.title}</h1>
            {editingTitle ? (
              <input
                ref={titleRef}
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                onBlur={commitTitle}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitTitle();
                  if (event.key === 'Escape') {
                    setTitleDraft(conversation.title);
                    setEditingTitle(false);
                  }
                }}
                aria-label="Conversation title"
                className="tj-focus h-9 min-w-0 flex-1 rounded-lg border border-[var(--tj-accent-border)] bg-[var(--tj-surface)] px-2 text-sm font-semibold text-[var(--tj-text)] outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                className="tj-focus min-w-0 truncate rounded-md text-left text-sm font-semibold text-[var(--tj-text)] hover:text-[var(--tj-accent-strong)]"
                title="Rename conversation"
              >
                {conversation.title}
              </button>
            )}
            <SampleBadge>Sample</SampleBadge>
            {project && (
              <button
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="tj-focus hidden max-w-[180px] items-center gap-1 truncate rounded-full border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] px-2 py-1 text-[11px] font-medium text-[var(--tj-text-secondary)] hover:bg-[var(--tj-surface-muted)] sm:inline-flex"
              >
                <FolderKanban className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{project.name}</span>
              </button>
            )}
          </div>
          <div ref={menuRef} className="relative shrink-0">
            <IconButton
              label="Conversation actions"
              onClick={() => setMenuOpen((value) => !value)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            {menuOpen && (
              <Menu
                onClose={() => setMenuOpen(false)}
                className="absolute right-0 top-11 z-30 w-44 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] p-1 shadow-[var(--tj-shadow)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setEditingTitle(true);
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
                    void navigator.clipboard?.writeText(window.location.href).then(
                      () => onToast('Prototype link copied.'),
                      () => onToast('Clipboard is unavailable in this browser.'),
                    );
                  }}
                  className="tj-focus flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy link
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onRequestDelete();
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
      </div>

      <div
        ref={messagesListRef}
        className="tj-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
        role="log"
        aria-live="polite"
        aria-label="Conversation messages"
      >
        <div className="mx-auto flex max-w-[760px] flex-col gap-5">
          {conversation.messages.map((message) => (
            <MessageItem key={message.id} message={message} onOpenAction={onOpenAction} />
          ))}
          {sending && (
            <div className="flex items-center gap-2 py-1 text-xs text-[var(--tj-text-tertiary)]" role="status">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--tj-accent)]" />
              Preparing a local sample response…
            </div>
          )}
          <div ref={messagesEndRef} aria-hidden="true" />
        </div>
      </div>

      <Composer
        draft={draft}
        onDraftChange={onDraftChange}
        sending={sending}
        onSend={submit}
        onStop={onStop}
        attachment={attachment}
        onAttachment={setAttachment}
        agent={agent}
        agents={agents}
        agentMenuOpen={agentMenuOpen}
        onAgentMenu={() => setAgentMenuOpen((value) => !value)}
        onAgentMenuClose={() => setAgentMenuOpen(false)}
        onSelectAgent={(value) => {
          setAgent(value);
          setAgentMenuOpen(false);
        }}
        textareaRef={textareaRef}
        autoGrow={autoGrow}
        fileRef={fileRef}
        project={project}
        onOpenProject={onOpenProject}
      />
    </div>
  );
}

function Composer({
  draft,
  onDraftChange,
  sending,
  onSend,
  onStop,
  attachment,
  onAttachment,
  agent,
  agents,
  agentMenuOpen,
  onAgentMenu,
  onAgentMenuClose,
  onSelectAgent,
  textareaRef,
  autoGrow,
  fileRef,
  project,
  onOpenProject,
}: {
  draft: string;
  onDraftChange: (value: string) => void;
  sending: boolean;
  onSend: () => void;
  onStop: () => void;
  attachment: string | null;
  onAttachment: (value: string | null) => void;
  agent: string;
  agents: string[];
  agentMenuOpen: boolean;
  onAgentMenu: () => void;
  onAgentMenuClose: () => void;
  onSelectAgent: (value: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  autoGrow: () => void;
  fileRef: React.RefObject<HTMLInputElement | null>;
  project?: Project;
  onOpenProject: (id: string) => void;
}) {
  const showAgentChip = agent !== 'Auto agent' || Boolean(project);

  useEffect(() => {
    if (!agentMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest('[data-agent-menu-root]')) {
        onAgentMenuClose();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [agentMenuOpen, onAgentMenuClose]);

  const agentMenu = agentMenuOpen ? (
    <Menu
      onClose={onAgentMenuClose}
      className="absolute bottom-9 left-0 z-30 w-48 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] p-1 shadow-[var(--tj-shadow)]"
    >
      {['Auto agent', ...agents].map((option) => (
        <button
          key={option}
          type="button"
          role="menuitem"
          aria-current={option === agent ? 'true' : undefined}
          onClick={() => onSelectAgent(option)}
          className={cn(
            'tj-focus flex min-h-8 w-full items-center rounded-lg px-2 text-left text-[11px] hover:bg-[var(--tj-surface-muted)]',
            option === agent ? 'text-[var(--tj-accent-strong)]' : 'text-[var(--tj-text)]',
          )}
        >
          {option}
        </button>
      ))}
    </Menu>
  ) : null;

  return (
    <div className="shrink-0 border-t border-[var(--tj-border)] bg-[var(--tj-surface)] px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2.5 sm:px-6">
      <div className="mx-auto max-w-[760px]">
        {showAgentChip && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <div className="relative" data-agent-menu-root>
              <button
                type="button"
                onClick={onAgentMenu}
                aria-haspopup="menu"
                aria-expanded={agentMenuOpen}
                className="tj-focus inline-flex min-h-7 items-center gap-1.5 rounded-full border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] px-2.5 text-[11px] font-medium text-[var(--tj-text-secondary)] hover:bg-[var(--tj-surface-muted)]"
              >
                <Bot className="h-3 w-3" aria-hidden="true" />
                {agent}
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
              </button>
              {agentMenu}
            </div>
            {project && (
              <button
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="tj-focus inline-flex min-h-7 items-center gap-1.5 rounded-full border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] px-2.5 text-[11px] font-medium text-[var(--tj-text-secondary)] hover:bg-[var(--tj-surface-muted)]"
              >
                <FolderKanban className="h-3 w-3" aria-hidden="true" />
                {project.name}
              </button>
            )}
          </div>
        )}

        {attachment && (
          <div className="mb-2 flex items-center gap-2">
            <span className="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] px-2 text-[11px] text-[var(--tj-text-secondary)]">
              <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{attachment}</span>
              <button
                type="button"
                onClick={() => onAttachment(null)}
                aria-label="Remove attachment"
                className="tj-focus inline-flex h-5 w-5 items-center justify-center rounded text-[var(--tj-text-tertiary)] hover:text-[var(--tj-text)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
            <span className="text-[11px] text-[var(--tj-text-tertiary)]">Sample attachment</span>
          </div>
        )}

        <div className="rounded-2xl border border-[var(--tj-border-strong)] bg-[var(--tj-surface-raised)] p-2 transition-colors focus-within:border-[var(--tj-accent-border)]">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => {
              onDraftChange(event.target.value);
              autoGrow();
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                onSend();
              }
            }}
            rows={1}
            placeholder="Ask TEJAURA…"
            aria-label="Message composer"
            className="tj-focus tj-scroll block max-h-44 min-h-9 w-full resize-none bg-transparent px-2 py-1.5 text-sm leading-6 text-[var(--tj-text)] outline-none placeholder:text-[var(--tj-text-tertiary)]"
          />
          <div className="flex items-center justify-between gap-1 px-1 pt-1">
            <div className="flex items-center gap-0.5">
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                aria-label="Attach a sample file"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) onAttachment(file.name);
                  event.target.value = '';
                }}
              />
              <IconButton
                label="Attach a sample file"
                size="sm"
                onClick={() => fileRef.current?.click()}
              >
                <Paperclip className="h-4 w-4" aria-hidden="true" />
              </IconButton>
              <div className="relative" data-agent-menu-root>
                <button
                  type="button"
                  onClick={onAgentMenu}
                  aria-label={`Choose a sample agent: ${agent}`}
                  aria-haspopup="menu"
                  aria-expanded={agentMenuOpen}
                  className="tj-focus inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[var(--tj-text-tertiary)] hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]"
                >
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{agent}</span>
                </button>
                {!showAgentChip && agentMenu}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className="hidden pr-1 text-[11px] text-[var(--tj-text-tertiary)] sm:block">
                Enter to send · Shift+Enter for a new line
              </span>
              {sending ? (
                <Button size="sm" variant="secondary" onClick={onStop} aria-label="Stop sample response">
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  Stop
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={onSend}
                  disabled={!draft.trim()}
                  aria-label="Send message"
                  className="tj-focus inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--tj-accent-solid)] text-white transition-colors hover:bg-[var(--tj-accent-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-[var(--tj-text-tertiary)]">
          Prototype only. Messages stay in this browser tab. Actions that change things require
          owner approval in the real control plane.
        </p>
      </div>
    </div>
  );
}
