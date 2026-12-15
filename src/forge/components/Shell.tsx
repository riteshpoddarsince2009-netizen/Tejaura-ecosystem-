import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { Command, Menu, Moon, Sun, X } from 'lucide-react';
import {
  ALL_WORKSPACES,
  MOBILE_WORKSPACES,
  PRIMARY_WORKSPACES,
  SAMPLE_APPROVALS,
  SAMPLE_PROJECTS,
  SCREEN_META,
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

function ContextSheet({
  screen,
  selectedProjectId,
  onSelectProject,
  onNavigate,
  onCloseContext,
  onOpenApprovals,
}: Pick<ShellProps, 'screen' | 'selectedProjectId' | 'onSelectProject' | 'onNavigate' | 'onCloseContext' | 'onOpenApprovals'>) {
  const meta = SCREEN_META[screen];
  return (
    <aside className="tj-context tj-context-sheet is-open" aria-label={`${meta.title} context`}>
      <div className="tj-context-head">
        <div>
          <p className="tj-eyebrow">{meta.eyebrow}</p>
          <p className="tj-context-title">{meta.title}</p>
        </div>
        <IconButton label="Close context" onClick={onCloseContext}>
          <X size={14} aria-hidden="true" />
        </IconButton>
      </div>

      <div className="tj-index-section">
        <p className="tj-index-label">Current context</p>
        <p className="tj-body-copy">{meta.description}</p>
      </div>

      <div className="tj-index-section">
        <p className="tj-index-label">Projects</p>
        {SAMPLE_PROJECTS.map((project) => (
          <button
            key={project.id}
            className={cn('tj-index-row', project.id === selectedProjectId && 'is-active')}
            type="button"
            onClick={() => {
              onSelectProject(project.id);
              onNavigate('project');
              onCloseContext();
            }}
          >
            <strong>{project.name}</strong>
            <small>{project.type} · {project.health}</small>
          </button>
        ))}
      </div>

      <div className="tj-index-section">
        <p className="tj-index-label">Go to</p>
        {ALL_WORKSPACES.slice(0, 8).map((workspace) => (
          <button key={workspace.id} className="tj-index-row" type="button" onClick={() => { onNavigate(workspace.id); onCloseContext(); }}>
            <strong>{workspace.label}</strong>
            <small>{workspace.description}</small>
          </button>
        ))}
      </div>

      <div className="tj-context-footer">
        <button className="tj-approval-link" type="button" onClick={onOpenApprovals}>
          <span>Approvals</span>
          <span className="tj-count">{SAMPLE_APPROVALS.length}</span>
        </button>
        <button className="tj-approval-link" type="button" onClick={() => { onNavigate('settings'); onCloseContext(); }}>
          <span>Security boundary</span>
          <span className="tj-mono" style={{ fontSize: 9 }}>LOCAL</span>
        </button>
      </div>
    </aside>
  );
}

export function Shell(props: ShellProps) {
  const { screen, onNavigate, theme, onToggleTheme, onOpenCommand, onOpenApprovals, onOpenContext, contextOpen, children } = props;
  const project = SAMPLE_PROJECTS.find((item) => item.id === props.selectedProjectId);
  const meta = screen === 'project' && project
    ? { eyebrow: 'Project workspace', title: project.name, description: project.summary }
    : SCREEN_META[screen];

  return (
    <div className="tj-app">
      <a className="tj-skip" href="#tj-main">Skip to main content</a>

      <nav className="tj-rail" aria-label="Primary workspaces" inert={contextOpen || undefined}>
        <div className="tj-rail-mark" aria-label="TEJAURA">T</div>
        {PRIMARY_WORKSPACES.map((workspace, index) => (
          <Fragment key={workspace.id}>
            <button
              type="button"
              className={cn('tj-rail-item', index < 2 && 'is-emphasis', workspace.id === screen && 'is-active')}
              aria-current={workspace.id === screen ? 'page' : undefined}
              onClick={() => onNavigate(workspace.id)}
              title={workspace.description}
            >
              <Icon name={workspace.icon as IconName} size={index < 2 ? 20 : 18} />
              <span>{workspace.label}</span>
            </button>
            {index === 1 && <div className="tj-rail-divider" aria-hidden="true" />}
          </Fragment>
        ))}
        <div className="tj-rail-spacer" />
        <button className="tj-rail-item" type="button" aria-label="More — open command index" onClick={onOpenCommand} title="All workspaces">
          <Command size={17} aria-hidden="true" />
          <span>More</span>
        </button>
        <button className="tj-rail-item" type="button" aria-label="Owner settings for RP" onClick={() => onNavigate('settings')}>
          <span className="tj-avatar">RP</span>
        </button>
      </nav>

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
              <Command size={14} aria-hidden="true" /> Command
            </button>
            <button className="tj-quiet-btn" type="button" onClick={onToggleTheme} aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>
              {theme === 'light' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            <button className="tj-quiet-btn tj-context-trigger" type="button" onClick={onOpenContext} aria-label="Open workspace context">
              <Menu size={14} aria-hidden="true" /> Context
            </button>
          </div>
        </header>

        <main className="tj-scroll" id="tj-main">
          {children}
        </main>
      </section>

      {contextOpen && (
        <>
          <button className="tj-context-backdrop" type="button" aria-label="Close context" onClick={props.onCloseContext} />
          <ContextSheet
            screen={screen}
            selectedProjectId={props.selectedProjectId}
            onSelectProject={props.onSelectProject}
            onNavigate={onNavigate}
            onCloseContext={props.onCloseContext}
            onOpenApprovals={onOpenApprovals}
          />
        </>
      )}

      <nav className="tj-mobile-bar" aria-label="Mobile workspaces" inert={contextOpen || undefined}>
        {MOBILE_WORKSPACES.map((workspace) => (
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
