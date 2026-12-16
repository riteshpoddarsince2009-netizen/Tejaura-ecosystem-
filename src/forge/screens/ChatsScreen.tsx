import { useMemo, useState } from 'react';
import { ArrowRight, ArrowUp, Bot, Paperclip, Plus, Search, Sparkles } from 'lucide-react';
import { CHAT_PROMPTS, CHAT_THREADS, projectById } from '../redesign-data.ts';
import type { ChatMessage, ChatThread, ProjectSummary } from '../redesign-data.ts';
import type { ScreenId } from '../types.ts';
import { Button, cn } from '../components/Ui.tsx';

interface ChatsScreenProps {
  projectId: string;
  projects: ProjectSummary[];
  onNavigate: (screen: ScreenId) => void;
  onToast: (message: string) => void;
}

const MODES = ['Ask', 'Plan', 'Build', 'Operate'] as const;

function responseFor(text: string): ChatMessage {
  const lower = text.toLowerCase();
  if (lower.includes('website') || lower.includes('homepage') || lower.includes('design')) {
    return {
      id: `local-${Date.now()}`,
      role: 'tejaura',
      body: 'I have prepared a visual construction plan. The next step is a real canvas, not a mock animation. Open the Studio to inspect and change the current implementation.',
      meta: 'Local prototype · plan only',
      plan: [
        { label: 'Create or select the project context', capability: 'Project context', status: 'ready' },
        { label: 'Open the live design canvas', capability: 'Design Systems', status: 'ready' },
        { label: 'Render desktop and mobile previews', capability: 'Visual construction', status: 'ready' },
        { label: 'Request owner approval before publishing', capability: 'Owner gate', status: 'needs-approval' },
      ],
    };
  }
  if (lower.includes('seo') || lower.includes('agent') || lower.includes('module')) {
    return {
      id: `local-${Date.now()}`,
      role: 'tejaura',
      body: 'The capability catalog has a verified SEO Strategist. It is installed but not tested on this host, so it is not operational yet. Review its permissions before enabling it for a project.',
      meta: 'Capability gap identified',
      capability: { name: 'SEO Strategist', category: 'SEO and Growth', reason: 'Technical audits, query opportunities, and content briefs', state: 'installed · not tested' },
    };
  }
  if (lower.includes('schedule') || lower.includes('weekly') || lower.includes('recurring')) {
    return {
      id: `local-${Date.now()}`,
      role: 'tejaura',
      body: 'I can prepare a schedule with an idempotency key, project scope, assigned agent, priority, and approval rule. Open Schedules & Operations to review the draft before it is activated.',
      meta: 'Schedule draft prepared locally',
      plan: [
        { label: 'Resolve project and timezone', capability: 'Scheduling', status: 'ready' },
        { label: 'Assign a verified capability', capability: 'Capability Registry', status: 'ready' },
        { label: 'Require owner approval for external effects', capability: 'Owner gate', status: 'needs-approval' },
      ],
    };
  }
  if (lower.includes('failed') || lower.includes('attention') || lower.includes('incident')) {
    return {
      id: `local-${Date.now()}`,
      role: 'tejaura',
      body: 'Northstar Studio has an open SEV2 mobile form incident. TEJAURA Website has a mobile navigation overlap and a release waiting for owner approval. Model Vault has an unknown provider compatibility check.',
      meta: 'Derived from the current sample project state',
    };
  }
  return {
    id: `local-${Date.now()}`,
    role: 'tejaura',
    body: 'I have prepared a task plan from the current project context. In the connected product, TEJAURA would assign verified capabilities, request missing modules, and execute within the granted permissions.',
    meta: 'Local prototype · no model or agent connected',
    plan: [
      { label: 'Understand the requested outcome', capability: 'Intent', status: 'ready' },
      { label: 'Check installed capabilities and project scope', capability: 'Capability Registry', status: 'ready' },
      { label: 'Prepare the plan for owner review', capability: 'Owner gate', status: 'needs-approval' },
    ],
  };
}

export function ChatsScreen({ projectId, projects, onNavigate, onToast }: ChatsScreenProps) {
  const [activeId, setActiveId] = useState(CHAT_THREADS[0]!.id);
  const [localMessages, setLocalMessages] = useState<Record<string, ChatMessage[]>>({});
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<(typeof MODES)[number]>('Plan');
  const [query, setQuery] = useState('');

  const active: ChatThread | undefined = CHAT_THREADS.find((thread) => thread.id === activeId);
  const messages = useMemo(
    () => [...(active?.messages ?? []), ...(localMessages[activeId] ?? [])],
    [active, localMessages, activeId],
  );
  const visibleThreads = CHAT_THREADS.filter((thread) => !query || thread.title.toLowerCase().includes(query.toLowerCase()));
  const contextProject = projectById(active?.projectId ?? projectId);

  function send(text = draft) {
    const value = text.trim();
    if (!value) return;
    const ownerMessage: ChatMessage = { id: `owner-${Date.now()}`, role: 'owner', body: value };
    const reply = responseFor(value);
    setLocalMessages((current) => ({ ...current, [activeId]: [...(current[activeId] ?? []), ownerMessage, reply] }));
    setDraft('');
    onToast('Local prototype only — no model or agent was called.');
  }

  function startNew() {
    setActiveId('new');
    setDraft('');
  }

  return (
    <div className="tj-chat-layout">
      <aside className="tj-chat-list" aria-label="Conversation history">
        <div className="tj-chat-list-head">
          <h2>Conversations</h2>
          <button type="button" className="tj-icon-btn" aria-label="New conversation" onClick={startNew}>
            <Plus size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="tj-search">
          <Search size={14} aria-hidden="true" />
          <input aria-label="Search conversations" placeholder="Search conversations…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="tj-chat-list-group">
          <p className="tj-index-label">Recent</p>
          {visibleThreads.map((thread) => (
            <button
              key={thread.id}
              type="button"
              className={cn('tj-chat-thread-button', thread.id === activeId && 'is-active')}
              onClick={() => setActiveId(thread.id)}
            >
              <strong>{thread.title}</strong>
              <small>{thread.projectId ? projectById(thread.projectId).name : 'No project'} · {thread.updated}</small>
            </button>
          ))}
          {activeId === 'new' && <button type="button" className="tj-chat-thread-button is-active"><strong>New conversation</strong><small>Draft · no project yet</small></button>}
        </div>
        <div className="tj-chat-list-group">
          <p className="tj-index-label">Project context</p>
          {projects.slice(0, 4).map((project) => (
            <button key={project.id} type="button" className="tj-chat-thread-button" onClick={() => onNavigate('project')}>
              <strong>{project.name}</strong>
              <small>{project.kind} · {project.status}</small>
            </button>
          ))}
        </div>
      </aside>

      <section className="tj-chat-main" aria-label="Conversation">
        <header className="tj-chat-header">
          <div>
            <h1>Chats</h1>
            <p>{active ? active.title : 'New conversation'} · {contextProject.name}</p>
          </div>
          <span className="tj-chat-context"><Bot size={13} aria-hidden="true" /> {contextProject.name}</span>
        </header>

        <div className="tj-chat-thread">
          <div className="tj-chat-inner">
            {messages.length === 0 ? (
              <div className="tj-chat-empty">
                <p className="tj-kicker">Owner workspace</p>
                <h2>What should we build?</h2>
                <p>Describe the outcome. TEJAURA will identify the project context, prepare a plan, and use verified capabilities within your permissions.</p>
                <div className="tj-prompt-list">
                  {CHAT_PROMPTS.map((prompt) => (
                    <button key={prompt} type="button" className="tj-prompt-button" onClick={() => send(prompt)}>
                      <span>{prompt}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <div key={message.id} className={cn('tj-chat-message', message.role === 'owner' && 'is-owner')}>
                  <span className="tj-chat-avatar" aria-hidden="true">{message.role === 'owner' ? 'RP' : 'T'}</span>
                  <div className="tj-chat-bubble">
                    <p>{message.body}</p>
                    {message.plan && (
                      <div className="tj-chat-plan">
                        {message.plan.map((step, index) => (
                          <div className="tj-chat-plan-step" key={step.label}>
                            <span className="index">{String(index + 1).padStart(2, '0')}</span>
                            <div>
                              <strong>{step.label}</strong>
                              <small>{step.capability} · {step.status.replace('-', ' ')}</small>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {message.capability && (
                      <div className="tj-chat-capability">
                        <strong>{message.capability.name}</strong>
                        <small>{message.capability.category} · {message.capability.state}</small>
                        <small>{message.capability.reason}</small>
                        <div className="tj-inline-actions" style={{ marginTop: 10 }}>
                          <Button variant="quiet" onClick={() => onNavigate('modules')}>Open Module Center</Button>
                        </div>
                      </div>
                    )}
                    {message.role === 'tejaura' && message.plan && message.plan.some((step) => step.capability === 'Visual construction') && (
                      <div className="tj-inline-actions" style={{ marginTop: 10 }}>
                        <Button variant="primary" onClick={() => onNavigate('studio')}>Open live canvas</Button>
                        <Button onClick={() => onNavigate('projects')}>Open project</Button>
                      </div>
                    )}
                    {message.meta && <small>{message.meta}</small>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="tj-chat-composer">
          <form className="tj-chat-composer-inner" onSubmit={(event) => { event.preventDefault(); send(); }}>
            <textarea
              aria-label="Message composer"
              placeholder="Describe what needs to happen…"
              rows={2}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  send();
                }
              }}
            />
            <div className="tj-chat-composer-bottom">
              <div className="tj-chat-mode" aria-label="Conversation mode">
                {MODES.map((item) => (
                  <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)}>{item}</button>
                ))}
              </div>
              <div className="tj-inline-actions">
                <span className="tj-tag">{contextProject.name}</span>
                <span className="tj-tag">{mode}</span>
                <button type="button" className="tj-quiet-btn" aria-label="Attach file" onClick={() => onToast('Attachments are not connected in this visual prototype.')}>
                  <Paperclip size={14} aria-hidden="true" />
                </button>
                <button className="tj-chat-send" type="submit" aria-label="Send message" disabled={!draft.trim()}>
                  <ArrowUp size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>
          <p className="tj-chat-boundary"><Sparkles size={11} aria-hidden="true" /> Local visual prototype. No model, agent, approval, or audit service is connected.</p>
        </div>
      </section>
    </div>
  );
}
