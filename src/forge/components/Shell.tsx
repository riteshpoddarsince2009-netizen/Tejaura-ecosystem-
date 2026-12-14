import { useMemo, useState, type ReactNode } from 'react';
import { Command, Menu, Moon, Search, Sun, X } from 'lucide-react';
import {
  SAMPLE_AGENTS,
  SAMPLE_APPROVALS,
  SAMPLE_PROJECTS,
  SCREEN_META,
  ALL_WORKSPACES,
  WORKSPACES,
} from '../data.ts';
import type { ScreenId, Theme } from '../types.ts';
import { Icon, IconButton, SampleBadge, cn } from './Ui.tsx';
import type { IconName } from './Ui.tsx';

interface ShellProps {
  screen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  theme: Theme;
  onToggleTheme: () => void;
  onOpenCommand: () => void;
  onOpenApprovals: () => void;
  onOpenContext: () => void;
  onCloseContext: () => void;
  contextOpen: boolean;
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  selectedAgentId: string;
  onSelectAgent: (id: string) => void;
  children: ReactNode;
}

function ContextPanel({
  screen,
  selectedProjectId,
  selectedAgentId,
  onSelectProject,
  onSelectAgent,
  onNavigate,
  onCloseContext,
  onOpenApprovals,
  contextOpen,
}: Omit<ShellProps, 'theme' | 'onToggleTheme' | 'onOpenCommand' | 'children' | 'onOpenContext'>) {
  const [search, setSearch] = useState('');
  const meta = SCREEN_META[screen];
  const query = search.trim().toLowerCase();

  const projects = useMemo(
    () => SAMPLE_PROJECTS.filter((project) => !query || project.name.toLowerCase().includes(query)),
    [query],
  );
  const agents = useMemo(
    () => SAMPLE_AGENTS.filter((agent) => !query || `${agent.name} ${agent.role}`.toLowerCase().includes(query)),
    [query],
  );

  return (
    <aside className={cn('tj-context', contextOpen && 'is-open')} aria-label={`${meta.title} context`}>
      <div className="tj-context-head">
        <div>
          <p className="tj-eyebrow">{meta.eyebrow}</p>
          <p className="tj-context-title">{meta.title}</p>
        </div>
        <IconButton label="Close context" className="tj-context-close" onClick={onCloseContext}>
          <X size={14} aria-hidden="true" />
        </IconButton>
      </div>

      <div className="tj-search">
        <Search size={14} aria-hidden="true" />
        <input
          aria-label={`Search ${meta.title}`}
          placeholder={screen === 'agents' ? 'Search agents…' : 'Search workspace…'}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {screen === 'command' && (
        <>
          <div className="tj-index-section">
            <p className="tj-index-label">Active mission</p>
            <button className="tj-index-row is-active" type="button" onClick={() => onNavigate('command')}>
              <strong>Shape the AI ATLAS launch narrative</strong>
              <small>Strategy · owner gate in 1h</small>
            </button>
            <button className="tj-index-row" type="button" onClick={() => onNavigate('project')}>
              <strong>Model Vault onboarding flow</strong>
              <small>Product · evidence review</small>
            </button>
          </div>
          <div className="tj-index-section">
            <p className="tj-index-label">Projects</p>
            {projects.map((project) => (
              <button
                key={project.id}
                className={cn('tj-index-row', project.id === selectedProjectId && 'is-active')}
                type="button"
                onClick={() => {
                  onSelectProject(project.id);
                  onNavigate('project');
                }}
              >
                <strong>{project.name}</strong>
                <small>{project.type} · {project.health}</small>
              </button>
            ))}
          </div>
        </>
      )}

      {screen === 'project' && (
        <div className="tj-index-section">
          <p className="tj-index-label">Projects</p>
          {projects.map((project) => (
            <button
              key={project.id}
              className={cn('tj-index-row', project.id === selectedProjectId && 'is-active')}
              type="button"
              onClick={() => onSelectProject(project.id)}
            >
              <strong>{project.name}</strong>
              <small>{project.stage} · {project.health}</small>
            </button>
          ))}
        </div>
      )}

      {screen === 'research' && (
        <>
          <div className="tj-index-section">
            <p className="tj-index-label">Research questions</p>
            <button className="tj-index-row is-active" type="button">
              <strong>Do teams need another chat surface?</strong>
              <small>3 sources · 1 contradiction</small>
            </button>
            <button className="tj-index-row" type="button">
              <strong>What makes evidence inspectable?</strong>
              <small>5 sources · 2 gaps</small>
            </button>
          </div>
          <div className="tj-index-section">
            <p className="tj-index-label">Source register</p>
            <button className="tj-index-row" type="button"><strong>Internal product brief</strong><small>Primary · verified</small></button>
            <button className="tj-index-row" type="button"><strong>Discovery interviews</strong><small>Primary · verified</small></button>
            <button className="tj-index-row" type="button"><strong>Competitor teardown</strong><small>Secondary · stale</small></button>
          </div>
        </>
      )}

      {screen === 'studio' && (
        <>
          <div className="tj-index-section">
            <p className="tj-index-label">Project</p>
            <button className="tj-index-row is-active" type="button"><strong>AI ATLAS launch</strong><small>3 screens · direction review</small></button>
            <button className="tj-index-row" type="button"><strong>TEJAURA core shell</strong><small>2 screens · in progress</small></button>
          </div>
          <div className="tj-index-section">
            <p className="tj-index-label">Artboards</p>
            <button className="tj-index-row" type="button"><strong>Launch / desktop</strong><small>1440 · approved</small></button>
            <button className="tj-index-row" type="button"><strong>Launch / mobile</strong><small>390 · in review</small></button>
            <button className="tj-index-row" type="button"><strong>Evidence sheet</strong><small>420 · draft</small></button>
          </div>
        </>
      )}

      {screen === 'agents' && (
        <div className="tj-index-section">
          <p className="tj-index-label">Agent roster</p>
          {agents.map((agent) => (
            <button
              key={agent.id}
              className={cn('tj-index-row', agent.id === selectedAgentId && 'is-active')}
              type="button"
              onClick={() => onSelectAgent(agent.id)}
            >
              <strong>{agent.name}</strong>
              <small>{agent.autonomy} · {agent.health}</small>
            </button>
          ))}
        </div>
      )}

      {screen === 'settings' && (
        <>
          <div className="tj-index-section">
            <p className="tj-index-label">Sections</p>
            <button className="tj-index-row is-active" type="button"><strong>Appearance</strong><small>Theme, density, motion</small></button>
            <button className="tj-index-row" type="button"><strong>Approvals & authority</strong><small>Owner gate policy</small></button>
            <button className="tj-index-row" type="button" onClick={() => onNavigate('connections')}><strong>AI Connections</strong><small>Providers, models, Secret Vault</small></button>
            <button className="tj-index-row" type="button"><strong>Security boundaries</strong><small>No backend connected</small></button>
          </div>
          <div className="tj-index-section">
            <p className="tj-index-label">Audit gate</p>
            <button className="tj-index-row" type="button"><strong>H1–H6 remediation</strong><small>6 HIGH findings open</small></button>
          </div>
        </>
      )}

      {screen === 'connections' && (
        <>
          <div className="tj-index-section">
            <p className="tj-index-label">Connection views</p>
            <button className="tj-index-row is-active" type="button"><strong>Connections</strong><small>4 records · 2 healthy</small></button>
            <button className="tj-index-row" type="button"><strong>Model registry</strong><small>7 models · provenance shown</small></button>
            <button className="tj-index-row" type="button"><strong>Secret Vault</strong><small>4 references · metadata only</small></button>
            <button className="tj-index-row" type="button"><strong>Routing preview</strong><small>Preview only · no model call</small></button>
          </div>
          <div className="tj-index-section">
            <p className="tj-index-label">Boundary</p>
            <button className="tj-index-row" type="button" onClick={() => onNavigate('settings')}><strong>Owner authority</strong><small>Back to Settings &amp; Security</small></button>
          </div>
        </>
      )}

      {screen === 'operations' && (
        <>
          <div className="tj-index-section">
            <p className="tj-index-label">Operations views</p>
            <button className="tj-index-row" type="button"><strong>Central Operations</strong><small>4 products · 4 teams · 2 incidents</small></button>
            <button className="tj-index-row" type="button"><strong>Product Operations</strong><small>Atlas · Launcher · site · platform</small></button>
            <button className="tj-index-row" type="button"><strong>Team Workspace</strong><small>Roles · agents · schedule · knowledge</small></button>
          </div>
          <div className="tj-index-section">
            <p className="tj-index-label">Owner gates</p>
            <button className="tj-index-row" type="button"><strong>Production deploy</strong><small>Launcher · waiting approval</small></button>
            <button className="tj-index-row" type="button"><strong>Certificate renewal</strong><small>Launcher · owner approval</small></button>
          </div>
          <div className="tj-index-section">
            <p className="tj-index-label">Boundary</p>
            <button className="tj-index-row" type="button" onClick={() => onNavigate('settings')}><strong>Owner authority</strong><small>Back to Settings &amp; Security</small></button>
          </div>
        </>
      )}

      <div className="tj-context-footer">
        <button className="tj-approval-link" type="button" onClick={onOpenApprovals}>
          <span>Approvals</span>
          <span className="tj-count">{SAMPLE_APPROVALS.length}</span>
        </button>
        <button className="tj-approval-link" type="button" onClick={() => onNavigate('settings')}>
          <span>Security boundary</span>
          <span className="tj-mono" style={{ fontSize: 9 }}>LOCAL</span>
        </button>
      </div>
    </aside>
  );
}

export function Shell(props: ShellProps) {
  const {
    screen,
    onNavigate,
    theme,
    onToggleTheme,
    onOpenCommand,
    onOpenApprovals,
    onOpenContext,
    contextOpen,
    children,
  } = props;
  const meta = SCREEN_META[screen];

  return (
    <div className="tj-app">
      <a className="tj-skip" href="#tj-main">
        Skip to main content
      </a>

      <nav className="tj-rail" aria-label="Primary workspaces" inert={contextOpen || undefined}>
        <div className="tj-rail-mark" aria-label="TEJAURA">T</div>
        {ALL_WORKSPACES.map((workspace) => (
          <button
            key={workspace.id}
            type="button"
            className={cn('tj-rail-item', workspace.id === screen && 'is-active')}
            aria-current={workspace.id === screen ? 'page' : undefined}
            onClick={() => onNavigate(workspace.id)}
            title={workspace.description}
          >
            <Icon name={workspace.icon as IconName} size={18} />
            <span>{workspace.label}</span>
          </button>
        ))}
        <div className="tj-rail-spacer" />
        <button className="tj-rail-item" type="button" aria-label="Owner settings for RP" onClick={() => onNavigate('settings')}>
          <span className="tj-avatar">RP</span>
        </button>
      </nav>

      <ContextPanel
        screen={screen}
        onNavigate={onNavigate}
        onOpenApprovals={onOpenApprovals}
        onCloseContext={props.onCloseContext}
        selectedProjectId={props.selectedProjectId}
        onSelectProject={props.onSelectProject}
        selectedAgentId={props.selectedAgentId}
        onSelectAgent={props.onSelectAgent}
        contextOpen={contextOpen}
      />
      {contextOpen && <button className="tj-context-backdrop" type="button" aria-label="Close context" onClick={props.onCloseContext} />}

      <section className="tj-main" inert={contextOpen || undefined}>
        <header className="tj-topbar">
          <div className="tj-breadcrumb">
            <span>{meta.eyebrow}</span>
            <Icon name="chevron" size={12} />
            <strong>{meta.title}</strong>
          </div>
          <div className="tj-top-actions">
            <SampleBadge />
            <button className="tj-quiet-btn" type="button" onClick={onOpenCommand} aria-label="Open command index">
              <Command size={14} aria-hidden="true" />
              Command
            </button>
            <button className="tj-quiet-btn" type="button" onClick={onToggleTheme} aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>
              {theme === 'light' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            <button className="tj-quiet-btn tj-context-trigger" type="button" onClick={onOpenContext} aria-label="Open workspace context">
              <Menu size={14} aria-hidden="true" />
              Context
            </button>
          </div>
        </header>

        <main className="tj-scroll" id="tj-main">
          {children}
        </main>
      </section>

      <nav className="tj-mobile-bar" aria-label="Mobile workspaces" inert={contextOpen || undefined}>
        {WORKSPACES.map((workspace) => (
          <button
            key={workspace.id}
            type="button"
            className={cn(workspace.id === screen && 'is-active')}
            aria-current={workspace.id === screen ? 'page' : undefined}
            onClick={() => onNavigate(workspace.id)}
          >
            <Icon name={workspace.icon as IconName} size={18} />
            <span>{workspace.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
