import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Circle,
  ClipboardList,
  FolderKanban,
  MessageSquarePlus,
  Scale,
  Search,
} from 'lucide-react';
import type { Project } from '../types.ts';
import { Badge, Button, EmptyState, SampleBadge, SearchField } from '../components/Ui.tsx';
import { PageHeader, ProjectTypePill } from '../components/Shell.tsx';

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

interface ProjectsScreenProps {
  projects: Project[];
  search: string;
  onSearchChange: (value: string) => void;
  typeFilter: string;
  onTypeFilterChange: (value: string) => void;
  types: string[];
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  statuses: string[];
  selectedProject?: Project;
  projectNotFound?: boolean;
  onOpenProject: (id: string) => void;
  onOpenApprovals: () => void;
  onBack: () => void;
  onStartConversation: (project: Project) => void;
}

function statusTone(status: Project['status']): BadgeTone {
  if (status === 'On track') return 'success';
  if (status === 'Needs attention' || status === 'Approval pending') return 'warning';
  return 'neutral';
}

function taskTone(status: Project['tasks'][number]['status']): BadgeTone {
  if (status === 'Complete') return 'success';
  if (status === 'Waiting for approval') return 'warning';
  if (status === 'In progress') return 'accent';
  return 'neutral';
}

function ProgressBar({ project, compact = false }: { project: Project; compact?: boolean }) {
  const percent = project.progress.total
    ? Math.round((project.progress.completed / project.progress.total) * 100)
    : 0;
  return (
    <div className={compact ? 'mt-2' : 'mt-3'}>
      <div className="flex items-center justify-between gap-3 text-[10px] text-[var(--tj-text-tertiary)]">
        <span>{project.progress.summary}</span>
        <span className="shrink-0 font-medium text-[var(--tj-text-secondary)]">
          {project.progress.completed}/{project.progress.total} {project.progress.label}
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--tj-surface-muted)]"
        role="progressbar"
        aria-label={`${project.name} evidence progress`}
        aria-valuemin={0}
        aria-valuemax={project.progress.total}
        aria-valuenow={project.progress.completed}
        aria-valuetext={`${project.progress.completed} of ${project.progress.total} ${project.progress.label}`}
      >
        <div
          className="h-full rounded-full bg-[var(--tj-accent-solid)]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function ProjectsScreen({
  projects,
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  types,
  statusFilter,
  onStatusFilterChange,
  statuses,
  selectedProject,
  projectNotFound = false,
  onOpenProject,
  onOpenApprovals,
  onBack,
  onStartConversation,
}: ProjectsScreenProps) {
  if (projectNotFound) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <PageHeader
          title="Project not found"
          description="This sample route does not match a project record."
          backLabel="Project History"
          onBack={onBack}
          actions={<SampleBadge>Sample route</SampleBadge>}
        />
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
            title="No project matches this route"
            description="The prototype only includes four sample project records. Return to Project History to choose one."
            action={<Button onClick={onBack}>Back to Project History</Button>}
          />
        </div>
      </div>
    );
  }

  if (selectedProject) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <PageHeader
          title={selectedProject.name}
          description={selectedProject.description}
          backLabel="Project History"
          onBack={onBack}
          actions={
            <>
              <SampleBadge>Sample project</SampleBadge>
              {(selectedProject.pendingApprovals ?? 0) > 0 && (
                <Button variant="secondary" onClick={onOpenApprovals}>
                  Review sample approvals
                </Button>
              )}
              <Button variant="primary" onClick={() => onStartConversation(selectedProject)}>
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                Start sample chat
              </Button>
            </>
          }
        />
        <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
          <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <ProjectTypePill>{selectedProject.type}</ProjectTypePill>
              <Badge tone="accent">Stage: {selectedProject.stage}</Badge>
              <Badge tone={statusTone(selectedProject.status)}>{selectedProject.status}</Badge>
              {(selectedProject.pendingApprovals ?? 0) > 0 && (
                <Badge tone="warning">
                  {selectedProject.pendingApprovals} sample approval
                  {selectedProject.pendingApprovals === 1 ? '' : 's'}
                </Badge>
              )}
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-[var(--tj-text-secondary)]">
              {selectedProject.description}
            </p>
            <ProgressBar project={selectedProject} />

            <dl className="mt-6 grid gap-4 border-t border-[var(--tj-border)] pt-5 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Environment
                </dt>
                <dd className="mt-1 text-sm text-[var(--tj-text)]">{selectedProject.environment}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Last activity
                </dt>
                <dd className="mt-1 text-sm text-[var(--tj-text)]">{selectedProject.updatedLabel}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Assigned sample agents
                </dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {selectedProject.agents.map((agent) => (
                    <Badge key={agent} tone="neutral">
                      <span className="normal-case tracking-normal">{agent}</span>
                    </Badge>
                  ))}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--tj-text-tertiary)]">
                  Data source
                </dt>
                <dd className="mt-1 text-sm text-[var(--tj-text)]">
                  Local prototype data — no API request
                </dd>
              </div>
            </dl>
          </section>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[var(--tj-success)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">Evidence</h2>
                <SampleBadge>Sample</SampleBadge>
              </div>
              <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                Progress is based on these labelled evidence checks, not on decorative metrics.
              </p>
              <ul className="mt-4 divide-y divide-[var(--tj-border)]">
                {selectedProject.evidence.map((item) => (
                  <li key={item.label} className="flex items-start gap-2.5 py-3 first:pt-0 last:pb-0">
                    {item.verified ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tj-success)]" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tj-text-tertiary)]" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[var(--tj-text)]">{item.label}</p>
                      <p className="mt-0.5 text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
                        {item.detail}
                      </p>
                    </div>
                    <Badge tone={item.verified ? 'success' : 'neutral'}>
                      {item.verified ? 'Evidence' : 'Missing'}
                    </Badge>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">Stage &amp; tasks</h2>
                <Badge tone="accent">{selectedProject.stage}</Badge>
              </div>
              <ul className="mt-4 divide-y divide-[var(--tj-border)]">
                {selectedProject.tasks.map((task) => (
                  <li key={task.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[var(--tj-text)]">{task.title}</p>
                      <Badge tone={taskTone(task.status)}>{task.status}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
                      {task.owner} · {task.evidence}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">Decisions</h2>
              </div>
              <ul className="mt-4 space-y-4">
                {selectedProject.decisions.map((decision) => (
                  <li key={decision.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-medium text-[var(--tj-text)]">{decision.title}</p>
                      <span className="text-[10px] text-[var(--tj-text-tertiary)]">{decision.date}</span>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                      {decision.decision}
                    </p>
                    <p className="mt-1 text-[10px] text-[var(--tj-text-tertiary)]">
                      Recorded by {decision.owner}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">Activity history</h2>
              </div>
              <ol className="mt-4 space-y-4">
                {selectedProject.activity.map((item, index) => (
                  <li key={item.id} className="relative flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className="mt-1 h-2 w-2 rounded-full bg-[var(--tj-accent-solid)]" aria-hidden="true" />
                      {index < selectedProject.activity.length - 1 && (
                        <span className="mt-1 w-px flex-1 bg-[var(--tj-border)]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 pb-1">
                      <p className="text-[10px] text-[var(--tj-text-tertiary)]">{item.time}</p>
                      <p className="mt-0.5 text-xs font-medium text-[var(--tj-text)]">{item.title}</p>
                      <p className="mt-0.5 text-[11px] leading-5 text-[var(--tj-text-secondary)]">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <div className="mt-4 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-4">
            <div className="flex items-start gap-2.5">
              <FolderKanban className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tj-text-tertiary)]" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-[var(--tj-text)]">Prototype detail view</p>
                <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                  This page demonstrates project navigation, evidence-based progress, tasks,
                  decisions, and activity history. It does not report real deployment, health,
                  revenue, or agent activity. The production control plane remains available
                  separately.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <Button variant="ghost" onClick={onBack}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Project History
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const query = search.trim().toLowerCase();
  const filtered = projects.filter((project) => {
    const matchesType = typeFilter === 'All types' || project.type === typeFilter;
    const matchesStatus = statusFilter === 'All statuses' || project.status === statusFilter;
    const matchesQuery =
      !query ||
      project.name.toLowerCase().includes(query) ||
      project.description.toLowerCase().includes(query) ||
      project.stage.toLowerCase().includes(query) ||
      project.evidence.some((item) => item.label.toLowerCase().includes(query)) ||
      project.tasks.some((task) => task.title.toLowerCase().includes(query));
    return matchesType && matchesStatus && matchesQuery;
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageHeader
        title="Project History"
        description="Long-lived project records, kept separate from chat conversations. Everything here is labelled sample data."
        actions={<SampleBadge>Sample data</SampleBadge>}
      />
      <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchField
            value={search}
            onChange={onSearchChange}
            placeholder="Search projects"
            label="Search projects"
            className="flex-1"
          />
          <label className="flex items-center gap-2 text-xs text-[var(--tj-text-secondary)]">
            <span className="sr-only">Filter projects by type</span>
            <select
              value={typeFilter}
              onChange={(event) => onTypeFilterChange(event.target.value)}
              className="tj-focus h-10 rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface)] px-3 text-sm text-[var(--tj-text)]"
            >
              {types.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-[var(--tj-text-secondary)]">
            <span className="sr-only">Filter projects by status</span>
            <select
              value={statusFilter}
              onChange={(event) => onStatusFilterChange(event.target.value)}
              className="tj-focus h-10 rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface)] px-3 text-sm text-[var(--tj-text)]"
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)]">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" aria-hidden="true" />}
              title="No matching projects"
              description="Try a different search or filter. The prototype includes four sample project records."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    onSearchChange('');
                    onTypeFilterChange('All types');
                    onStatusFilterChange('All statuses');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-[var(--tj-border)]">
              {filtered.map((project) => (
                <li key={project.id}>
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="tj-focus group flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-[var(--tj-surface-muted)] sm:px-5"
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] text-[var(--tj-text-secondary)]">
                      <FolderKanban className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--tj-text)]">
                          {project.name}
                        </span>
                        <ProjectTypePill>{project.type}</ProjectTypePill>
                        <Badge tone={statusTone(project.status)}>{project.status}</Badge>
                        <Badge tone="neutral">Stage: {project.stage}</Badge>
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-[var(--tj-text-secondary)]">
                        {project.description}
                      </span>
                      <ProgressBar project={project} compact />
                      <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[var(--tj-text-tertiary)]">
                        <span>{project.environment}</span>
                        <span aria-hidden="true">·</span>
                        <span>{project.updatedLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{project.agents.length} sample agent(s)</span>
                        {(project.pendingApprovals ?? 0) > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--tj-warning)]">
                              {project.pendingApprovals} sample approval
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                    <span className="mt-1 hidden shrink-0 text-xs font-medium text-[var(--tj-text-tertiary)] group-hover:text-[var(--tj-text)] sm:block">
                      Open →
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="mt-4 text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
          Project records are sample data. They do not represent real deployment status, health,
          revenue, or roadmap commitments.
        </p>
      </div>
    </div>
  );
}
