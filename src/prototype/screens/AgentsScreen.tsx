import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Cpu,
  MessageSquarePlus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { Agent, Model } from '../types.ts';
import { Badge, Button, EmptyState, SampleBadge } from '../components/Ui.tsx';
import { PageHeader } from '../components/Shell.tsx';

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

interface AgentsScreenProps {
  agents: Agent[];
  models: Model[];
  selectedAgent?: Agent;
  agentNotFound?: boolean;
  tab: 'agents' | 'models';
  onTabChange: (tab: 'agents' | 'models') => void;
  onOpenAgent: (id: string) => void;
  onBack: () => void;
  onStartConversation: (agent: Agent) => void;
}

function healthTone(health: Agent['health']): BadgeTone {
  if (health === 'Healthy') return 'success';
  if (health === 'Degraded') return 'warning';
  return 'neutral';
}

function taskTone(status: Agent['assignedTasks'][number]['status']): BadgeTone {
  if (status === 'Complete') return 'success';
  if (status === 'Waiting for approval') return 'warning';
  if (status === 'Running') return 'accent';
  return 'neutral';
}

export function AgentsScreen({
  agents,
  models,
  selectedAgent,
  agentNotFound = false,
  tab,
  onTabChange,
  onOpenAgent,
  onBack,
  onStartConversation,
}: AgentsScreenProps) {
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const tabRefs = useRef<Record<'agents' | 'models', HTMLButtonElement | null>>({
    agents: null,
    models: null,
  });

  function handleTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, current: 'agents' | 'models') {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === 'Home' ? 'agents' : event.key === 'End' ? 'models' : current === 'agents' ? 'models' : 'agents';
    onTabChange(next);
  }

  const previousTab = useRef(tab);
  useEffect(() => {
    if (previousTab.current === tab) return;
    previousTab.current = tab;
    const frame = window.requestAnimationFrame(() => tabRefs.current[tab]?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [tab]);

  if (agentNotFound) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <PageHeader
          title="Agent not found"
          description="This sample route does not match an agent record."
          backLabel="AI & Agents"
          onBack={onBack}
          actions={<SampleBadge>Sample route</SampleBadge>}
        />
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
          <EmptyState
            icon={<Bot className="h-5 w-5" aria-hidden="true" />}
            title="No agent matches this route"
            description="The prototype only includes six sample agent roles. Return to AI & Agents to choose one."
            action={<Button onClick={onBack}>Back to AI &amp; Agents</Button>}
          />
        </div>
      </div>
    );
  }

  if (selectedAgent) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <PageHeader
          title={selectedAgent.name}
          description={selectedAgent.description}
          backLabel="AI & Agents"
          onBack={onBack}
          actions={
            <>
              <SampleBadge>Sample agent</SampleBadge>
              <Button variant="primary" onClick={() => onStartConversation(selectedAgent)}>
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                Start sample chat
              </Button>
            </>
          }
        />
        <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
          <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{selectedAgent.department}</Badge>
              <Badge tone="neutral">Autonomy {selectedAgent.autonomy}</Badge>
              <Badge tone={healthTone(selectedAgent.health)}>Sample · {selectedAgent.health}</Badge>
              <SampleBadge>Sample status</SampleBadge>
            </div>
            <p className="mt-4 text-sm leading-6 text-[var(--tj-text-secondary)]">
              {selectedAgent.description}
            </p>
            <dl className="mt-6 grid gap-4 border-t border-[var(--tj-border)] pt-5 sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Role
                </dt>
                <dd className="mt-1 text-sm text-[var(--tj-text)]">{selectedAgent.role}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Status
                </dt>
                <dd className="mt-1 text-sm text-[var(--tj-text)]">{selectedAgent.status}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Current sample task
                </dt>
                <dd className="mt-1 text-sm text-[var(--tj-text)]">{selectedAgent.currentTask}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Capability labels
                </dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {selectedAgent.capabilities.map((capability) => (
                    <Badge key={capability} tone="neutral">
                      <span className="normal-case tracking-normal">{capability}</span>
                    </Badge>
                  ))}
                </dd>
              </div>
            </dl>
          </section>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">Assigned tasks</h2>
                <SampleBadge>Sample</SampleBadge>
              </div>
              <ul className="mt-4 divide-y divide-[var(--tj-border)]">
                {selectedAgent.assignedTasks.map((task) => (
                  <li key={task.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[var(--tj-text)]">{task.title}</p>
                      <Badge tone={taskTone(task.status)}>{task.status}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
                      {task.project} · {task.updatedLabel}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">
                  Permitted capabilities
                </h2>
                <SampleBadge>Sample policy</SampleBadge>
              </div>
              <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                These labels describe the intended boundary. No permission is enforced by this
                prototype.
              </p>
              <ul className="mt-4 space-y-3">
                {selectedAgent.permittedCapabilities.map((capability) => (
                  <li key={capability} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tj-success)]" aria-hidden="true" />
                    <span className="text-xs leading-5 text-[var(--tj-text)]">{capability}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-[var(--tj-border)] pt-3 text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
                An agent cannot approve its own sensitive action. Owner approval remains the
                authority in production.
              </p>
            </section>
          </div>

          <div className="mt-4 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-4">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tj-text-tertiary)]" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-[var(--tj-text)]">Prototype agent detail</p>
                <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                  No agent process is running. This page shows how role, autonomy, health, assigned
                  tasks, and permitted capabilities can be presented without claiming live activity.
                  Real agent permissions remain in the production control plane.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <Button variant="ghost" onClick={onBack}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to AI &amp; Agents
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const departments = ['All', ...new Set(agents.map((agent) => agent.department))];
  const filteredAgents =
    departmentFilter === 'All'
      ? agents
      : agents.filter((agent) => agent.department === departmentFilter);
  const activeTasks = agents
    .flatMap((agent) =>
      agent.assignedTasks
        .filter((task) => task.status === 'Running' || task.status === 'Waiting for approval')
        .map((task) => ({ ...task, agent: agent.name })),
    )
    .slice(0, 3);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageHeader
        title="AI & Agents"
        description="A sample roster of agent roles and model categories. Nothing here is live or connected."
        actions={<SampleBadge>Sample data</SampleBadge>}
      />
      <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="inline-flex rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-1" role="tablist" aria-label="AI and agents views">
          <button
            ref={(node) => {
              tabRefs.current.agents = node;
            }}
            type="button"
            role="tab"
            id="agents-tab"
            aria-selected={tab === 'agents'}
            aria-controls="agents-tabpanel"
            tabIndex={tab === 'agents' ? 0 : -1}
            onClick={() => onTabChange('agents')}
            onKeyDown={(event) => handleTabKeyDown(event, 'agents')}
            className={`tj-focus min-h-9 rounded-lg px-4 text-xs font-medium transition-colors ${
              tab === 'agents'
                ? 'bg-[var(--tj-surface)] text-[var(--tj-text)] shadow-sm'
                : 'text-[var(--tj-text-secondary)] hover:text-[var(--tj-text)]'
            }`}
          >
            Agents
          </button>
          <button
            ref={(node) => {
              tabRefs.current.models = node;
            }}
            type="button"
            role="tab"
            id="models-tab"
            aria-selected={tab === 'models'}
            aria-controls="agents-tabpanel"
            tabIndex={tab === 'models' ? 0 : -1}
            onClick={() => onTabChange('models')}
            onKeyDown={(event) => handleTabKeyDown(event, 'models')}
            className={`tj-focus min-h-9 rounded-lg px-4 text-xs font-medium transition-colors ${
              tab === 'models'
                ? 'bg-[var(--tj-surface)] text-[var(--tj-text)] shadow-sm'
                : 'text-[var(--tj-text-secondary)] hover:text-[var(--tj-text)]'
            }`}
          >
            Models
          </button>
        </div>

        <div
          id="agents-tabpanel"
          role="tabpanel"
          aria-labelledby={tab === 'agents' ? 'agents-tab' : 'models-tab'}
          tabIndex={0}
          className="tj-focus rounded-xl"
        >
          {tab === 'agents' ? (
            <div className="mt-4">
              {activeTasks.length > 0 && (
                <section className="mb-4 rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Activity className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-[var(--tj-text)]">Active sample work</h2>
                    <SampleBadge>No live runs</SampleBadge>
                  </div>
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activeTasks.map((task) => (
                      <li key={task.id} className="min-w-0 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface)] px-3 py-2.5">
                        <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-2">
                          <p className="min-w-0 text-xs font-medium leading-5 text-[var(--tj-text)] sm:flex-1">
                            {task.agent} · {task.title}
                          </p>
                          <Badge tone={taskTone(task.status)}>{task.status}</Badge>
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--tj-text-tertiary)]">
                          {task.project} · {task.updatedLabel}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Agent departments">
                {departments.map((department) => (
                  <button
                    key={department}
                    type="button"
                    aria-pressed={departmentFilter === department}
                    onClick={() => setDepartmentFilter(department)}
                    className={`tj-focus rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      departmentFilter === department
                        ? 'border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)] text-[var(--tj-accent-strong)]'
                        : 'border-[var(--tj-border)] bg-[var(--tj-surface-muted)] text-[var(--tj-text-secondary)] hover:text-[var(--tj-text)]'
                    }`}
                  >
                    {department}
                  </button>
                ))}
              </div>
              <div className="overflow-hidden rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)]">
                <ul className="divide-y divide-[var(--tj-border)]">
                  {filteredAgents.map((agent) => (
                    <li key={agent.id}>
                      <button
                        type="button"
                        onClick={() => onOpenAgent(agent.id)}
                        className="tj-focus group flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-[var(--tj-surface-muted)] sm:px-5"
                      >
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] text-[var(--tj-text-secondary)]">
                          <Bot className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-[var(--tj-text)]">
                              {agent.name}
                            </span>
                            <Badge tone="accent">{agent.department}</Badge>
                            <Badge tone="neutral">Autonomy {agent.autonomy}</Badge>
                            <Badge tone={healthTone(agent.health)}>Sample · {agent.health}</Badge>
                            <SampleBadge>Sample status</SampleBadge>
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-[var(--tj-text-secondary)]">
                            {agent.role}
                          </span>
                          <span className="mt-1 block text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
                            {agent.currentTask} · {agent.assignedTasks.length} sample task(s)
                          </span>
                        </span>
                        <span className="mt-1 hidden shrink-0 text-xs font-medium text-[var(--tj-text-tertiary)] group-hover:text-[var(--tj-text)] sm:block">
                          Open →
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              {filteredAgents.length === 0 && (
                <EmptyState
                  icon={<Bot className="h-5 w-5" aria-hidden="true" />}
                  title="No sample agents in this category"
                  description="Choose another department or show all sample agents."
                  action={
                    <Button variant="secondary" onClick={() => setDepartmentFilter('All')}>
                      Show all agents
                    </Button>
                  }
                />
              )}
            </div>
          ) : (
            <div className="mt-4">
              <div className="mb-3 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-3">
                <p className="text-xs leading-5 text-[var(--tj-text-secondary)]">
                  Models are runtime categories. Agents are roles that can use a model under an
                  owner-approved scope. This prototype connects neither.
                </p>
              </div>
              <div className="overflow-hidden rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)]">
                <ul className="divide-y divide-[var(--tj-border)]">
                  {models.map((model) => (
                    <li key={model.id} className="flex items-start gap-3 px-4 py-4 sm:px-5">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] text-[var(--tj-text-secondary)]">
                        <Cpu className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--tj-text)]">
                            {model.name}
                          </span>
                          <Badge tone="accent">{model.category}</Badge>
                          <SampleBadge>Sample category</SampleBadge>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                          {model.description}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--tj-text-tertiary)]">
                          {model.status}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-4 text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
                Model categories are placeholders. No model runtime, download, GPU, or inference
                service is connected to this prototype.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
