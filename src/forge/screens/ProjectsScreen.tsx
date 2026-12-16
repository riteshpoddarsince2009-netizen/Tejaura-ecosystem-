import { useState } from 'react';
import { ArrowUpRight, Plus, Search, X } from 'lucide-react';
import type { ProjectKind, ProjectSummary } from '../redesign-data.ts';
import type { ScreenId } from '../types.ts';
import { Button, StatusPill } from '../components/Ui.tsx';

interface ProjectsScreenProps {
  projects: ProjectSummary[];
  onSelectProject: (id: string) => void;
  onCreateProject: (project: ProjectSummary) => void;
  onNavigate: (screen: ScreenId) => void;
  onToast: (message: string) => void;
}

const KINDS = ['All', 'Website', 'Product', 'Platform', 'Business'] as const;
const PROJECT_KINDS: ProjectKind[] = ['Website', 'Product', 'Platform', 'Business'];

function toneFor(project: ProjectSummary): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (project.health === 'healthy') return 'ok';
  if (project.health === 'attention') return 'wait';
  if (project.health === 'blocked') return 'stop';
  return 'neutral';
}

export function ProjectsScreen({ projects, onSelectProject, onCreateProject, onNavigate, onToast }: ProjectsScreenProps) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>('All');
  const [query, setQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [newKind, setNewKind] = useState<ProjectKind>('Website');

  const visible = projects.filter((project) => {
    const matchesKind = kind === 'All' || project.kind === kind;
    const matchesQuery = !query || `${project.name} ${project.summary}`.toLowerCase().includes(query.toLowerCase());
    return matchesKind && matchesQuery;
  });

  function open(project: ProjectSummary) {
    onSelectProject(project.id);
    onNavigate('project');
  }

  function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'new-project';
    const project: ProjectSummary = {
      id: `proj-local-${Date.now()}`,
      name: cleanName,
      kind: newKind,
      stage: 'Draft',
      status: 'Draft',
      health: 'draft',
      summary: summary.trim() || 'A new local project draft. Define the first outcome in the project workspace.',
      liveUrl: `${slug}.tejaura.dev`,
      nextAction: 'Define the first outcome',
      updated: 'Just now',
      hasPreview: true,
    };
    onCreateProject(project);
    onSelectProject(project.id);
    setDialogOpen(false);
    setName('');
    setSummary('');
    onNavigate('project');
    onToast('Local draft project created. No backend record was written.');
  }

  return (
    <div className="tj-page tj-page-wide">
      <div className="tj-page-head-clean">
        <div>
          <p className="tj-kicker">Portfolio</p>
          <h1>Projects</h1>
          <p>Every website, product, and business system. Open a project to manage only what belongs to it.</p>
        </div>
        <div className="tj-page-actions">
          <Button variant="primary" onClick={() => setDialogOpen(true)}>
            <Plus size={14} aria-hidden="true" /> New project
          </Button>
        </div>
      </div>

      <div className="tj-inline-actions" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
        <div className="tj-inline-actions">
          {KINDS.map((item) => (
            <button key={item} type="button" className="tj-filter-btn" aria-pressed={kind === item} onClick={() => setKind(item)}>
              {item}
            </button>
          ))}
        </div>
        <div className="tj-module-search" style={{ width: 'min(300px, 100%)' }}>
          <Search size={14} aria-hidden="true" />
          <input aria-label="Search projects" placeholder="Search projects…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>

      <div className="tj-project-portfolio">
        {visible.map((project) => (
          <button key={project.id} type="button" className="tj-project-row" onClick={() => open(project)}>
            <span>
              <h2>{project.name}</h2>
              <p>{project.summary}</p>
              <span className="tj-project-preview-strip">
                <span>{project.kind}</span>
                <span>{project.stage}</span>
                <span>{project.liveUrl}</span>
              </span>
            </span>
            <span className="tj-project-meta">
              <strong>{project.status}</strong>
              {project.nextAction}
            </span>
            <span className="tj-project-meta">
              <strong>{project.updated}</strong>
              <StatusPill tone={toneFor(project)}>{project.health}</StatusPill>
            </span>
            <span className="tj-project-open">Open project <ArrowUpRight size={14} aria-hidden="true" /></span>
          </button>
        ))}
      </div>

      {visible.length === 0 && <p className="tj-empty-note" style={{ marginTop: 16 }}>No project matches that filter. Clear the search or choose another kind.</p>}

      <div className="tj-panel tj-panel-pad" style={{ marginTop: 24 }}>
        <div className="tj-section-title">
          <h2>Portfolio principle</h2>
          <span>One project, one workspace</span>
        </div>
        <p className="tj-body-copy">
          The portfolio is a calm index, not a dashboard. Each project opens into its own live preview, team, work,
          operations, growth, releases, and permissions. Schedules & Operations coordinates the portfolio without mixing
          project data or memory.
        </p>
      </div>

      {dialogOpen && (
        <div className="tj-modal-backdrop" role="presentation" onMouseDown={() => setDialogOpen(false)}>
          <div className="tj-project-create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-project-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className="tj-dialog-head">
              <div>
                <p className="tj-kicker">Local prototype</p>
                <h2 id="create-project-title">Create a project</h2>
              </div>
              <button type="button" className="tj-icon-btn" aria-label="Close create project" onClick={() => setDialogOpen(false)}>
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <p className="tj-body-copy">This creates a local draft only. No backend project, repository, domain, or deployment is created.</p>
            <form className="tj-project-create-form" onSubmit={create}>
              <label>
                <span>Project name</span>
                <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Field Notes" required />
              </label>
              <label>
                <span>Project type</span>
                <select value={newKind} onChange={(event) => setNewKind(event.target.value as ProjectKind)}>
                  {PROJECT_KINDS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label>
                <span>What is this project for?</span>
                <textarea value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="A short outcome or purpose…" rows={3} />
              </label>
              <div className="tj-dialog-actions">
                <Button type="button" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button type="submit" variant="primary" disabled={!name.trim()}>Create project</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
