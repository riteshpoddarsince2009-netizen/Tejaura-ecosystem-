import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, Plus, Send, Square } from 'lucide-react';
import { controlPlaneApi, createIdempotencyKey } from '../api/client.ts';
import type {
  ConversationItem,
  ConversationMessageItem,
} from '../types/controlPlane.ts';
import { formatTimestamp } from './formatters.ts';

export function ConversationsView() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<EventSource | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const activeIdRef = useRef<string | null>(null);

  const loadConversations = useCallback(async () => {
    setLoading(true);
    try {
      const result = await controlPlaneApi.listConversations({ limit: 50 });
      setConversations(result.conversations);
      setActiveId((current) => current ?? result.conversations[0]?.conversation_id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
    return () => streamRef.current?.close();
  }, [loadConversations]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setMessages([]);
    void controlPlaneApi
      .listConversationMessages(activeId, { limit: 100 })
      .then((result) => {
        if (cancelled) return;
        setMessages(result.messages);
        const pending = result.messages.filter(
          (message) =>
            message.role === 'assistant' &&
            (message.status === 'pending' || message.status === 'streaming'),
        ).at(-1);
        if (pending) attachStream(pending.message_id);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load messages.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function attachStream(messageId: string) {
    streamRef.current?.close();
    setStreamingId(messageId);
    const source = controlPlaneApi.openConversationStream(messageId, {
      onEvent: (event) => {
        setMessages((current) =>
          current.map((message) => {
            if (message.message_id !== messageId) return message;
            if (event.event_type === 'message.delta') {
              const delta = typeof event.data.delta === 'string' ? event.data.delta : '';
              return { ...message, content: message.content + delta, status: 'streaming' };
            }
            if (event.event_type === 'message.done') {
              return {
                ...message,
                content:
                  typeof event.data.content === 'string'
                    ? event.data.content
                    : message.content,
                status: 'complete',
              };
            }
            if (event.event_type === 'message.error') {
              return {
                ...message,
                status: 'failed',
                error_code: typeof event.data.code === 'string' ? event.data.code : null,
                error_message:
                  typeof event.data.message === 'string' ? event.data.message : null,
              };
            }
            if (event.event_type === 'message.stopped') {
              return { ...message, status: 'stopped' };
            }
            return message;
          }),
        );
      },
      onEnd: () => {
        if (streamRef.current !== source) return;
        setStreamingId(null);
        streamRef.current = null;
        void loadConversations();
        if (activeId && activeIdRef.current === activeId) {
          void controlPlaneApi
            .listConversationMessages(activeId, { limit: 100 })
            .then((result) => {
              if (activeIdRef.current === activeId) setMessages(result.messages);
            })
            .catch(() => {});
        }
      },
      onError: () => {
        if (streamRef.current !== source) return;
        setStreamingId(null);
        streamRef.current = null;
      },
    });
    streamRef.current = source;
  }

  async function createConversation() {
    setBusy(true);
    setError(null);
    try {
      const result = await controlPlaneApi.createConversation(
        { title: 'New conversation' },
        createIdempotencyKey('conv'),
      );
      streamRef.current?.close();
      streamRef.current = null;
      setStreamingId(null);
      setConversations((current) => [result.conversation, ...current]);
      activeIdRef.current = result.conversation.conversation_id;
      setActiveId(result.conversation.conversation_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create a conversation.');
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage() {
    const content = draft.trim();
    if (!content || !activeId || busy || streamingId) return;
    setBusy(true);
    setError(null);
    try {
      const result = await controlPlaneApi.appendConversationMessage(
        activeId,
        { content, client_message_id: createIdempotencyKey('client') },
        createIdempotencyKey('message'),
      );
      setDraft('');
      if (activeIdRef.current !== activeId) return;
      setMessages((current) => [
        ...current,
        result.user_message,
        result.assistant_message,
      ]);
      attachStream(result.assistant_message.message_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send the message.');
    } finally {
      setBusy(false);
    }
  }

  async function stopGeneration() {
    if (!streamingId) return;
    try {
      await controlPlaneApi.stopConversationMessage(streamingId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to stop generation.');
    }
  }

  const active = conversations.find((entry) => entry.conversation_id === activeId) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-50">Conversations</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Owner-governed conversations with local models. Messages and generation state persist
          across refreshes and process restarts.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="rounded-xl border border-slate-800 bg-[#0B1120] p-3 space-y-2 max-h-[70vh] overflow-y-auto">
          <button
            type="button"
            onClick={() => void createConversation()}
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New conversation
          </button>

          {loading && conversations.length === 0 ? (
            <div className="h-24 rounded-lg border border-slate-800 animate-pulse" />
          ) : conversations.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-slate-400">
              No conversations yet.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {conversations.map((conversation) => (
                <li key={conversation.conversation_id}>
                  <button
                    type="button"
                    onClick={() => {
                      streamRef.current?.close();
                      streamRef.current = null;
                      setStreamingId(null);
                      activeIdRef.current = conversation.conversation_id;
                      setActiveId(conversation.conversation_id);
                    }}
                    className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                      conversation.conversation_id === activeId
                        ? 'border-cyan-500/40 bg-cyan-500/10'
                        : 'border-transparent hover:border-slate-700 hover:bg-slate-900/60'
                    }`}
                  >
                    <span className="block truncate text-xs font-medium text-slate-100">
                      {conversation.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500 tabular-nums">
                      {conversation.message_count} messages · {formatTimestamp(conversation.updated_at)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="rounded-xl border border-slate-800 bg-[#0B1120] flex flex-col min-h-[55vh] max-h-[70vh]">
          <header className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-slate-100">
                {active?.title ?? 'Select a conversation'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {active ? `Owner-scoped · v${active.version}` : 'No conversation selected'}
              </p>
            </div>
            {streamingId && (
              <button
                type="button"
                onClick={() => void stopGeneration()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                <Square className="h-3 w-3" aria-hidden="true" />
                Stop
              </button>
            )}
          </header>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {!active ? (
              <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-slate-500">
                <MessageSquare className="h-6 w-6" aria-hidden="true" />
                <p className="text-xs">Create or select a conversation to begin.</p>
              </div>
            ) : messages.length === 0 ? (
              <p className="text-xs text-slate-500">No messages yet.</p>
            ) : (
              messages.map((message) => (
                <div
                  key={message.message_id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words ${
                      message.role === 'user'
                        ? 'bg-cyan-500/15 text-cyan-50 border border-cyan-500/25'
                        : 'bg-slate-900/80 text-slate-100 border border-slate-800'
                    }`}
                  >
                    {message.content ||
                      (message.status === 'pending' || message.status === 'streaming'
                        ? 'Thinking…'
                        : '')}
                    {message.status === 'failed' && (
                      <span className="mt-1 block text-[11px] text-rose-300">
                        {message.error_code ?? 'Generation failed'}
                        {message.error_message ? `: ${message.error_message}` : ''}
                      </span>
                    )}
                    {message.status === 'stopped' && (
                      <span className="mt-1 block text-[11px] text-amber-300">Stopped by owner.</span>
                    )}
                    {message.role === 'assistant' && message.model_id && (
                      <span className="mt-1 block text-[10px] text-slate-500 font-mono">
                        {message.model_id}
                        {message.runtime_type ? ` · ${message.runtime_type}` : ''}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <form
            className="border-t border-slate-800 p-3 flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage();
            }}
          >
            <label className="sr-only" htmlFor="conversation-draft">
              Message
            </label>
            <textarea
              id="conversation-draft"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage();
                }
              }}
              rows={2}
              disabled={!active || busy}
              placeholder={active ? 'Ask the local model…' : 'Select a conversation first'}
              className="flex-1 resize-none rounded-lg border border-slate-800 bg-[#050A17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!active || busy || Boolean(streamingId) || draft.trim().length === 0}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
