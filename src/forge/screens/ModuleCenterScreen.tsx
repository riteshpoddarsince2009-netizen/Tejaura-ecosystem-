import { useMemo, useState } from 'react';
import { Download, Package, Search, ShieldAlert, Trash2, Users, X } from 'lucide-react';
import { SAMPLE_AGENTS } from '../data.ts';
import { MODULES, MODULE_CATEGORIES } from '../redesign-data.ts';
import type { ModulePackage, ModuleState } from '../redesign-data.ts';
import type { Agent } from '../types.ts';
import { Button, cn } from '../components/Ui.tsx';

interface ModuleCenterScreenProps {
  onToast: (message: string) => void;
}

type ModuleView = 'modules' | 'agents';

const STATE_FILTERS: Array<{ id: 'all' | ModuleState; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'discovered', label: 'Discovered' },
  { id: 'installed', label: 'Installed' },
  { id: 'tested', label: 'Tested' },
  { id: 'enabled', label: 'Enabled' },
  { id: 'operational', label: 'Operational' },
  { id: 'update-available', label: 'Update' },
];

function stateLabel(state: ModuleState): string {
  if (state === 'update-available') return 'Update available';
  return state.charAt(0).toUpperCase() + state.slice(1);
}

function stateClass(state: ModuleState): string {
  if (state === 'operational' || state === 'enabled') return 'is-operational';
  if (state === 'tested' || state === 'update-available') return 'is-tested';
  if (state === 'incompatible') return 'is-incompatible';
  return '';
}

function agentClass(agent: Agent): string {
  return agent.health === 'Healthy' ? 'is-operational' : 'is-tested';
}

function nextAction(state: ModuleState): { label: string; next: ModuleState; detail: string } | null {
  if (state === 'discovered') return { label: 'Download package', next: 'downloaded', detail: 'Package downloaded into the isolated sandbox. No code executed.' };
  if (state === 'downloaded') return { label: 'Install dependencies', next: 'installed', detail: 'Dependencies installed in the sandbox. Capabilities are not enabled.' };
  if (state === 'installed') return { label: 'Run capability test', next: 'tested', detail: 'Capability test completed. Review permissions before enabling.' };
  if (state === 'tested') return { label: 'Enable for project', next: 'enabled', detail: 'Enabled for the selected project. It is still not operational until a successful run.' };
  if (state === 'enabled') return { label: 'Mark operational', next: 'operational', detail: 'Capability registry now reports operational for the assigned project.' };
  if (state === 'update-available') return { label: 'Install update', next: 'tested', detail: 'Update installed in the sandbox and re-tested. Enable again after review.' };
  return null;
}

export function ModuleCenterScreen({ onToast }: ModuleCenterScreenProps) {
  const [view, setView] = useState<ModuleView>('modules');
  const [category, setCategory] = useState('All capabilities');
  const [agentDepartment, setAgentDepartment] = useState('All agents');
  const [stateFilter, setStateFilter] = useState<'all' | ModuleState>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(MODULES[0]!.id);
  const [selectedAgentId, setSelectedAgentId] = useState(SAMPLE_AGENTS[0]!.id);
  const [detailOpen, setDetailOpen] = useState(false);
  const [modules, setModules] = useState<ModulePackage[]>(MODULES);
  const [audit, setAudit] = useState<string[]>([
    'SEO Strategist installed in sandbox · 22 Nov 10:14',
    'Design Systems Agent capability test passed · 22 Nov 09:48',
  ]);

  const departments = useMemo(() => ['All agents', ...Array.from(new Set(SAMPLE_AGENTS.map((agent) => agent.department)))], []);
  const visible = useMemo(
    () =>
      modules.filter((module) => {
        const matchesCategory = category === 'All capabilities' || module.category === category;
        const matchesState = stateFilter === 'all' || module.state === stateFilter;
        const matchesQuery = !query || `${module.name} ${module.summary} ${module.capabilities.join(' ')}`.toLowerCase().includes(query.toLowerCase());
        return matchesCategory && matchesState && matchesQuery;
      }),
    [modules, category, stateFilter, query],
  );
  const visibleAgents = useMemo(
    () =>
      SAMPLE_AGENTS.filter((agent) => {
        const matchesDepartment = agentDepartment === 'All agents' || agent.department === agentDepartment;
        const matchesQuery = !query || `${agent.name} ${agent.role} ${agent.currentTask}`.toLowerCase().includes(query.toLowerCase());
        return matchesDepartment && matchesQuery;
      }),
    [agentDepartment, query],
  );
  const selected = modules.find((module) => module.id === selectedId) ?? visible[0] ?? modules[0]!;
  const selectedAgent = SAMPLE_AGENTS.find((agent) => agent.id === selectedAgentId) ?? SAMPLE_AGENTS[0]!;
  const action = nextAction(selected.state);

  function switchView(next: ModuleView) {
    setView(next);
    setQuery('');
    setDetailOpen(false);
  }

  function advance() {
    if (!action) return;
    setModules((current) => current.map((module) => (module.id === selected.id ? { ...module, state: action.next } : module)));
    setAudit((current) => [`${selected.name}: ${action.detail}`, ...current]);
    onToast('Local prototype only — no package was downloaded or executed.');
  }

  function disableModule() {
    setModules((current) => current.map((module) => (module.id === selected.id ? { ...module, state: 'installed' } : module)));
    setAudit((current) => [`${selected.name}: disabled for the selected project.`, ...current]);
    onToast('Local prototype only — the module was disabled in the sample inventory.');
  }

  function uninstall() {
    setModules((current) => current.map((module) => (module.id === selected.id ? { ...module, state: 'discovered' } : module)));
    setAudit((current) => [`${selected.name}: uninstalled from the local prototype inventory.`, ...current]);
    onToast('Local inventory updated. No package was removed from a host.');
  }

  return (
    <div className="tj-module-layout">
      <aside className="tj-module-filters" aria-label={view === 'modules' ? 'Capability categories' : 'Agent departments'}>
        <h1 style={{ fontFamily: 'var(--tj-font-display)', fontSize: 30, fontWeight: 400, lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 4 }}>Modules &amp; Agents</h1>
        <p className="tj-body-copy" style={{ fontSize: 11, marginBottom: 14 }}>Discover, verify, test, enable, and govern.</p>
        <div className="tj-module-filter-list">
          {view === 'modules' ? MODULE_CATEGORIES.map((item) => (
            <button key={item} type="button" className="tj-module-filter-button" aria-pressed={category === item} onClick={() => setCategory(item)}>
              {item}
            </button>
          )) : departments.map((item) => (
            <button key={item} type="button" className="tj-module-filter-button" aria-pressed={agentDepartment === item} onClick={() => setAgentDepartment(item)}>
              {item}
            </button>
          ))}
        </div>
      </aside>

      <section className="tj-module-main" aria-label={view === 'modules' ? 'Capability catalog' : 'Installed agents'}>
        <div className="tj-segmented" aria-label="Modules and agents view" style={{ marginBottom: 12 }}>
          <button type="button" aria-pressed={view === 'modules'} onClick={() => switchView('modules')}><Package size={12} /> Modules</button>
          <button type="button" aria-pressed={view === 'agents'} onClick={() => switchView('agents')}><Users size={12} /> Installed agents</button>
        </div>
        <div className="tj-module-search">
          <Search size={14} aria-hidden="true" />
          <input aria-label={view === 'modules' ? 'Search modules' : 'Search agents'} placeholder={view === 'modules' ? 'Search capabilities…' : 'Search installed agents…'} value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        {view === 'modules' ? (
          <>
            <div className="tj-module-toolbar" style={{ marginTop: 12 }}>
              <div className="tj-module-state-filter" aria-label="Capability state filter">
                {STATE_FILTERS.map((item) => (
                  <button key={item.id} type="button" aria-pressed={stateFilter === item.id} onClick={() => setStateFilter(item.id)}>{item.label}</button>
                ))}
              </div>
              <span className="tj-mono" style={{ fontSize: 10, color: 'var(--tj-ink-3)' }}>{visible.length} capabilities</span>
            </div>
            <div className="tj-module-list">
              {visible.map((module) => (
                <button key={module.id} type="button" className={cn('tj-module-row', module.id === selected.id && 'is-active')} onClick={() => { setSelectedId(module.id); setDetailOpen(true); }}>
                  <span>
                    <h3>{module.name}</h3>
                    <p>{module.summary}</p>
                    <small>{module.category} · v{module.version} · {module.publisher}</small>
                  </span>
                  <span className={cn('tj-module-state', stateClass(module.state))}>{stateLabel(module.state)}</span>
                </button>
              ))}
              {visible.length === 0 && <p className="tj-empty-note">No capability matches this filter. Try another category or state.</p>}
            </div>
          </>
        ) : (
          <div className="tj-module-list" style={{ marginTop: 12 }}>
            {visibleAgents.map((agent) => (
              <button key={agent.id} type="button" className={cn('tj-module-row', agent.id === selectedAgent.id && 'is-active')} onClick={() => { setSelectedAgentId(agent.id); setDetailOpen(true); }}>
                <span>
                  <h3>{agent.name}</h3>
                  <p>{agent.role}</p>
                  <small>{agent.department} · {agent.autonomy} · {agent.currentTask}</small>
                </span>
                <span className={cn('tj-module-state', agentClass(agent))}>{agent.health}</span>
              </button>
            ))}
            {visibleAgents.length === 0 && <p className="tj-empty-note">No installed agent matches this filter.</p>}
          </div>
        )}
      </section>

      {view === 'modules' ? (
        <aside className={cn('tj-module-detail', detailOpen && 'is-open')} aria-label="Selected capability">
          <div className="tj-inline-actions" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <span className={cn('tj-module-state', stateClass(selected.state))}>{stateLabel(selected.state)}</span>
            <span className="tj-inline-actions">
              <button type="button" className="tj-icon-btn tj-module-detail-close" aria-label="Close module details" onClick={() => setDetailOpen(false)}><X size={14} aria-hidden="true" /></button>
              <Package size={16} aria-hidden="true" />
            </span>
          </div>
          <h2>{selected.name}</h2>
          <p>{selected.summary}</p>

          <div className="tj-module-meta">
            <div className="tj-module-meta-row"><span>Version</span><strong>{selected.version}</strong></div>
            <div className="tj-module-meta-row"><span>Source</span><strong>{selected.source}</strong></div>
            <div className="tj-module-meta-row"><span>Integrity</span><strong>{selected.integrity}</strong></div>
            <div className="tj-module-meta-row"><span>Compatibility</span><strong>{selected.compatibility}</strong></div>
            <div className="tj-module-meta-row"><span>Dependencies</span><strong>{selected.dependencies.join(', ')}</strong></div>
            <div className="tj-module-meta-row"><span>Project scope</span><strong>{selected.projectScope}</strong></div>
            <div className="tj-module-meta-row"><span>Last test</span><strong>{selected.lastTest}</strong></div>
          </div>

          <div style={{ marginTop: 16 }}>
            <p className="tj-control-label">Requested permissions</p>
            <div className="tj-module-permissions">
              {selected.permissions.map((permission) => (
                <div className="tj-module-permission" key={permission.label}>
                  <span>{permission.label}</span>
                  <span className={cn('tj-risk', `tj-risk-${permission.risk}`)}>{permission.risk}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <p className="tj-control-label">Capabilities</p>
            <div className="tj-tag-row">
              {selected.capabilities.map((capability) => <span className="tj-tag" key={capability}>{capability}</span>)}
            </div>
          </div>

          <div className="tj-inline-actions" style={{ marginTop: 16 }}>
            {action ? (
              <Button variant="primary" onClick={advance}><Download size={13} /> {action.label}</Button>
            ) : (
              <Button variant="primary" disabled><ShieldAlert size={13} /> Incompatible</Button>
            )}
            {(selected.state === 'enabled' || selected.state === 'operational') && (
              <Button variant="quiet" onClick={disableModule}>Disable</Button>
            )}
            <Button variant="quiet" onClick={uninstall}><Trash2 size={13} /> Uninstall</Button>
          </div>
          {selected.state !== 'operational' && selected.state !== 'incompatible' && (
            <p className="tj-body-copy" style={{ fontSize: 10, marginTop: 8 }}>
              <X size={11} aria-hidden="true" /> Downloaded or installed does not mean operational. Complete testing, project assignment, and owner review first.
            </p>
          )}

          <div className="tj-module-audit">
            <h3>Installation and update audit</h3>
            {audit.slice(0, 5).map((entry, index) => (
              <p key={`${entry}-${index}`}>{entry}</p>
            ))}
          </div>
        </aside>
      ) : (
        <aside className={cn('tj-module-detail', detailOpen && 'is-open')} aria-label="Selected agent">
          <div className="tj-inline-actions" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <span className={cn('tj-module-state', agentClass(selectedAgent))}>{selectedAgent.health}</span>
            <span className="tj-inline-actions">
              <button type="button" className="tj-icon-btn tj-module-detail-close" aria-label="Close agent details" onClick={() => setDetailOpen(false)}><X size={14} aria-hidden="true" /></button>
              <Users size={16} aria-hidden="true" />
            </span>
          </div>
          <h2>{selectedAgent.name}</h2>
          <p>{selectedAgent.role}</p>
          <div className="tj-module-meta">
            <div className="tj-module-meta-row"><span>Department</span><strong>{selectedAgent.department}</strong></div>
            <div className="tj-module-meta-row"><span>Autonomy</span><strong>{selectedAgent.autonomy}</strong></div>
            <div className="tj-module-meta-row"><span>Current assignment</span><strong>{selectedAgent.currentTask}</strong></div>
            <div className="tj-module-meta-row"><span>Evidence</span><strong>{selectedAgent.evidence}</strong></div>
            <div className="tj-module-meta-row"><span>Project scope</span><strong>AI ATLAS</strong></div>
          </div>
          <div style={{ marginTop: 14 }}>
            <p className="tj-control-label">Permitted actions</p>
            <div className="tj-list">
              {selectedAgent.permitted.map((actionItem) => (
                <div className="tj-list-row" key={actionItem}><strong>{actionItem}</strong><span className="tj-tag">scoped</span></div>
              ))}
            </div>
          </div>
          <div className="tj-inline-actions" style={{ marginTop: 14 }}>
            <Button variant="primary" onClick={() => onToast('Sample only — the agent was not paused.')}>Pause agent</Button>
            <Button onClick={() => onToast('Sample only — no authority change was recorded.')}>Review authority</Button>
          </div>
          <p className="tj-body-copy" style={{ fontSize: 10, marginTop: 10 }}>No agent can approve its own work. Owner approval remains the L4 gate.</p>
        </aside>
      )}
    </div>
  );
}
