import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  ExternalLink,
  FileText,
  Globe2,
  MessageSquare,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { DESIGN_VERSIONS, PROJECT_DETAILS } from '../redesign-data.ts';
import type { ProjectDetail, ProjectSummary } from '../redesign-data.ts';
import type { ScreenId } from '../types.ts';
import { DesignPreview } from '../components/DesignPreview.tsx';
import type { PreviewViewport } from '../components/DesignPreview.tsx';
import { designForProject } from '../design-presets.ts';
import { Button, StatusPill } from '../components/Ui.tsx';

interface ProjectScreenProps {
  projectId: string;
  projects: ProjectSummary[];
  onSelectProject: (id: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onToast: (message: string) => void;
}

type ProjectTab = 'overview' | 'build' | 'work' | 'team' | 'operate' | 'grow' | 'releases' | 'settings';

const TABS: Array<{ id: ProjectTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'build', label: 'Build & preview' },
  { id: 'work', label: 'Work' },
  { id: 'team', label: 'Team & agents' },
  { id: 'operate', label: 'Operate' },
  { id: 'grow', label: 'Grow' },
  { id: 'releases', label: 'Releases' },
  { id: 'settings', label: 'Settings' },
];

function healthTone(project: ProjectSummary): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (project.health === 'healthy') return 'ok';
  if (project.health === 'attention') return 'wait';
  if (project.health === 'blocked') return 'stop';
  return 'neutral';
}


function StatGrid({ detail }: { detail: ProjectDetail }) {
  return (
    <div className="tj-project-stat-grid">
      {detail.metrics.slice(0, 4).map((metric) => (
        <div className="tj-project-stat" key={metric.label}>
          <span>{metric.label}</span>
          <strong>{metric.value}</strong>
          <small>{metric.note} · {metric.freshness}</small>
        </div>
      ))}
    </div>
  );
}

function TaskList({ detail, onNavigate }: { detail: ProjectDetail; onNavigate: (screen: ScreenId) => void }) {
  if (detail.tasks.length === 0) return <p className="tj-empty-note">No tasks yet. Ask TEJAURA to define the first outcome for this project.</p>;
  return (
    <div className="tj-list">
      {detail.tasks.map((task) => (
        <div className="tj-list-row" key={task.id}>
          <div>
            <strong>{task.title}</strong>
            <small>{task.owner} · due {task.due} · {task.priority}</small>
          </div>
          <StatusPill tone={task.status === 'done' ? 'ok' : task.status === 'running' ? 'accent' : task.status === 'blocked' ? 'stop' : 'wait'}>
            {task.status}
          </StatusPill>
        </div>
      ))}
      <div style={{ paddingTop: 10 }}>
        <Button variant="quiet" onClick={() => onNavigate('scheduling')}>Open central schedule <ArrowUpRight size={12} /></Button>
      </div>
    </div>
  );
}

function ScheduleList({ detail, onNavigate }: { detail: ProjectDetail; onNavigate: (screen: ScreenId) => void }) {
  if (detail.schedules.length === 0) return <p className="tj-empty-note">No recurring work yet. Create a schedule from Schedules & Operations.</p>;
  return (
    <div className="tj-list">
      {detail.schedules.map((schedule) => (
        <div className="tj-list-row" key={schedule.id}>
          <div>
            <strong>{schedule.title}</strong>
            <small>{schedule.cadence} · next {schedule.next} · {schedule.owner}{schedule.approval ? ' · approval' : ''}</small>
            {schedule.lastError && <small>{schedule.lastError}</small>}
          </div>
          <StatusPill tone={schedule.status === 'active' ? 'ok' : schedule.status === 'attention' ? 'wait' : 'neutral'}>{schedule.status}</StatusPill>
        </div>
      ))}
      <div style={{ paddingTop: 10 }}>
        <Button variant="quiet" onClick={() => onNavigate('scheduling')}>Manage schedules <ArrowUpRight size={12} /></Button>
      </div>
    </div>
  );
}

function IncidentList({ detail }: { detail: ProjectDetail }) {
  if (detail.incidents.length === 0) return <p className="tj-empty-note">No open incidents in this sample project.</p>;
  return (
    <div className="tj-list">
      {detail.incidents.map((incident) => (
        <div className="tj-list-row" key={incident.id}>
          <div>
            <strong>{incident.title}</strong>
            <small>{incident.severity} · {incident.status} · opened {incident.opened} · {incident.owner}</small>
          </div>
          <StatusPill tone={incident.severity === 'SEV2' ? 'stop' : 'wait'}>{incident.severity}</StatusPill>
        </div>
      ))}
    </div>
  );
}

function draftDetailFor(project: ProjectSummary): ProjectDetail {
  return {
    projectId: project.id,
    focus: 'Define the first outcome',
    focusNote: 'This is a local draft. The workspace is ready, but no backend project, repository, or deployment exists yet.',
    tasks: [],
    schedules: [],
    incidents: [],
    team: [],
    files: [],
    releases: [],
    metrics: [
      { label: 'Tasks', value: '0', note: 'No work started', source: 'Local draft', freshness: 'fresh' },
      { label: 'Schedules', value: '0', note: 'No recurring work', source: 'Local draft', freshness: 'fresh' },
      { label: 'Open incidents', value: '0', note: 'No monitoring connected', source: 'Local draft', freshness: 'fresh' },
    ],
    seo: [{ label: 'Indexed pages', value: '0', note: 'Draft project; not indexed' }],
    support: [{ label: 'Open conversations', value: '0', note: 'Support inbox not connected' }],
    integrations: ['Local preview server (reference only)'],
    permissions: ['Owner: full control', 'No agents assigned'],
    activity: [{ time: 'Just now', text: 'Local draft project created.', owner: 'Owner' }],
  };
}

function ProjectChat({ project, onNavigate, onToast }: { project: ProjectSummary; onNavigate: (screen: ScreenId) => void; onToast: (message: string) => void }) {
  const [messages, setMessages] = useState<Array<{ id: string; role: 'owner' | 'tejaura'; body: string }>>([
    {
      id: 'project-chat-intro',
      role: 'tejaura',
      body: `This chat is scoped to ${project.name}. I can help plan work, inspect the preview, prepare schedules, or review project evidence.`,
    },
  ]);
  const [draft, setDraft] = useState('');

  function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const lower = text.toLowerCase();
    const reply = lower.includes('schedule')
      ? `I can prepare a schedule for ${project.name}. Open Schedules & Operations to review the draft before it is activated.`
      : lower.includes('preview') || lower.includes('design') || lower.includes('website')
        ? `The live preview for ${project.name} is in Build & preview. Open the visual construction workspace to inspect and change the current implementation.`
        : `I have the ${project.name} context. In the connected product I would prepare a scoped plan, check verified capabilities, and request owner approval before external effects.`;
    setMessages((current) => [
      ...current,
      { id: `owner-${Date.now()}`, role: 'owner', body: text },
      { id: `tejaura-${Date.now()}`, role: 'tejaura', body: reply },
    ]);
    setDraft('');
    onToast('Local project chat only — no model or agent was called.');
  }

  return (
    <section className="tj-project-wide-panel tj-project-chat-panel">
      <div className="tj-section-title"><h2>Project chat</h2><span>Scoped to {project.name}</span></div>
      <div className="tj-project-chat-log" role="log" aria-live="polite" aria-label={`${project.name} project chat`}>
        {messages.map((message) => (
          <div key={message.id} className={message.role === 'owner' ? 'tj-project-chat-message is-owner' : 'tj-project-chat-message'}>
            <span>{message.role === 'owner' ? 'RP' : 'T'}</span>
            <p>{message.body}</p>
          </div>
        ))}
      </div>
      <form className="tj-project-chat-composer" onSubmit={send}>
        <label htmlFor="project-chat-input" className="tj-sr-only">Project chat message</label>
        <input id="project-chat-input" aria-label="Project chat message" placeholder={`Ask about ${project.name}…`} value={draft} onChange={(event) => setDraft(event.target.value)} />
        <Button type="submit" variant="primary" disabled={!draft.trim()}>Send</Button>
      </form>
      <div className="tj-inline-actions" style={{ marginTop: 10 }}>
        <Button variant="quiet" onClick={() => onNavigate('chats')}><MessageSquare size={13} /> Open full chat</Button>
        <Button variant="quiet" onClick={() => onNavigate('scheduling')}><CalendarClock size={13} /> Open central schedule</Button>
      </div>
      <p className="tj-empty-note" style={{ marginTop: 8 }}>Local prototype only. No model, agent, approval, or audit service is connected.</p>
    </section>
  );
}

export function ProjectScreen({ projectId, projects, onSelectProject, onNavigate, onToast }: ProjectScreenProps) {
  const project = projects.find((item) => item.id === projectId) ?? projects[0]!;
  const detail = PROJECT_DETAILS[project.id] ?? draftDetailFor(project);
  const [tab, setTab] = useState<ProjectTab>('overview');
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [previewKey, setPreviewKey] = useState(0);
  const design = useMemo(() => designForProject(project), [project]);
  const tone = healthTone(project);

  return (
    <>
      <header className="tj-project-header">
        <div className="tj-project-header-inner">
          <div className="tj-project-title-row">
            <div>
              <p className="tj-kicker">{project.kind} · {project.stage}</p>
              <h1>{project.name}</h1>
              <p>{project.summary}</p>
              <div className="tj-inline-actions" style={{ marginTop: 14 }}>
                <span className="tj-project-live"><Globe2 size={12} aria-hidden="true" /> {project.liveUrl}</span>
                <StatusPill tone={tone}>{project.status}</StatusPill>
              </div>
            </div>
            <div className="tj-page-actions">
              <Button variant="primary" onClick={() => setTab('build')}>
                <ExternalLink size={14} aria-hidden="true" /> Open live preview
              </Button>
              <Button onClick={() => onNavigate('chats')}>
                <MessageSquare size={14} aria-hidden="true" /> Project chat
              </Button>
              <Button onClick={() => onToast('Opening the project is not connected in this visual prototype.')}>
                <ArrowUpRight size={14} aria-hidden="true" /> Open project
              </Button>
            </div>
          </div>

          <div className="tj-project-tabs" role="tablist" aria-label="Project workspace sections">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`project-tab-${item.id}`}
                aria-selected={tab === item.id}
                aria-controls={`project-panel-${item.id}`}
                className="tj-project-tab"
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="tj-project-body">
        {tab === 'overview' && (
          <div className="tj-project-grid" id="project-panel-overview" role="tabpanel" aria-labelledby="project-tab-overview">
            <div className="tj-project-stack">
              <section className="tj-project-focus">
                <p className="tj-kicker">Current focus</p>
                <h2>{detail.focus}</h2>
                <p>{detail.focusNote}</p>
                <div className="tj-inline-actions" style={{ marginTop: 12 }}>
                  <Button variant="primary" onClick={() => setTab('build')}>Inspect the live preview</Button>
                  <Button onClick={() => onNavigate('chats')}>Ask TEJAURA</Button>
                </div>
              </section>

              <section className="tj-project-preview-card" aria-label="Live project preview">
                <div className="tj-project-preview-bar">
                  <strong>Live preview</strong>
                  <span>{project.liveUrl} · current implementation</span>
                </div>
                <div className="tj-project-preview-canvas">
                  <DesignPreview key={previewKey} state={design} viewport="desktop" projectName={project.name} compactChrome />
                </div>
              </section>

              <div className="tj-project-two-col">
                <section className="tj-project-wide-panel">
                  <div className="tj-section-title"><h2>Current tasks</h2><span>{detail.tasks.length} in view</span></div>
                  <TaskList detail={detail} onNavigate={onNavigate} />
                </section>
                <section className="tj-project-wide-panel">
                  <div className="tj-section-title"><h2>Recurring work</h2><span>{detail.schedules.length} schedules</span></div>
                  <ScheduleList detail={detail} onNavigate={onNavigate} />
                </section>
              </div>
            </div>

            <aside className="tj-project-side">
              <section className="tj-panel tj-panel-pad">
                <div className="tj-section-title"><h2>Project pulse</h2><span>{project.updated}</span></div>
                <StatGrid detail={detail} />
              </section>
              <section className="tj-panel tj-panel-pad">
                <div className="tj-section-title"><h2>Needs attention</h2><span>{detail.incidents.length} open</span></div>
                <IncidentList detail={detail} />
              </section>
              <section className="tj-panel tj-panel-pad">
                <div className="tj-section-title"><h2>Team</h2><span>{detail.team.length} assigned</span></div>
                <div className="tj-list">
                  {detail.team.slice(0, 4).map((member) => (
                    <div className="tj-list-row" key={member.id}>
                      <div><strong>{member.name}</strong><small>{member.role} · {member.autonomy}</small></div>
                      <StatusPill tone={member.status === 'active' ? 'ok' : member.status === 'attention' ? 'wait' : 'neutral'}>{member.status}</StatusPill>
                    </div>
                  ))}
                </div>
              </section>
              <section className="tj-panel tj-panel-pad">
                <div className="tj-section-title"><h2>Project switcher</h2><span>Portfolio</span></div>
                <div className="tj-list">
                  {projects.filter((item) => item.id !== project.id).slice(0, 3).map((item) => (
                    <button key={item.id} type="button" className="tj-list-row" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left' }} onClick={() => onSelectProject(item.id)}>
                      <span><strong>{item.name}</strong><small>{item.kind} · {item.status}</small></span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        )}

        {tab === 'build' && (
          <div className="tj-project-tabpanel" id="project-panel-build" role="tabpanel" aria-labelledby="project-tab-build">
            <section className="tj-project-wide-panel">
              <div className="tj-section-title">
                <h2>Live visual construction</h2>
                <span>{project.liveUrl} · rendered locally</span>
              </div>
              <div className="tj-inline-actions" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
                <div className="tj-segmented" aria-label="Preview viewport">
                  <button type="button" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')}><Monitor size={12} /> Desktop</button>
                  <button type="button" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')}><Smartphone size={12} /> Mobile</button>
                </div>
                <div className="tj-inline-actions">
                  <Button onClick={() => setPreviewKey((current) => current + 1)}><RefreshCw size={13} /> Refresh preview</Button>
                  <Button variant="primary" onClick={() => onNavigate('studio')}><Sparkles size={13} /> Open Studio</Button>
                </div>
              </div>
              <div className="tj-design-canvas" style={{ padding: 0 }}>
                <DesignPreview key={previewKey} state={design} viewport={viewport} projectName={project.name} />
              </div>
              <p className="tj-empty-note" style={{ marginTop: 14 }}>
                This preview renders the current local implementation and responds to real state changes. Writing back to a
                backend project, publishing, and deployment are not connected in this visual prototype.
              </p>
            </section>
            <div className="tj-project-two-col">
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Design versions</h2><span>Restore is local</span></div>
                <div className="tj-version-list">
                  {DESIGN_VERSIONS.map((version) => (
                    <div className="tj-version-row" key={version.id}>
                      <span><strong>{version.label}</strong><small>{version.note} · {version.time}</small></span>
                      <button type="button" onClick={() => onToast(`Sample only — ${version.label} was not restored.`)}>Restore</button>
                    </div>
                  ))}
                </div>
              </section>
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Build checks</h2><span>Prototype evidence</span></div>
                <div className="tj-a11y-list">
                  <div className="tj-a11y-item"><ShieldCheck size={12} /><span>Owner approval required before publish or deploy.</span></div>
                  <div className="tj-a11y-item"><FileText size={12} /><span>Version history is local to this preview.</span></div>
                  <div className="tj-a11y-item"><Globe2 size={12} /><span>Live URL is a sample label, not a connected host.</span></div>
                </div>
              </section>
            </div>
          </div>
        )}

        {tab === 'work' && (
          <div className="tj-project-tabpanel" id="project-panel-work" role="tabpanel" aria-labelledby="project-tab-work">
            <div className="tj-project-two-col">
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Tasks</h2><span>{detail.tasks.length} current</span></div>
                <TaskList detail={detail} onNavigate={onNavigate} />
              </section>
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Schedules</h2><span>{detail.schedules.length} recurring</span></div>
                <ScheduleList detail={detail} onNavigate={onNavigate} />
              </section>
            </div>
            <ProjectChat project={project} onNavigate={onNavigate} onToast={onToast} />
          </div>
        )}

        {tab === 'team' && (
          <div className="tj-project-tabpanel" id="project-panel-team" role="tabpanel" aria-labelledby="project-tab-team">
            <div className="tj-project-two-col">
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Assigned team</h2><span>{detail.team.length} agents</span></div>
                <div className="tj-list">
                  {detail.team.map((member) => (
                    <div className="tj-list-row" key={member.id}>
                      <div><strong>{member.name}</strong><small>{member.role} · autonomy {member.autonomy}</small></div>
                      <StatusPill tone={member.status === 'active' ? 'ok' : member.status === 'attention' ? 'wait' : 'neutral'}>{member.status}</StatusPill>
                    </div>
                  ))}
                </div>
              </section>
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Project permissions</h2><span>Owner controlled</span></div>
                <div className="tj-list">
                  {detail.permissions.map((permission) => (
                    <div className="tj-list-row" key={permission}><span><strong>{permission}</strong></span><ShieldCheck size={13} aria-hidden="true" /></div>
                  ))}
                </div>
              </section>
            </div>
            <section className="tj-project-wide-panel">
              <div className="tj-section-title"><h2>Capability coverage</h2><span>Installed, tested, enabled</span></div>
              <p>Project agents can only use capabilities installed in the Module & Agent Center, tested on this host, enabled for this project, and permitted by the owner policy.</p>
              <div className="tj-inline-actions" style={{ marginTop: 12 }}>
                <Button variant="primary" onClick={() => onNavigate('modules')}><Users size={13} /> Manage agents and modules</Button>
              </div>
            </section>
          </div>
        )}

        {tab === 'operate' && (
          <div className="tj-project-tabpanel" id="project-panel-operate" role="tabpanel" aria-labelledby="project-tab-operate">
            <div className="tj-project-two-col">
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Monitoring</h2><span>Sample signals</span></div>
                <StatGrid detail={detail} />
              </section>
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Incidents</h2><span>{detail.incidents.length} open</span></div>
                <IncidentList detail={detail} />
              </section>
            </div>
            <section className="tj-project-wide-panel">
              <div className="tj-section-title"><h2>Activity</h2><span>Recent project events</span></div>
              <div className="tj-list">
                {detail.activity.map((item) => (
                  <div className="tj-list-row" key={`${item.time}-${item.text}`}>
                    <div><strong>{item.text}</strong><small>{item.owner} · {item.time} ago</small></div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'grow' && (
          <div className="tj-project-tabpanel" id="project-panel-grow" role="tabpanel" aria-labelledby="project-tab-grow">
            <div className="tj-project-two-col">
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>SEO and content</h2><span>Evidence labelled</span></div>
                <div className="tj-list">
                  {detail.seo.map((item) => (
                    <div className="tj-list-row" key={item.label}><div><strong>{item.label}</strong><small>{item.note}</small></div><strong>{item.value}</strong></div>
                  ))}
                </div>
              </section>
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Customer support</h2><span>Source-aware</span></div>
                <div className="tj-list">
                  {detail.support.map((item) => (
                    <div className="tj-list-row" key={item.label}><div><strong>{item.label}</strong><small>{item.note}</small></div><strong>{item.value}</strong></div>
                  ))}
                </div>
              </section>
            </div>
            <section className="tj-project-wide-panel">
              <div className="tj-section-title"><h2>Growth metrics</h2><span>Sample values, not production claims</span></div>
              <StatGrid detail={detail} />
              <p className="tj-empty-note" style={{ marginTop: 12 }}>A metric without a source, timestamp, window, and freshness state is shown as missing, not green.</p>
            </section>
          </div>
        )}

        {tab === 'releases' && (
          <div className="tj-project-tabpanel" id="project-panel-releases" role="tabpanel" aria-labelledby="project-tab-releases">
            <section className="tj-project-wide-panel">
              <div className="tj-section-title"><h2>Release history</h2><span>Approval-gated</span></div>
              <div className="tj-list">
                {detail.releases.map((release) => (
                  <div className="tj-list-row" key={release.id}>
                    <div><strong>{release.version} · {release.environment}</strong><small>{release.note} · {release.date}</small></div>
                    <StatusPill tone={release.status === 'live' ? 'ok' : release.status === 'failed' ? 'stop' : release.status === 'rolled-back' ? 'wait' : 'neutral'}>{release.status}</StatusPill>
                  </div>
                ))}
              </div>
            </section>
            <section className="tj-project-wide-panel">
              <div className="tj-section-title"><h2>Owner gate</h2><span>No self-approval</span></div>
              <p>Production deployment, public publishing, and credential changes require owner approval with a recorded scope, version, and rollback plan.</p>
              <div className="tj-inline-actions" style={{ marginTop: 12 }}>
                <Button variant="primary" onClick={() => onToast('Sample only — no release was approved.')}>Review release gate</Button>
                <Button onClick={() => onNavigate('settings')}>Open settings</Button>
              </div>
            </section>
          </div>
        )}

        {tab === 'settings' && (
          <div className="tj-project-tabpanel" id="project-panel-settings" role="tabpanel" aria-labelledby="project-tab-settings">
            <div className="tj-project-two-col">
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Integrations</h2><span>Reference only</span></div>
                <div className="tj-list">
                  {detail.integrations.map((integration) => (
                    <div className="tj-list-row" key={integration}><strong>{integration}</strong><StatusPill tone="neutral">sample</StatusPill></div>
                  ))}
                </div>
              </section>
              <section className="tj-project-wide-panel">
                <div className="tj-section-title"><h2>Permissions</h2><span>Owner controlled</span></div>
                <div className="tj-list">
                  {detail.permissions.map((permission) => (
                    <div className="tj-list-row" key={permission}><strong>{permission}</strong></div>
                  ))}
                </div>
              </section>
            </div>
            <section className="tj-project-wide-panel">
              <div className="tj-section-title"><h2>Project boundary</h2><span>No cross-project access</span></div>
              <p>Project data, memory, team assignments, and permissions stay scoped to this project. Central Operations can coordinate the portfolio but cannot expose one project's private context inside another.</p>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
