import { Activity, PauseCircle, PlayCircle, ShieldCheck } from 'lucide-react';
import { SAMPLE_AGENTS } from '../data.ts';
import { Button, SectionHead, StatusPill } from '../components/Ui.tsx';

interface AgentControlScreenProps {
  agentId: string;
  onSelectAgent: (id: string) => void;
  onToast: (message: string) => void;
}

export function AgentControlScreen({ agentId, onSelectAgent, onToast }: AgentControlScreenProps) {
  const agent = SAMPLE_AGENTS.find((item) => item.id === agentId) ?? SAMPLE_AGENTS[0]!;

  return (
    <>
      <div className="tj-page-head">
        <p className="tj-eyebrow">Intelligence workspace · agent passport</p>
        <h1>Agent Control</h1>
        <p>
          Authority is explicit. Every agent shows its permitted autonomy, current assignment, evidence, and
          the actions it cannot take without an owner gate.
        </p>
        <div className="tj-status-strip">
          <span className="tj-status-item">SELECTED <strong>{agent.name}</strong></span>
          <span className="tj-status-item">AUTONOMY <strong>{agent.autonomy}</strong></span>
          <span className="tj-status-item">HEALTH <strong>{agent.health}</strong></span>
        </div>
      </div>

      <div className="tj-section">
        <div className="tj-health-strip">
          <div className="tj-readout"><span>Active agents</span><strong>6</strong><em>Sample roster</em></div>
          <div className="tj-readout"><span>Owner gates</span><strong>3</strong><em>Waiting</em></div>
          <div className="tj-readout"><span>Evidence items</span><strong>28</strong><em>Attached</em></div>
          <div className="tj-readout"><span>Open findings</span><strong>6</strong><em>H1–H6</em></div>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Selected passport" action={<StatusPill tone="ok"><ShieldCheck size={10} /> Owner-scoped</StatusPill>} />
        <div className="tj-agent-grid">
          <div className="tj-agent-card">
            <p className="tj-index-label">Agent</p>
            <h3>{agent.name}</h3>
            <p className="meta">{agent.department} · {agent.role}</p>
            <p style={{ marginTop: 12, color: 'var(--tj-ink-2)', fontSize: 12, lineHeight: 1.55 }}>
              Current assignment: {agent.currentTask}. {agent.evidence}.
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={() => onToast('Sample only — no agent was started.')}>
                <PlayCircle size={13} aria-hidden="true" /> Start sample task
              </Button>
              <Button onClick={() => onToast('Sample only — no agent was paused.')}>
                <PauseCircle size={13} aria-hidden="true" /> Pause
              </Button>
            </div>
          </div>
          <div className="tj-agent-card">
            <p className="tj-index-label">Authority matrix</p>
            <div className="tj-authority">
              <div className="tj-authority-row"><span>Read evidence</span><span>Allowed</span><StatusPill tone="ok">L1</StatusPill></div>
              <div className="tj-authority-row"><span>Draft artifact</span><span>Allowed in workspace</span><StatusPill tone="ok">L1</StatusPill></div>
              <div className="tj-authority-row"><span>Run tool</span><span>Scoped tool gateway</span><StatusPill tone="wait">L2</StatusPill></div>
              <div className="tj-authority-row"><span>Approve action</span><span>Owner only</span><StatusPill tone="stop">L4</StatusPill></div>
              <div className="tj-authority-row"><span>Change policy</span><span>Owner only</span><StatusPill tone="stop">L4</StatusPill></div>
            </div>
          </div>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Assignments" action={<Button variant="quiet" onClick={() => onToast('Sample only — no assignment was created.')}>Assign task</Button>} />
        <div className="tj-ledger">
          <div className="tj-ledger-row">
            <span className="date">ACTIVE</span>
            <span><strong>{agent.currentTask}</strong><small>{agent.name} · sample assignment</small></span>
            <span className="owner">AI ATLAS</span>
            <span className="state"><StatusPill tone="accent">Running</StatusPill></span>
          </div>
          <div className="tj-ledger-row">
            <span className="date">QUEUED</span>
            <span><strong>Prepare evidence review</strong><small>Waiting on owner gate</small></span>
            <span className="owner">AI ATLAS</span>
            <span className="state"><StatusPill tone="wait">Waiting</StatusPill></span>
          </div>
          <div className="tj-ledger-row">
            <span className="date">DONE</span>
            <span><strong>Attach source trail</strong><small>3 sources linked</small></span>
            <span className="owner">AI ATLAS</span>
            <span className="state"><StatusPill tone="ok">Complete</StatusPill></span>
          </div>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Roster" action={<span className="tj-mono" style={{ fontSize: 10, color: 'var(--tj-ink-3)' }}><Activity size={11} /> 6 sample agents</span>} />
        <div className="tj-agent-grid">
          {SAMPLE_AGENTS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="tj-agent-card"
              style={{ textAlign: 'left', borderColor: item.id === agent.id ? 'var(--tj-ember-line)' : undefined, background: item.id === agent.id ? 'var(--tj-ember-soft)' : undefined }}
              onClick={() => onSelectAgent(item.id)}
              aria-pressed={item.id === agent.id}
            >
              <h3>{item.name}</h3>
              <p className="meta">{item.department} · {item.autonomy}</p>
              <div className="status-line">
                <span className={`tj-status ${item.health === 'Healthy' ? 'ok' : 'wait'}`}>{item.health}</span>
                <span>{item.currentTask}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="tj-section">
        <div className="tj-decision">
          <p className="tj-index-label">Authority boundary</p>
          <h3>No agent can approve its own work.</h3>
          <p>
            This prototype shows the intended control surface. It does not start an agent, run a tool, or write
            an approval. The six HIGH findings remain open until the backend remediation is implemented and tested.
          </p>
        </div>
      </div>
    </>
  );
}
