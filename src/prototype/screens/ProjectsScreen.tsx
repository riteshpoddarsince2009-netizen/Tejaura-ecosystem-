import { ArrowLeft, FolderKanban, MessageSquarePlus, Search } from 'lucide-react';
import type { Project } from '../types.ts';
import { Badge, Button, EmptyState, SampleBadge, SearchField } from '../components/Ui.tsx';
import { PageHeader, ProjectTypePill } from '../components/Shell.tsx';

interface ProjectsScreenProps {
  projects: Project[];
  search: string;
  onSearchChange: (value: string) => void;
  typeFilter: string;
  onTypeFilterChange: (value: string) => void;
  types: string[];
  selectedProject?: Project;
  onOpenProject: (id: string) => void;
  onBack: () => void;
  onStartConversation: (project: Project) => void;
}

export function ProjectsScreen({
  projects,
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  types,
  selectedProject,
  onOpenProject,
  onBack,
  onStartConversation,
}: ProjectsScreenProps) {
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
              <Button variant="primary" onClick={() => onStartConversation(selectedProject)}>
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                Start sample chat
              </Button>
            </>
          }
        />
        <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <ProjectTypePill>{selectedProject.type}</ProjectTypePill>
              <Badge tone="accent">Stage: {selectedProject.stage}</Badge>
              <Badge tone="warning">Prototype record</Badge>
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-[var(--tj-text-secondary)]">
              {selectedProject.description}
            </p>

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
          </div>

          <div className="mt-4 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-4">
            <div className="flex items-start gap-2.5">
              <FolderKanban className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tj-text-tertiary)]" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-[var(--tj-text)]">Prototype detail view</p>
                <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                  This page demonstrates project navigation and metadata. It does not report real
                  deployment, health, revenue, or agent activity. The production control plane
                  remains available separately.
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
    const matchesQuery =
      !query ||
      project.name.toLowerCase().includes(query) ||
      project.description.toLowerCase().includes(query) ||
      project.stage.toLowerCase().includes(query);
    return matchesType && matchesQuery;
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
                        <Badge tone="accent">Stage: {project.stage}</Badge>
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-[var(--tj-text-secondary)]">
                        {project.description}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[var(--tj-text-tertiary)]">
                        <span>{project.environment}</span>
                        <span aria-hidden="true">·</span>
                        <span>{project.updatedLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{project.agents.length} sample agent(s)</span>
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
