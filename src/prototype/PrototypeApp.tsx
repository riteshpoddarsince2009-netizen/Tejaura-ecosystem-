import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckSquare, ShieldCheck } from 'lucide-react';
import {
  SAMPLE_AGENTS,
  SAMPLE_APPROVALS,
  SAMPLE_CONVERSATIONS,
  SAMPLE_MODELS,
  SAMPLE_PROJECTS,
  SAMPLE_VAULT_ITEMS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
} from './data.ts';
import type {
  ActionCard,
  Agent,
  Approval,
  Conversation,
  Project,
  Theme,
} from './types.ts';
import { useHashRoute } from './useHashRoute.ts';
import { Button, Modal, SampleBadge, Toast } from './components/Ui.tsx';
import { Shell } from './components/Shell.tsx';
import { ChatScreen } from './screens/ChatScreen.tsx';
import { ProjectsScreen } from './screens/ProjectsScreen.tsx';
import { AgentsScreen } from './screens/AgentsScreen.tsx';
import { ApprovalsScreen } from './screens/ApprovalsScreen.tsx';
import { SettingsScreen } from './screens/SettingsScreen.tsx';
import { VaultScreen } from './screens/VaultScreen.tsx';

const OWNER_NAME = 'Owner';
const SAMPLE_RESPONSE =
  'Sample response — no model is connected. This prototype stores your message locally and returns a fixed reply so you can inspect the chat layout. In production, TEJAURA would route the request through its governed model and approval path.';

interface SampleDetail {
  title: string;
  description: string;
  meta: string;
  kind: string;
}

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

function titleFromText(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  return clean.length > 56 ? `${clean.slice(0, 53).trimEnd()}…` : clean;
}

function cloneConversations(): Conversation[] {
  return structuredClone(SAMPLE_CONVERSATIONS);
}

export default function PrototypeApp() {
  const [route, navigate] = useHashRoute();
  const [theme, setTheme] = useState<Theme>('dark');
  const [conversations, setConversations] = useState<Conversation[]>(cloneConversations);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sendingIds, setSendingIds] = useState<string[]>([]);
  const [projectSearch, setProjectSearch] = useState('');
  const [projectType, setProjectType] = useState('All types');
  const [projectStatus, setProjectStatus] = useState('All statuses');
  const [compactMode, setCompactMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [sampleDetail, setSampleDetail] = useState<SampleDetail | null>(null);
  const timersRef = useRef<Map<string, number>>(new Map());
  const hasInteractedRef = useRef(false);

  const activeConversation =
    route.name === 'chat' && route.id
      ? conversations.find((conversation) => conversation.id === route.id)
      : undefined;
  const activeProject = activeConversation?.projectId
    ? SAMPLE_PROJECTS.find((project) => project.id === activeConversation.projectId)
    : undefined;
  const selectedProject =
    route.name === 'projects' && route.id
      ? SAMPLE_PROJECTS.find((project) => project.id === route.id)
      : undefined;
  const selectedAgent =
    route.name === 'agents' && route.id
      ? SAMPLE_AGENTS.find((agent) => agent.id === route.id)
      : undefined;
  const draftKey = route.name === 'chat' ? route.id ?? 'new' : 'new';
  const draft = drafts[draftKey] ?? '';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = compactMode ? 'compact' : 'comfortable';
    document.documentElement.dataset.reducedMotion = reducedMotion ? 'true' : 'false';
  }, [theme, compactMode, reducedMotion]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const markInteracted = () => {
      hasInteractedRef.current = true;
    };
    window.addEventListener('pointerdown', markInteracted, { once: true, capture: true });
    window.addEventListener('keydown', markInteracted, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', markInteracted, { capture: true });
      window.removeEventListener('keydown', markInteracted, { capture: true });
    };
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  function showToast(message: string, actionLabel?: string, onAction?: () => void) {
    setToast({ message, actionLabel, onAction });
  }

  function setDraft(value: string) {
    setDrafts((current) => ({ ...current, [draftKey]: value }));
  }

  function openConversation(id: string) {
    navigate(`/chat/${id}`);
  }

  function renameConversation(id: string, title: string) {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === id
          ? { ...conversation, title, updatedLabel: 'Sample · just now' }
          : conversation,
      ),
    );
    showToast('Sample conversation renamed.');
  }

  function archiveConversation(id: string) {
    const target = conversations.find((conversation) => conversation.id === id);
    if (!target) return;
    const nextArchived = !target.archived;
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === id
          ? {
              ...conversation,
              archived: nextArchived,
              updatedLabel: nextArchived ? 'Sample · archived' : 'Sample · just now',
            }
          : conversation,
      ),
    );
    if (nextArchived && activeConversation?.id === id) {
      navigate('/chat');
    }
    showToast(
      nextArchived ? 'Sample conversation archived.' : 'Sample conversation restored.',
      'Undo',
      () => {
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === id
              ? {
                  ...conversation,
                  archived: target.archived,
                  updatedLabel: target.updatedLabel,
                }
              : conversation,
          ),
        );
        setToast(null);
      },
    );
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const timer = timersRef.current.get(id);
    if (timer) window.clearTimeout(timer);
    timersRef.current.delete(id);
    setSendingIds((current) => current.filter((sending) => sending !== id));
    setConversations((current) => current.filter((conversation) => conversation.id !== id));
    setDeleteTarget(null);
    if (activeConversation?.id === id) navigate('/chat');
    showToast('Sample conversation deleted.');
  }

  function sendMessage(text: string, attachment?: string) {
    const now = Date.now();
    const conversationId = activeConversation?.id ?? `conv-local-${now}`;
    const userMessage = {
      id: `m-user-${now}`,
      role: 'user' as const,
      text,
      time: 'Now',
      attachment,
    };

    if (activeConversation) {
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                updatedLabel: 'Sample · just now',
                messages: [...conversation.messages, userMessage],
              }
            : conversation,
        ),
      );
    } else {
      const created: Conversation = {
        id: conversationId,
        title: titleFromText(text) || 'New sample conversation',
        group: 'Today',
        updatedLabel: 'Sample · just now',
        messages: [userMessage],
      };
      setConversations((current) => [created, ...current]);
      navigate(`/chat/${conversationId}`);
    }

    setSendingIds((current) =>
      current.includes(conversationId) ? current : [...current, conversationId],
    );
    const timers = timersRef.current;
    const existingTimer = timers.get(conversationId);
    if (existingTimer) window.clearTimeout(existingTimer);
    const timer = window.setTimeout(() => {
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                updatedLabel: 'Sample · just now',
                messages: [
                  ...conversation.messages,
                  {
                    id: `m-assistant-${Date.now()}`,
                    role: 'assistant',
                    text: SAMPLE_RESPONSE,
                    time: 'Now',
                    sample: true,
                  },
                ],
              }
            : conversation,
        ),
      );
      timers.delete(conversationId);
      setSendingIds((current) => current.filter((id) => id !== conversationId));
    }, 700);
    timers.set(conversationId, timer);
  }

  function stopResponse(conversationId?: string) {
    const id = conversationId ?? sendingIds[0];
    if (!id) return;
    const timer = timersRef.current.get(id);
    if (timer) window.clearTimeout(timer);
    timersRef.current.delete(id);
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === id
          ? {
              ...conversation,
              messages: [
                ...conversation.messages,
                {
                  id: `m-system-${Date.now()}`,
                  role: 'system',
                  text: 'Sample response stopped.',
                  time: 'Now',
                },
              ],
            }
          : conversation,
      ),
    );
    setSendingIds((current) => current.filter((sending) => sending !== id));
    showToast('Sample response stopped.');
  }

  function startProjectConversation(project: Project) {
    const id = `conv-project-${Date.now()}`;
    const created: Conversation = {
      id,
      title: `Explore ${project.name}`,
      projectId: project.id,
      group: 'Today',
      updatedLabel: 'Sample · just now',
      messages: [
        {
          id: `m-project-${Date.now()}`,
          role: 'user',
          text: `Help me think through the next useful step for ${project.name}. This is a sample project conversation.`,
          time: 'Now',
        },
      ],
    };
    setConversations((current) => [created, ...current]);
    navigate(`/chat/${id}`);
    showToast('Sample project conversation created.');
  }

  function startAgentConversation(agent: Agent) {
    const id = `conv-agent-${Date.now()}`;
    const created: Conversation = {
      id,
      title: `Ask ${agent.name}`,
      agentName: agent.name,
      group: 'Today',
      updatedLabel: 'Sample · just now',
      messages: [
        {
          id: `m-agent-${Date.now()}`,
          role: 'user',
          text: `What would ${agent.name} help me clarify first? This is a sample agent conversation.`,
          time: 'Now',
        },
      ],
    };
    setConversations((current) => [created, ...current]);
    navigate(`/chat/${id}`);
    showToast('Sample agent conversation created.');
  }

  function resetPrototype() {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
    setSendingIds([]);
    setConversations(cloneConversations());
    setDrafts({});
    setSearch('');
    setShowArchived(false);
    setProjectSearch('');
    setProjectType('All types');
    setProjectStatus('All statuses');
    navigate('/chat');
    showToast('Sample data reset.');
  }

  function openAction(action: ActionCard) {
    setSampleDetail({
      title: action.title,
      description: action.description,
      meta: action.meta,
      kind: action.kind === 'mission' ? 'Mission draft' : action.kind === 'approval' ? 'Approval request' : 'Source detail',
    });
  }

  function openApproval(approval: Approval) {
    setSampleDetail({
      title: approval.title,
      description: approval.description,
      meta: approval.meta,
      kind: 'Sample approval',
    });
  }

  const routeName = useMemo(() => {
    if (route.name === 'chat') return activeConversation?.title ?? 'Chat';
    if (route.name === 'projects') return selectedProject?.name ?? 'Project History';
    if (route.name === 'agents') return selectedAgent?.name ?? 'AI & Agents';
    if (route.name === 'approvals') return 'Approvals';
    if (route.name === 'vault') return 'Secret Vault';
    return 'Settings';
  }, [route.name, activeConversation?.title, selectedProject?.name, selectedAgent?.name]);

  const routeKey =
    route.name === 'chat' || route.name === 'projects' || route.name === 'agents'
      ? `${route.name}:${route.id ?? ''}:${route.name === 'agents' ? route.tab ?? 'agents' : ''}`
      : route.name;

  return (
    <>
      <Shell
        routeName={routeName}
        routeKey={routeKey}
        navigate={navigate}
        conversations={conversations}
        activeConversationId={activeConversation?.id}
        search={search}
        onSearchChange={setSearch}
        showArchived={showArchived}
        onToggleArchived={() => setShowArchived((value) => !value)}
        onNewChat={() => navigate('/chat')}
        onOpenConversation={openConversation}
        onRenameConversation={renameConversation}
        onArchiveConversation={archiveConversation}
        onRequestDeleteConversation={setDeleteTarget}
        theme={theme}
        onToggleTheme={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
        ownerName={OWNER_NAME}
        pendingApprovals={SAMPLE_APPROVALS.length}
        onSignOut={() => showToast('Prototype only — sign-out is not connected.')}
      >
        {route.name === 'chat' && (
          <ChatScreen
            conversation={activeConversation}
            conversationNotFound={Boolean(route.id && !activeConversation)}
            project={activeProject}
            agents={SAMPLE_AGENTS.map((agent) => agent.name)}
            draft={draft}
            onDraftChange={setDraft}
            sending={Boolean(activeConversation && sendingIds.includes(activeConversation.id))}
            onSend={sendMessage}
            onStop={() => stopResponse(activeConversation?.id)}
            onOpenProject={(id) => navigate(`/projects/${id}`)}
            onRename={(title) => {
              if (activeConversation) renameConversation(activeConversation.id, title);
            }}
            onArchive={() => {
              if (activeConversation) archiveConversation(activeConversation.id);
            }}
            onRequestDelete={() => {
              if (activeConversation) setDeleteTarget(activeConversation);
            }}
            onOpenAction={openAction}
            onToast={showToast}
            onBackToChat={() => navigate('/chat')}
            autoFocusComposer={hasInteractedRef.current}
          />
        )}

        {route.name === 'projects' && (
          <ProjectsScreen
            projects={SAMPLE_PROJECTS}
            search={projectSearch}
            onSearchChange={setProjectSearch}
            typeFilter={projectType}
            onTypeFilterChange={setProjectType}
            types={PROJECT_TYPES}
            statusFilter={projectStatus}
            onStatusFilterChange={setProjectStatus}
            statuses={PROJECT_STATUSES}
            selectedProject={selectedProject}
            projectNotFound={Boolean(route.id && !selectedProject)}
            onOpenProject={(id) => navigate(`/projects/${id}`)}
            onOpenApprovals={() => navigate('/approvals')}
            onBack={() => navigate('/projects')}
            onStartConversation={startProjectConversation}
          />
        )}

        {route.name === 'agents' && (
          <AgentsScreen
            agents={SAMPLE_AGENTS}
            models={SAMPLE_MODELS}
            selectedAgent={selectedAgent}
            agentNotFound={Boolean(route.id && !selectedAgent)}
            tab={route.tab ?? 'agents'}
            onTabChange={(tab) => navigate(tab === 'models' ? '/agents?tab=models' : '/agents')}
            onOpenAgent={(id) => navigate(`/agents/${id}`)}
            onBack={() => navigate('/agents')}
            onStartConversation={startAgentConversation}
          />
        )}

        {route.name === 'approvals' && (
          <ApprovalsScreen approvals={SAMPLE_APPROVALS} onOpenApproval={openApproval} />
        )}

        {route.name === 'settings' && (
          <SettingsScreen
            ownerName={OWNER_NAME}
            theme={theme}
            compactMode={compactMode}
            reducedMotion={reducedMotion}
            onThemeChange={setTheme}
            onCompactModeChange={setCompactMode}
            onReducedMotionChange={setReducedMotion}
            onOpenVault={() => navigate('/vault')}
            onResetPrototype={resetPrototype}
            onSignOut={() => showToast('Prototype only — sign-out is not connected.')}
          />
        )}

        {route.name === 'vault' && (
          <VaultScreen items={SAMPLE_VAULT_ITEMS} onBack={() => navigate('/settings')} />
        )}
      </Shell>

      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          onDismiss={() => setToast(null)}
        />
      )}

      {deleteTarget && (
        <Modal
          title="Delete this sample conversation?"
          description="This removes the conversation from the local prototype state. It cannot be undone."
          dismissible={false}
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <Button variant="secondary" data-autofocus onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={confirmDelete}>
                Delete sample
              </Button>
            </>
          }
        >
          <div className="rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] px-3 py-2 text-xs text-[var(--tj-text-secondary)]">
            {deleteTarget.title}
          </div>
        </Modal>
      )}

      {sampleDetail && (
        <Modal
          title={sampleDetail.title}
          description={sampleDetail.description}
          onClose={() => setSampleDetail(null)}
          footer={
            <Button variant="secondary" onClick={() => setSampleDetail(null)}>
              Close
            </Button>
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            <SampleBadge>{sampleDetail.kind}</SampleBadge>
            <span className="text-[11px] text-[var(--tj-text-tertiary)]">{sampleDetail.meta}</span>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-3 text-xs leading-5 text-[var(--tj-text-secondary)]">
            <CheckSquare className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              This is a static prototype detail. No action, approval, source fetch, or mission was
              created. Use the production control plane for real owner decisions.
            </span>
          </div>
        </Modal>
      )}

      <span className="sr-only" aria-live="polite">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        {routeName}
      </span>
    </>
  );
}
