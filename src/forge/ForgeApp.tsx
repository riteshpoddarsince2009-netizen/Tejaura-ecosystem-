import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Command, X } from 'lucide-react';
import { ALL_WORKSPACES, SAMPLE_APPROVALS } from './data.ts';
import { PROJECTS } from './redesign-data.ts';
import type { ProjectSummary } from './redesign-data.ts';
import type { Evidence, ScreenId, Theme } from './types.ts';
import { Shell } from './components/Shell.tsx';
import { Button, Icon, SampleBadge, StatusPill } from './components/Ui.tsx';
import type { IconName } from './components/Ui.tsx';
import { CommandScreen } from './screens/CommandScreen.tsx';
import { ChatsScreen } from './screens/ChatsScreen.tsx';
import { ProjectsScreen } from './screens/ProjectsScreen.tsx';
import { ProjectScreen } from './screens/ProjectScreen.tsx';
import { ResearchScreen } from './screens/ResearchScreen.tsx';
import { StudioScreen } from './screens/StudioScreen.tsx';
import { AgentControlScreen } from './screens/AgentControlScreen.tsx';
import { SettingsSecurityScreen } from './screens/SettingsSecurityScreen.tsx';
import { ConnectionsScreen } from './screens/ConnectionsScreen.tsx';
import { OperationsScreen } from './screens/OperationsScreen.tsx';
import { ModuleCenterScreen } from './screens/ModuleCenterScreen.tsx';
import { SchedulingScreen } from './screens/SchedulingScreen.tsx';

const SCREEN_IDS: ScreenId[] = ['chats', 'projects', 'project', 'studio', 'modules', 'scheduling', 'command', 'research', 'agents', 'settings', 'connections', 'operations'];

function readScreen(): ScreenId {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return SCREEN_IDS.includes(hash as ScreenId) ? (hash as ScreenId) : 'chats';
}

function readTheme(): Theme {
  const query = new URLSearchParams(window.location.search).get('theme');
  return query === 'dark' ? 'dark' : 'light';
}

export default function ForgeApp() {
  const [screen, setScreen] = useState<ScreenId>(readScreen);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [projects, setProjects] = useState<ProjectSummary[]>(PROJECTS);
  const [selectedProjectId, setSelectedProjectId] = useState('proj-atlas');
  const [selectedAgentId, setSelectedAgentId] = useState('agent-strategy');
  const [compact, setCompact] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const commandInputRef = useRef<HTMLInputElement>(null);
  const sheetCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onHash = () => setScreen(readScreen());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = compact ? 'compact' : 'comfortable';
    document.documentElement.dataset.reducedMotion = reducedMotion ? 'true' : 'false';
  }, [theme, compact, reducedMotion]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (commandOpen) commandInputRef.current?.focus();
  }, [commandOpen]);

  useEffect(() => {
    if (evidence || approvalsOpen) sheetCloseRef.current?.focus();
  }, [evidence, approvalsOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
      if (event.key === 'Escape') {
        setCommandOpen(false);
        setContextOpen(false);
        setEvidence(null);
        setApprovalsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const commands = useMemo(() => {
    const query = commandQuery.trim().toLowerCase();
    return ALL_WORKSPACES.filter(
      (workspace) =>
        !query ||
        workspace.label.toLowerCase().includes(query) ||
        workspace.description.toLowerCase().includes(query),
    );
  }, [commandQuery]);

  function navigate(next: ScreenId) {
    setScreen(next);
    setContextOpen(false);
    setCommandOpen(false);
    setEvidence(null);
    setApprovalsOpen(false);
    window.location.hash = next;
  }

  function showToast(message: string) {
    setToast(message);
  }

  function createProject(project: ProjectSummary) {
    setProjects((current) => [project, ...current]);
    setSelectedProjectId(project.id);
  }

  const screenContent =
    screen === 'chats' ? (
      <ChatsScreen projectId={selectedProjectId} projects={projects} onNavigate={navigate} onToast={showToast} />
    ) : screen === 'projects' ? (
      <ProjectsScreen
        projects={projects}
        onSelectProject={setSelectedProjectId}
        onCreateProject={createProject}
        onNavigate={navigate}
        onToast={showToast}
      />
    ) : screen === 'command' ? (
      <CommandScreen onOpenEvidence={setEvidence} onOpenApprovals={() => setApprovalsOpen(true)} onToast={showToast} />
    ) : screen === 'project' ? (
      <ProjectScreen
        projectId={selectedProjectId}
        projects={projects}
        onSelectProject={setSelectedProjectId}
        onNavigate={navigate}
        onToast={showToast}
      />
    ) : screen === 'research' ? (
      <ResearchScreen onOpenEvidence={setEvidence} onToast={showToast} />
    ) : screen === 'studio' ? (
      <StudioScreen projectId={selectedProjectId} projects={projects} onNavigate={navigate} onToast={showToast} />
    ) : screen === 'modules' ? (
      <ModuleCenterScreen onToast={showToast} />
    ) : screen === 'scheduling' ? (
      <SchedulingScreen onToast={showToast} />
    ) : screen === 'agents' ? (
      <AgentControlScreen agentId={selectedAgentId} onSelectAgent={setSelectedAgentId} onToast={showToast} />
    ) : screen === 'connections' ? (
      <ConnectionsScreen onBack={() => navigate('settings')} onToast={showToast} />
    ) : screen === 'operations' ? (
      <OperationsScreen onToast={showToast} />
    ) : (
      <SettingsSecurityScreen
        theme={theme}
        onToggleTheme={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
        compact={compact}
        onToggleCompact={() => setCompact((current) => !current)}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={() => setReducedMotion((current) => !current)}
        onOpenConnections={() => navigate('connections')}
        onToast={showToast}
      />
    );

  return (
    <>
      <div inert={commandOpen || Boolean(evidence) || approvalsOpen || undefined}>
        <Shell
          screen={screen}
          onNavigate={navigate}
          theme={theme}
          onToggleTheme={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
          onOpenCommand={() => setCommandOpen(true)}
          onOpenApprovals={() => setApprovalsOpen(true)}
          onOpenContext={() => setContextOpen(true)}
          onCloseContext={() => setContextOpen(false)}
          contextOpen={contextOpen}
          selectedProjectId={selectedProjectId}
          onSelectProject={setSelectedProjectId}
          selectedAgentId={selectedAgentId}
          onSelectAgent={setSelectedAgentId}
        >
          {screenContent}
        </Shell>
      </div>

      {commandOpen && (
        <div className="tj-command-backdrop" role="presentation" onMouseDown={() => setCommandOpen(false)}>
          <div className="tj-command" role="dialog" aria-modal="true" aria-label="Command index" onMouseDown={(event) => event.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', borderBottom: '1px solid var(--tj-line)' }}>
              <Command size={16} aria-hidden="true" />
              <input
                ref={commandInputRef}
                aria-label="Search commands"
                placeholder="Go to workspace…"
                value={commandQuery}
                onChange={(event) => setCommandQuery(event.target.value)}
              />
            </div>
            <div className="tj-command-list">
              {commands.map((workspace) => (
                <button key={workspace.id} type="button" className="tj-command-item" onClick={() => navigate(workspace.id)}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Icon name={workspace.icon as IconName} size={15} />
                    {workspace.label}
                  </span>
                  <small>{workspace.description}</small>
                </button>
              ))}
              {commands.length === 0 && <p style={{ padding: 12, fontSize: 12, color: 'var(--tj-ink-2)' }}>No workspace matches that search.</p>}
            </div>
          </div>
        </div>
      )}

      {evidence && (
        <>
          <button className="tj-sheet-backdrop" type="button" aria-label="Close evidence detail" onClick={() => setEvidence(null)} />
          <aside className="tj-sheet" role="dialog" aria-modal="true" aria-labelledby="evidence-title">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
              <div>
                <p className="tj-eyebrow">Evidence detail</p>
                <h2 id="evidence-title">{evidence.label}</h2>
              </div>
              <button ref={sheetCloseRef} type="button" className="tj-icon-btn" aria-label="Close evidence detail" onClick={() => setEvidence(null)}>
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <div className="tj-sheet-meta">
              <StatusPill tone={evidence.tone === 'verified' ? 'ok' : evidence.tone === 'stale' ? 'wait' : 'neutral'}>
                {evidence.tone}
              </StatusPill>
              <SampleBadge />
            </div>
            <p style={{ marginTop: 16 }}>{evidence.body}</p>
            <div className="tj-readout-strip" style={{ marginTop: 18 }}>
              <div className="tj-readout"><span>Source</span><strong>{evidence.source}</strong></div>
              <div className="tj-readout"><span>Recorded</span><strong>{evidence.meta}</strong></div>
              <div className="tj-readout"><span>Boundary</span><strong>Sample only</strong></div>
            </div>
            <p className="tj-system-note" style={{ marginTop: 18 }}>
              This is a visual evidence record. It is not connected to the evidence ledger and does not prove a
              production claim.
            </p>
          </aside>
        </>
      )}

      {approvalsOpen && (
        <>
          <button className="tj-sheet-backdrop" type="button" aria-label="Close approvals" onClick={() => setApprovalsOpen(false)} />
          <aside className="tj-sheet" role="dialog" aria-modal="true" aria-labelledby="approvals-title">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
              <div>
                <p className="tj-eyebrow">Owner gate</p>
                <h2 id="approvals-title">Approvals</h2>
              </div>
              <button ref={sheetCloseRef} type="button" className="tj-icon-btn" aria-label="Close approvals" onClick={() => setApprovalsOpen(false)}>
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <p style={{ marginTop: 10 }}>Sample approvals for visual review. No decision is recorded and no service is called.</p>
            {SAMPLE_APPROVALS.map((approval) => (
              <div className="tj-decision" key={approval.id} style={{ maxWidth: 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <h3>{approval.title}</h3>
                  <StatusPill tone={approval.risk === 'High' ? 'stop' : 'wait'}>{approval.risk}</StatusPill>
                </div>
                <p>{approval.requester} · {approval.environment} · {approval.age}</p>
                <div className="tj-decision-actions">
                  <Button variant="primary" onClick={() => showToast('Sample only — no approval was recorded.')}>Approve sample</Button>
                  <Button onClick={() => showToast('Sample only — no rejection was recorded.')}>Reject sample</Button>
                </div>
              </div>
            ))}
            <p className="tj-system-note" style={{ marginTop: 16 }}>
              <ArrowRight size={12} /> Real approvals require the governed control plane, CSRF, owner identity,
              version checks, and audit. None are connected here.
            </p>
          </aside>
        </>
      )}

      {toast && (
        <div className="tj-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
}
