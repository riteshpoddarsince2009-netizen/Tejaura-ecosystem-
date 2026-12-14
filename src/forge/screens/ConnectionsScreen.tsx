import '../connections.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Database,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TestTube2,
  X,
} from 'lucide-react';
import {
  CONNECTION_CAPABILITIES,
  PROVIDER_OPTIONS,
  SAMPLE_CONNECTIONS,
  SAMPLE_MODELS,
  SAMPLE_ROUTING_ASSIGNMENTS,
  SAMPLE_VAULT_REFERENCES,
} from '../connections-data.ts';
import { Button, SampleBadge, SectionHead, StatusPill, cn } from '../components/Ui.tsx';
import type {
  ConnectionHealth,
  MetadataSource,
  ProviderConnection,
  ProviderId,
  RegisteredModel,
  ValidationStage,
} from '../types.ts';

type ConnectionsTab = 'connections' | 'models' | 'vault' | 'routing';

const TABS: Array<{ id: ConnectionsTab; label: string; count?: number }> = [
  { id: 'connections', label: 'Connections', count: SAMPLE_CONNECTIONS.length },
  { id: 'models', label: 'Model registry', count: SAMPLE_MODELS.length },
  { id: 'vault', label: 'Secret Vault', count: SAMPLE_VAULT_REFERENCES.length },
  { id: 'routing', label: 'Routing preview' },
];

function healthTone(health: ConnectionHealth): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (health === 'healthy') return 'ok';
  if (health === 'degraded' || health === 'needs-validation') return 'wait';
  if (health === 'invalid') return 'stop';
  return 'neutral';
}

function healthLabel(health: ConnectionHealth): string {
  if (health === 'needs-validation') return 'Needs validation';
  return health.charAt(0).toUpperCase() + health.slice(1);
}

function stageTone(state: ValidationStage): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (state === 'complete') return 'ok';
  if (state === 'failed') return 'stop';
  if (state === 'not-run') return 'wait';
  return 'neutral';
}

function stageLabel(state: ValidationStage): string {
  if (state === 'complete') return 'Complete';
  if (state === 'failed') return 'Failed';
  if (state === 'not-run') return 'Not run';
  return 'Unsupported';
}

function sourceLabel(source: MetadataSource): string {
  if (source === 'discovered') return 'Discovered';
  if (source === 'owner') return 'Owner-provided';
  return 'Unknown';
}

function modelHealthTone(health: RegisteredModel['health']): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (health === 'healthy') return 'ok';
  if (health === 'degraded') return 'wait';
  if (health === 'offline') return 'stop';
  return 'neutral';
}

function providerMark(connection: ProviderConnection): string {
  if (connection.providerId === 'google-gemini') return 'G';
  if (connection.providerId === 'groq') return 'Q';
  if (connection.providerId === 'local-openai-compatible') return 'L';
  return 'C';
}

function formatContext(value: number | null): string {
  if (value === null) return 'Unknown';
  return new Intl.NumberFormat('en-US').format(value);
}

interface ConnectionsScreenProps {
  onBack: () => void;
  onToast: (message: string) => void;
}

export function ConnectionsScreen({ onBack, onToast }: ConnectionsScreenProps) {
  const [tab, setTab] = useState<ConnectionsTab>('connections');
  const [selectedConnectionId, setSelectedConnectionId] = useState(SAMPLE_CONNECTIONS[0].id);
  const [addOpen, setAddOpen] = useState(false);
  const [providerId, setProviderId] = useState<ProviderId>('groq');
  const [connectionName, setConnectionName] = useState('');
  const [endpoint, setEndpoint] = useState(PROVIDER_OPTIONS[0].endpoint);
  const [selectedCapabilities, setSelectedCapabilities] = useState<string[]>([]);
  const [providerFilter, setProviderFilter] = useState('all');
  const [capabilityFilter, setCapabilityFilter] = useState('all');
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [routingPreview, setRoutingPreview] = useState(false);
  const sheetCloseRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  const selectedConnection =
    SAMPLE_CONNECTIONS.find((connection) => connection.id === selectedConnectionId) ?? SAMPLE_CONNECTIONS[0];

  const filteredModels = useMemo(() => {
    return SAMPLE_MODELS.filter((model) => {
      if (providerFilter !== 'all' && model.connectionId !== providerFilter) return false;
      if (capabilityFilter !== 'all' && !model.capabilities.some((capability) => capability.label === capabilityFilter)) {
        return false;
      }
      return true;
    });
  }, [providerFilter, capabilityFilter]);

  useEffect(() => {
    if (addOpen) sheetCloseRef.current?.focus();
  }, [addOpen]);

  useEffect(() => {
    if (!addOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAddOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !sheetRef.current) return;
      const focusable = Array.from(
        sheetRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previousFocus?.focus();
    };
  }, [addOpen]);

  function selectProvider(nextProviderId: ProviderId) {
    setProviderId(nextProviderId);
    const option = PROVIDER_OPTIONS.find((candidate) => candidate.id === nextProviderId);
    setEndpoint(option?.endpoint ?? '');
  }

  function handleTabKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const index = TABS.findIndex((candidate) => candidate.id === tab);
    const nextIndex =
      event.key === 'ArrowRight' ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
    const nextTab = TABS[nextIndex].id;
    setTab(nextTab);
    const nextButton = event.currentTarget.querySelector<HTMLButtonElement>(`#conn-tab-${nextTab}`);
    nextButton?.focus();
  }

  function submitConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddOpen(false);
    onToast('Sample only — no credential stored and no provider request made.');
  }

  function toggleCapability(capability: string) {
    setSelectedCapabilities((current) =>
      current.includes(capability) ? current.filter((item) => item !== capability) : [...current, capability],
    );
  }

  function openModelsFor(connectionId: string) {
    setProviderFilter(connectionId);
    setCapabilityFilter('all');
    setTab('models');
  }

  const selectedProvider = PROVIDER_OPTIONS.find((option) => option.id === providerId) ?? PROVIDER_OPTIONS[0];

  return (
    <>
      <div className="tj-page-head">
        <p className="tj-eyebrow">Intelligence workspace · provider-independent</p>
        <h1>AI Connections</h1>
        <p>
          Connect providers, verify credentials, discover models, and keep every key in the Secret Vault. This
          workspace is a visual prototype: no provider request, credential storage, or routing is connected.
        </p>
        <div className="tj-status-strip tj-conn-status-strip">
          <span className="tj-status-item">CONNECTIONS <strong>{SAMPLE_CONNECTIONS.length}</strong></span>
          <span className="tj-status-item">MODELS <strong>{SAMPLE_MODELS.length}</strong></span>
          <span className="tj-status-item">VAULT <strong>{SAMPLE_VAULT_REFERENCES.length}</strong></span>
          <span className="tj-status-item">ROUTING <strong>Preview only</strong></span>
        </div>
        <div className="tj-conn-head-actions">
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus size={14} aria-hidden="true" /> Add connection
          </Button>
          <Button onClick={() => setTab('vault')}>
            <LockKeyhole size={14} aria-hidden="true" /> Open Secret Vault
          </Button>
          <Button variant="quiet" onClick={() => onToast('Sample only — no discovery request was made.')}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh discovery
          </Button>
          <SampleBadge />
        </div>
      </div>

      <div className="tj-section tj-conn-section">
        <div className="tj-conn-banner" role="note">
          <ShieldCheck size={16} aria-hidden="true" />
          <div>
            <strong>Prototype boundary.</strong> Every connection, model, and vault reference below is sample
            data. Do not paste a real API key. No secret is stored, revealed, or sent to a provider.
          </div>
        </div>

        <div className="tj-conn-tabs" role="tablist" aria-label="AI Connections views" onKeyDown={handleTabKey}>
          {TABS.map((candidate) => (
            <button
              key={candidate.id}
              id={`conn-tab-${candidate.id}`}
              type="button"
              role="tab"
              aria-selected={tab === candidate.id}
              aria-controls={`conn-panel-${candidate.id}`}
              tabIndex={tab === candidate.id ? 0 : -1}
              className={cn('tj-conn-tab', tab === candidate.id && 'is-active')}
              onClick={() => setTab(candidate.id)}
            >
              {candidate.label}
              {candidate.count !== undefined && <span className="tj-conn-tab-count">{candidate.count}</span>}
            </button>
          ))}
        </div>

        {tab === 'connections' && (
          <div
            id="conn-panel-connections"
            role="tabpanel"
            aria-labelledby="conn-tab-connections"
            className="tj-conn-panel"
          >
            <div className="tj-conn-summary" aria-label="Connection summary">
              <div className="tj-conn-readout"><span>Healthy</span><strong>2</strong><em>Real validation evidence</em></div>
              <div className="tj-conn-readout"><span>Degraded</span><strong>1</strong><em>Probe failed; model not loaded</em></div>
              <div className="tj-conn-readout"><span>Needs validation</span><strong>1</strong><em>Custom draft</em></div>
              <div className="tj-conn-readout"><span>Paid fallback</span><strong>Never</strong><em>No silent fallback</em></div>
            </div>

            <div className="tj-conn-layout">
              <section aria-label="Connection list">
                <SectionHead
                  title="Connections"
                  action={<span className="tj-conn-muted">{SAMPLE_CONNECTIONS.length} records</span>}
                />
                <div className="tj-conn-list">
                  {SAMPLE_CONNECTIONS.map((connection) => (
                    <button
                      key={connection.id}
                      type="button"
                      className={cn('tj-conn-card', connection.id === selectedConnection.id && 'is-active')}
                      aria-pressed={connection.id === selectedConnection.id}
                      onClick={() => {
                        setSelectedConnectionId(connection.id);
                        setTestNotice(null);
                      }}
                    >
                      <span className="tj-conn-mark" aria-hidden="true">{providerMark(connection)}</span>
                      <span className="tj-conn-card-body">
                        <span className="tj-conn-card-top">
                          <strong>{connection.name}</strong>
                          <StatusPill tone={healthTone(connection.health)}>{healthLabel(connection.health)}</StatusPill>
                        </span>
                        <span className="tj-conn-card-meta">
                          {connection.providerLabel} · {connection.modelCount} models · {connection.lastValidated}
                        </span>
                        <span className="tj-conn-card-endpoint">{connection.endpoint || 'Endpoint not configured'}</span>
                        <span className="tj-conn-card-foot">
                          <code>vault:{connection.secretRef}</code>
                          <span>{connection.capabilities.slice(0, 3).join(' · ') || 'No verified capabilities'}</span>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="tj-conn-detail" aria-labelledby="connection-detail-title">
                <div className="tj-conn-detail-head">
                  <div>
                    <p className="tj-eyebrow">{selectedConnection.providerLabel} · connection detail</p>
                    <h2 id="connection-detail-title">{selectedConnection.name}</h2>
                  </div>
                  <StatusPill tone={healthTone(selectedConnection.health)}>
                    {healthLabel(selectedConnection.health)}
                  </StatusPill>
                </div>

                <div className="tj-conn-actions">
                  <Button
                    variant="primary"
                    onClick={() => {
                      setTestNotice(
                        'Prototype only — no provider request was made. The stages above are sample evidence, not a live credential check.',
                      );
                      onToast('Sample only — no provider request was made.');
                    }}
                  >
                    <TestTube2 size={14} aria-hidden="true" /> Test connection
                  </Button>
                  <Button onClick={() => onToast('Sample only — no response test was made.')}>
                    <Sparkles size={14} aria-hidden="true" /> Run response test
                  </Button>
                  <Button onClick={() => onToast('Sample only — no secret was rotated.')}>Rotate secret</Button>
                  <Button variant="quiet" onClick={() => onToast('Sample only — no connection was disabled.')}>
                    Disable
                  </Button>
                  <Button variant="danger" onClick={() => onToast('Sample only — no connection was deleted.')}>
                    Delete
                  </Button>
                </div>
                <p className="tj-conn-action-note">
                  Response test is a separate paid action in production. It sends a tiny prompt and never runs
                  automatically after a credential check.
                </p>
                {testNotice && (
                  <p className="tj-conn-notice" role="status">
                    <CircleAlert size={13} aria-hidden="true" /> {testNotice}
                  </p>
                )}

                <div className="tj-conn-detail-grid">
                  <div className="tj-conn-block">
                    <h3>Credential</h3>
                    <div className="tj-conn-secret">
                      <span className="tj-conn-secret-icon"><LockKeyhole size={15} aria-hidden="true" /></span>
                      <div>
                        <code>vault:{selectedConnection.secretRef}</code>
                        <p>••••••••••••</p>
                        <small>Value never leaves the server. No reveal or copy action exists.</small>
                      </div>
                      <EyeOff size={14} aria-hidden="true" />
                    </div>
                  </div>

                  <div className="tj-conn-block">
                    <h3>Validation stages</h3>
                    <ol className="tj-conn-stages">
                      {selectedConnection.validation.map((stage) => (
                        <li key={stage.label}>
                          <span className={cn('tj-conn-stage-dot', stage.state)} aria-hidden="true">
                            {stage.state === 'complete' ? <Check size={11} /> : null}
                          </span>
                          <span>
                            <strong>{stage.label}</strong>
                            <small>{stage.detail}</small>
                          </span>
                          <StatusPill tone={stageTone(stage.state)}>{stageLabel(stage.state)}</StatusPill>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="tj-conn-block">
                    <h3>Health and usage</h3>
                    <div className="tj-conn-mini-grid">
                      <div><span>Health</span><strong>{healthLabel(selectedConnection.health)}</strong></div>
                      <div><span>Last validated</span><strong>{selectedConnection.lastValidated}</strong></div>
                      <div><span>Latency</span><strong>Not connected</strong></div>
                      <div><span>Usage</span><strong>Not reported</strong></div>
                    </div>
                    <p className="tj-conn-muted-note">
                      Usage is shown only when the provider exposes it. The prototype does not invent a request
                      count or a cost.
                    </p>
                  </div>

                  <div className="tj-conn-block">
                    <h3>Capabilities</h3>
                    <div className="tj-conn-chips">
                      {selectedConnection.capabilities.length > 0 ? (
                        selectedConnection.capabilities.map((capability) => (
                          <span className="tj-conn-chip" key={capability}>{capability}</span>
                        ))
                      ) : (
                        <span className="tj-conn-muted">No verified capabilities. Unknown stays unknown.</span>
                      )}
                    </div>
                    <p className="tj-conn-muted-note">{selectedConnection.notes}</p>
                  </div>
                </div>

                <div className="tj-conn-detail-foot">
                  <Button onClick={() => openModelsFor(selectedConnection.id)}>
                    View {selectedConnection.modelCount} models
                  </Button>
                  <span className="tj-conn-muted">
                    Owner-only connection administration. Agents cannot read a secret or call this surface.
                  </span>
                </div>
              </section>
            </div>
          </div>
        )}

        {tab === 'models' && (
          <div id="conn-panel-models" role="tabpanel" aria-labelledby="conn-tab-models" className="tj-conn-panel">
            <div className="tj-conn-filter-bar">
              <label>
                <span>Provider</span>
                <select value={providerFilter} onChange={(event) => setProviderFilter(event.target.value)}>
                  <option value="all">All providers</option>
                  {SAMPLE_CONNECTIONS.map((connection) => (
                    <option key={connection.id} value={connection.id}>{connection.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Capability</span>
                <select value={capabilityFilter} onChange={(event) => setCapabilityFilter(event.target.value)}>
                  <option value="all">All capabilities</option>
                  {CONNECTION_CAPABILITIES.map((capability) => (
                    <option key={capability} value={capability}>{capability}</option>
                  ))}
                </select>
              </label>
              <span className="tj-conn-muted">{filteredModels.length} models match</span>
            </div>

            <div className="tj-conn-model-list">
              {filteredModels.map((model) => (
                <article className="tj-conn-model" key={model.id} aria-labelledby={`${model.id}-name`}>
                  <div className="tj-conn-model-head">
                    <div>
                      <h3 id={`${model.id}-name`}>{model.name}</h3>
                      <code>{model.providerModelId}</code>
                    </div>
                    <div className="tj-conn-model-badges">
                      <StatusPill tone={model.verification === 'verified' ? 'ok' : model.verification === 'owner-provided' ? 'wait' : 'neutral'}>
                        {model.verification === 'verified' ? 'Verified' : model.verification === 'owner-provided' ? 'Owner-provided' : 'Unknown'}
                      </StatusPill>
                      <StatusPill tone={modelHealthTone(model.health)}>{model.health}</StatusPill>
                    </div>
                  </div>
                  <p className="tj-conn-model-provider">{model.providerLabel} · {model.availability}</p>
                  <div className="tj-conn-model-meta">
                    <div><span>Context</span><strong>{formatContext(model.contextWindow)}</strong><em>{sourceLabel(model.contextSource)}</em></div>
                    <div><span>Parameters</span><strong>{model.parameterCount ?? 'Unknown'}</strong><em>{sourceLabel(model.parameterSource)}</em></div>
                    <div><span>Last validated</span><strong>{model.lastValidated}</strong><em>Sample evidence</em></div>
                    <div><span>Preference</span><strong>{model.preference}</strong><em>Owner-provided</em></div>
                  </div>
                  <div className="tj-conn-chips">
                    {model.capabilities.length > 0 ? model.capabilities.map((capability) => (
                      <span className={cn('tj-conn-chip', capability.source === 'owner' && 'is-owner')} key={capability.label}>
                        {capability.label}
                        <small>{sourceLabel(capability.source)}</small>
                      </span>
                    )) : <span className="tj-conn-muted">No capabilities recorded.</span>}
                  </div>
                  {model.limitations.length > 0 && (
                    <ul className="tj-conn-limitations">
                      {model.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
                    </ul>
                  )}
                </article>
              ))}
              {filteredModels.length === 0 && (
                <p className="tj-conn-empty">No models match those filters. Unknown metadata is never filled in.</p>
              )}
            </div>
          </div>
        )}

        {tab === 'vault' && (
          <div id="conn-panel-vault" role="tabpanel" aria-labelledby="conn-tab-vault" className="tj-conn-panel">
            <div className="tj-conn-vault-layout">
              <section>
                <SectionHead
                  title="Secret Vault references"
                  action={<Button onClick={() => onToast('Sample only — no reference was created.')}>Add reference</Button>}
                />
                <div className="tj-conn-vault-note">
                  <EyeOff size={14} aria-hidden="true" />
                  Metadata only. There is no reveal, copy, download, or browser-storage action.
                </div>
                <div className="tj-conn-vault-list">
                  {SAMPLE_VAULT_REFERENCES.map((reference) => (
                    <article className="tj-conn-vault-item" key={reference.id}>
                      <div className="tj-conn-vault-head">
                        <span className="tj-conn-secret-icon"><KeyRound size={15} aria-hidden="true" /></span>
                        <div>
                          <code>{reference.key}</code>
                          <p>{reference.connectionName} · {reference.scope}</p>
                        </div>
                        <StatusPill tone={reference.status === 'active' ? 'ok' : reference.status === 'needs-rotation' ? 'wait' : 'stop'}>
                          {reference.status === 'active' ? 'Active' : reference.status === 'needs-rotation' ? 'Needs rotation' : 'Missing'}
                        </StatusPill>
                      </div>
                      <div className="tj-conn-vault-meta">
                        <span>{reference.masked}</span>
                        <span>Last rotated: {reference.lastRotated}</span>
                      </div>
                      <div className="tj-conn-vault-actions">
                        <Button variant="quiet" onClick={() => onToast('Sample only — no secret was rotated.')}>Rotate</Button>
                        <Button variant="quiet" onClick={() => onToast('Sample only — no secret was deleted.')}>Delete</Button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <aside className="tj-conn-block tj-conn-vault-side">
                <h3>Security invariants</h3>
                <ul className="tj-conn-invariants">
                  <li><Check size={12} aria-hidden="true" /> AES-256-GCM with AAD and an HKDF-derived key.</li>
                  <li><Check size={12} aria-hidden="true" /> Server-side resolution only; no browser reveal.</li>
                  <li><Check size={12} aria-hidden="true" /> No secret in source, logs, audit, chat, or screenshots.</li>
                  <li><Check size={12} aria-hidden="true" /> Audit failure blocks a vault mutation.</li>
                  <li><Check size={12} aria-hidden="true" /> Deleting a connection does not delete the secret automatically.</li>
                </ul>
                <p className="tj-conn-muted-note">
                  The existing vault is encrypted and atomic. The HTTP metadata surface is still a later phase.
                </p>
              </aside>
            </div>
          </div>
        )}

        {tab === 'routing' && (
          <div id="conn-panel-routing" role="tabpanel" aria-labelledby="conn-tab-routing" className="tj-conn-panel">
            <div className="tj-conn-routing-grid">
              <section className="tj-conn-block">
                <SectionHead title="Owner assignments" action={<StatusPill tone="wait">Preview only</StatusPill>} />
                <div className="tj-conn-assignment-list">
                  {SAMPLE_ROUTING_ASSIGNMENTS.map((assignment) => (
                    <div className="tj-conn-assignment" key={assignment.taskClass}>
                      <div>
                        <strong>{assignment.taskClass}</strong>
                        <p>{assignment.modelName} · priority {assignment.priority}</p>
                        <small>{assignment.reason}</small>
                      </div>
                      <Button variant="quiet" onClick={() => onToast('Sample only — no assignment was changed.')}>Edit</Button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="tj-conn-block">
                <h3>Preview a decision</h3>
                <p className="tj-conn-muted-note">
                  Preview evaluates capability, health, context, and owner overrides. It never calls a model and
                  never uses a paid fallback silently.
                </p>
                <div className="tj-conn-preview-controls">
                  <label><span>Task class</span><select defaultValue="Reasoning"><option>Reasoning</option><option>Coding</option><option>Fast general</option><option>Vision</option><option>Embeddings</option></select></label>
                  <label><span>Minimum context</span><input type="number" defaultValue={8192} min={1} /></label>
                  <Button variant="primary" onClick={() => setRoutingPreview(true)}>Preview decision</Button>
                </div>
                {routingPreview && (
                  <div className="tj-conn-preview-result" role="status">
                    <p className="tj-eyebrow">Sample preview</p>
                    <h4>Gemini 2.5 Pro</h4>
                    <p>Selected for reasoning · 1,048,576 context · healthy · owner override 90.</p>
                    <ul>
                      <li><strong>Qwen2.5 Coder 32B</strong> — rejected: health degraded.</li>
                      <li><strong>Private model draft</strong> — rejected: unverified.</li>
                    </ul>
                    <p className="tj-conn-muted-note">Preview only. Routing is not operational. Paid fallback: never.</p>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        <div className="tj-conn-foot">
          <Button variant="quiet" onClick={onBack}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to Settings
          </Button>
          <span className="tj-conn-muted">
            <Database size={12} aria-hidden="true" /> Sample data · no backend connection · no provider request
          </span>
        </div>
      </div>

      {addOpen && (
        <>
          <button className="tj-sheet-backdrop" type="button" aria-label="Close add connection" onClick={() => setAddOpen(false)} />
          <aside ref={sheetRef} className="tj-sheet tj-conn-sheet" role="dialog" aria-modal="true" aria-labelledby="add-connection-title">
            <div className="tj-conn-sheet-head">
              <div>
                <p className="tj-eyebrow">New connection · sample flow</p>
                <h2 id="add-connection-title">Add connection</h2>
              </div>
              <button ref={sheetCloseRef} type="button" className="tj-icon-btn" aria-label="Close add connection" onClick={() => setAddOpen(false)}>
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="tj-conn-sheet-warning" role="note">
              <CircleAlert size={14} aria-hidden="true" />
              Prototype only. Do not paste a real API key. No credential is stored and no provider is contacted.
            </div>

            <form className="tj-conn-form" onSubmit={submitConnection} autoComplete="off">
              <fieldset className="tj-conn-provider-group">
                <legend>Provider</legend>
                <div className="tj-conn-provider-grid">
                  {PROVIDER_OPTIONS.map((option) => (
                    <label key={option.id} className={cn('tj-conn-provider-option', providerId === option.id && 'is-active')}>
                      <input
                        type="radio"
                        name="provider"
                        value={option.id}
                        checked={providerId === option.id}
                        onChange={() => selectProvider(option.id)}
                      />
                      <span>
                        <strong>{option.label}</strong>
                        <small>{option.description}</small>
                        <em>{option.discovery}</em>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="tj-conn-form-grid">
                <label>
                  <span>Connection name</span>
                  <input
                    type="text"
                    name="display_name"
                    value={connectionName}
                    onChange={(event) => setConnectionName(event.target.value)}
                    placeholder="For example, Groq — primary"
                  />
                </label>
                <label>
                  <span>Endpoint or base URL</span>
                  <input
                    type="url"
                    name="endpoint"
                    value={endpoint}
                    onChange={(event) => setEndpoint(event.target.value)}
                    placeholder="https://api.example.com/v1"
                  />
                </label>
              </div>

              <label className="tj-conn-key-field">
                <span>API key</span>
                <input
                  type="password"
                  name="api_key"
                  autoComplete="new-password"
                  spellCheck={false}
                  placeholder="Paste once — prototype: do not paste a real key"
                />
                <small>
                  Sent once over HTTPS in production, stored in the Secret Vault, and never shown again.
                  {selectedProvider.id === 'google-gemini' ? ' Gemini uses the x-goog-api-key header, not a query string.' : ''}
                </small>
              </label>

              <details className="tj-conn-optional">
                <summary>Optional model metadata</summary>
                <p className="tj-conn-muted-note">
                  Use this only when the provider does not expose a field. Unknown fields stay unknown.
                </p>
                <div className="tj-conn-form-grid">
                  <label><span>Model name or ID</span><input type="text" name="model_id" placeholder="Provider model ID" /></label>
                  <label><span>Parameter count</span><input type="text" name="parameter_count" placeholder="For example, 70B" /></label>
                  <label><span>Model size</span><input type="text" name="model_size" placeholder="For example, 40 GB" /></label>
                  <label><span>Context window</span><input type="number" name="context_window" min={1} placeholder="Tokens" /></label>
                </div>
                <fieldset className="tj-conn-capability-group">
                  <legend>Capabilities</legend>
                  <div className="tj-conn-capability-grid">
                    {CONNECTION_CAPABILITIES.map((capability) => (
                      <label key={capability}>
                        <input
                          type="checkbox"
                          checked={selectedCapabilities.includes(capability)}
                          onChange={() => toggleCapability(capability)}
                        />
                        <span>{capability}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label>
                  <span>Owner notes</span>
                  <textarea name="owner_notes" rows={3} placeholder="Pricing, rate limits, or intended use" />
                </label>
              </details>

              <div className="tj-conn-sheet-actions">
                <Button type="submit" variant="primary">
                  <ShieldCheck size={14} aria-hidden="true" /> Save and validate
                </Button>
                <Button type="button" onClick={() => { setAddOpen(false); onToast('Sample only — no draft was saved.'); }}>
                  Save draft
                </Button>
                <Button type="button" variant="quiet" onClick={() => setAddOpen(false)}>Cancel</Button>
              </div>
            </form>
          </aside>
        </>
      )}
    </>
  );
}
