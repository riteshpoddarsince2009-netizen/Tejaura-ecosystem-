import { useState } from 'react';
import { ArrowUpRight, FileText } from 'lucide-react';
import { SAMPLE_DECISIONS, SAMPLE_EVIDENCE, SAMPLE_PROJECTS } from '../data.ts';
import type { Evidence } from '../types.ts';
import { Button, EvidenceChip, SectionHead, StatusPill } from '../components/Ui.tsx';

interface ProjectScreenProps {
  projectId: string;
  onSelectProject: (id: string) => void;
  onOpenEvidence: (evidence: Evidence) => void;
  onToast: (message: string) => void;
}

const STAGES = ['All', 'Prototype', 'Concept', 'Draft', 'Direction'];

export function ProjectScreen({ projectId, onSelectProject, onOpenEvidence, onToast }: ProjectScreenProps) {
  const project = SAMPLE_PROJECTS.find((item) => item.id === projectId) ?? SAMPLE_PROJECTS[0]!;
  const [stage, setStage] = useState('All');
  const visible = SAMPLE_PROJECTS.filter((item) => stage === 'All' || item.stage === stage);

  return (
    <>
      <div className="tj-page-head">
        <p className="tj-eyebrow">Project workspace · {project.type}</p>
        <h1>{project.name}</h1>
        <p>{project.summary}</p>
        <div className="tj-status-strip">
          <span className="tj-status-item">STAGE <strong>{project.stage}</strong></span>
          <span className="tj-status-item">HEALTH <strong>{project.health}</strong></span>
          <span className="tj-status-item">EVIDENCE <strong>{project.evidence}</strong></span>
          <span className="tj-status-item">UPDATED <strong>{project.updated}</strong></span>
        </div>
      </div>

      <div className="tj-section">
        <div className="tj-thesis-strip">
          <div className="tj-thesis-cell">
            <strong>{project.nextGate}</strong>
            <span>Owner gate · the next decision that can move the project</span>
          </div>
          <div className="tj-thesis-cell">
            <strong>{project.decisions}</strong>
            <span>Recorded decisions with evidence and owner rationale</span>
          </div>
          <div className="tj-thesis-cell">
            <strong>{project.evidence}</strong>
            <span>Evidence coverage across the current stage</span>
          </div>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead
          title="Portfolio"
          action={
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {STAGES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="tj-filter-btn"
                  aria-pressed={item === stage}
                  onClick={() => setStage(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          }
        />
        <div className="tj-ledger">
          {visible.map((item) => (
            <button
              key={item.id}
              type="button"
              className="tj-ledger-row"
              style={{ width: '100%', border: 0, background: item.id === project.id ? 'var(--tj-ember-soft)' : 'transparent', textAlign: 'left', paddingLeft: item.id === project.id ? 10 : 0 }}
              onClick={() => onSelectProject(item.id)}
            >
              <span className="date">{item.stage.toUpperCase()}</span>
              <span>
                <strong>{item.name}</strong>
                <small>{item.summary}</small>
              </span>
              <span className="owner">{item.evidence} evidence · {item.decisions} decisions</span>
              <span className="state"><StatusPill tone={item.health === 'Approval pending' ? 'wait' : 'ok'}>{item.health}</StatusPill></span>
            </button>
          ))}
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Decision ledger" action={<Button variant="quiet" onClick={() => onToast('Sample only — no decision was created.')}>Record decision</Button>} />
        <div className="tj-ledger">
          {SAMPLE_DECISIONS.map((decision) => (
            <div className="tj-ledger-row" key={decision.id}>
              <span className="date">{decision.date}</span>
              <span>
                <strong>{decision.title}</strong>
                <small>{decision.detail}</small>
              </span>
              <span className="owner">{decision.owner}</span>
              <span className="state"><StatusPill tone="ok">{decision.state}</StatusPill></span>
            </div>
          ))}
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Evidence board" action={<Button variant="quiet" onClick={() => onToast('Sample only — no source was attached.')}>Attach source</Button>} />
        <div className="tj-evidence-board">
          {SAMPLE_EVIDENCE.map((evidence) => (
            <div className="tj-source-row" key={evidence.id}>
              <strong>{evidence.label}</strong>
              <small>{evidence.source} · {evidence.meta}</small>
              <div className="tj-evidence-row">
                <EvidenceChip evidence={evidence} onOpen={onOpenEvidence} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Activity" />
        <div className="tj-ledger">
          <div className="tj-ledger-row">
            <span className="date">2H AGO</span>
            <span><strong>Narrative draft completed</strong><small>Strategy Lead · sample activity</small></span>
            <span className="owner">Evidence attached</span>
            <span className="state"><StatusPill tone="ok">Logged</StatusPill></span>
          </div>
          <div className="tj-ledger-row">
            <span className="date">5H AGO</span>
            <span><strong>Source contradiction surfaced</strong><small>Research Lead · sample activity</small></span>
            <span className="owner">Counter-evidence</span>
            <span className="state"><StatusPill tone="wait">Review</StatusPill></span>
          </div>
          <div className="tj-ledger-row">
            <span className="date">YESTERDAY</span>
            <span><strong>Project brief recorded</strong><small>Owner · sample activity</small></span>
            <span className="owner">Decision</span>
            <span className="state"><StatusPill tone="ok">Recorded</StatusPill></span>
          </div>
        </div>
      </div>

      <div className="tj-section">
        <div className="tj-decision">
          <p className="tj-index-label">Next owner gate</p>
          <h3>{project.nextGate}</h3>
          <p>This is a visual review artifact. The gate cannot be approved here and no backend state changes.</p>
          <div className="tj-decision-actions">
            <Button variant="primary" onClick={() => onToast('Sample only — no approval was recorded.')}>
              Review gate <ArrowUpRight size={13} aria-hidden="true" />
            </Button>
            <Button onClick={() => onToast('Sample only — no brief was exported.')}>
              <FileText size={13} aria-hidden="true" /> Open brief
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
