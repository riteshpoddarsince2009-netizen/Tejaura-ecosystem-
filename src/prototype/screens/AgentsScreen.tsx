import { useState } from 'react';
import { ArrowLeft, Bot, Cpu, MessageSquarePlus, Sparkles } from 'lucide-react';
import type { Agent, Model } from '../types.ts';
import { Badge, Button, EmptyState, SampleBadge } from '../components/Ui.tsx';
import { PageHeader } from '../components/Shell.tsx';

interface AgentsScreenProps {
  agents: Agent[];
  models: Model[];
  selectedAgent?: Agent;
  tab: 'agents' | 'models';
  onTabChange: (tab: 'agents' | 'models') => void;
  onOpenAgent: (id: string) => void;
  onBack: () => void;
  onStartConversation: (agent: Agent) => void;
}

export function AgentsScreen({
  agents,
  models,
  selectedAgent,
  tab,
  onTabChange,
  onOpenAgent,
  onBack,
  onStartConversation,
}: AgentsScreenProps) {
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
          <div className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{selectedAgent.department}</Badge>
              <Badge tone="warning">Sample status</Badge>
            </div>
            <p className="mt-4 text-sm leading-6 text-[var(--tj-text-secondary)]">
              {selectedAgent.description}
            </p>
            <dl className="mt-6 grid gap-4 border-t border-[var(--tj-border)] pt-5 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Role
                </dt>
                <dd className="mt-1 text-sm text-[var(--tj-text)]">{selectedAgent.role}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Status
                </dt>
                <dd className="mt-1 text-sm text-[var(--tj-text)]">{selectedAgent.status}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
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
          </div>

          <div className="mt-4 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-4">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tj-text-tertiary)]" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-[var(--tj-text)]">Prototype agent detail</p>
                <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                  No agent process is running. This page shows how capabilities, scope, and sample
                  status can be presented without claiming live activity. Real agent permissions
                  remain in the production control plane.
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
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const filteredAgents =
    departmentFilter === 'All'
      ? agents
      : agents.filter((agent) => agent.department === departmentFilter);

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
            type="button"
            role="tab"
            aria-selected={tab === 'agents'}
            onClick={() => onTabChange('agents')}
            className={`tj-focus min-h-9 rounded-lg px-4 text-xs font-medium transition-colors ${
              tab === 'agents'
                ? 'bg-[var(--tj-surface)] text-[var(--tj-text)] shadow-sm'
                : 'text-[var(--tj-text-secondary)] hover:text-[var(--tj-text)]'
            }`}
          >
            Agents
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'models'}
            onClick={() => onTabChange('models')}
            className={`tj-focus min-h-9 rounded-lg px-4 text-xs font-medium transition-colors ${
              tab === 'models'
                ? 'bg-[var(--tj-surface)] text-[var(--tj-text)] shadow-sm'
                : 'text-[var(--tj-text-secondary)] hover:text-[var(--tj-text)]'
            }`}
          >
            Models
          </button>
        </div>

        {tab === 'agents' ? (
          <div className="mt-4">
            <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Agent departments">
              {departments.map((department) => (
                <button
                  key={department}
                  type="button"
                  aria-pressed={departmentFilter === department}
                  onClick={() => setDepartmentFilter(department)}
                  className={`tj-focus rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${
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
                          <SampleBadge>Sample status</SampleBadge>
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-[var(--tj-text-secondary)]">
                          {agent.role}
                        </span>
                        <span className="mt-1 block text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
                          {agent.status}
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
  );
}
