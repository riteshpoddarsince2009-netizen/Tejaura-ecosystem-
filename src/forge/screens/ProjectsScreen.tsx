import { useState } from 'react';
import { ArrowUpRight, Plus, Search } from 'lucide-react';
import { PROJECTS } from '../redesign-data.ts';
import type { ProjectSummary } from '../redesign-data.ts';
import type { ScreenId } from '../types.ts';
import { Button, StatusPill } from '../components/Ui.tsx';

interface ProjectsScreenProps {
  onSelectProject: (id: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onToast: (message: string) => void;
}

const KINDS = ['All', 'Website', 'Product', 'Platform', 'Business'] as const;

function toneFor(project: ProjectSummary): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (project.health === 'healthy') return 'ok';
  if (project.health === 'attention') return 'wait';
  if (project.health === 'blocked') return 'stop';
  return 'neutral';
}

export function ProjectsScreen({ onSelectProject, onNavigate, onToast }: ProjectsScreenProps) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>('All');
  const [query, setQuery] = useState('');
  const visible = PROJECTS.filter((project) => {
    const matchesKind = kind === 'All' || project.kind === kind;
    const matchesQuery = !query || `${project.name} ${project.summary}`.toLowerCase().includes(query.toLowerCase());
    return matchesKind && matchesQuery;
  });

  function open(project: ProjectSummary) {
    onSelectProject(project.id);
    onNavigate('project');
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
          <Button variant="primary" onClick={() => onToast('Project creation is not connected in this visual prototype.')}>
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
          operations, growth, releases, and permissions. Central Operations coordinates the portfolio without mixing
          project data or memory.
        </p>
      </div>
    </div>
  );
}
