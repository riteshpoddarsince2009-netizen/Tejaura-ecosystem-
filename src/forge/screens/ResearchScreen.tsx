import { useState } from 'react';
import { ArrowRight, CircleAlert, CircleCheck, CircleDashed } from 'lucide-react';
import { SAMPLE_EVIDENCE } from '../data.ts';
import type { Evidence } from '../types.ts';
import { Button, EvidenceChip, SectionHead, StatusPill } from '../components/Ui.tsx';

interface ResearchScreenProps {
  onOpenEvidence: (evidence: Evidence) => void;
  onToast: (message: string) => void;
}

const FILTERS = ['All sources', 'Verified', 'Stale', 'Contradiction'] as const;

export function ResearchScreen({ onOpenEvidence, onToast }: ResearchScreenProps) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All sources');
  const visible = SAMPLE_EVIDENCE.filter((evidence) => {
    if (filter === 'All sources') return true;
    if (filter === 'Verified') return evidence.tone === 'verified';
    if (filter === 'Stale') return evidence.tone === 'stale';
    return evidence.tone === 'neutral';
  });

  return (
    <>
      <div className="tj-page-head">
        <p className="tj-eyebrow">Evidence workspace · AI ATLAS</p>
        <h1>Research</h1>
        <p>
          Make the source trail inspectable. Every claim below carries a source, a confidence note, and a
          visible gap where the evidence does not settle the question.
        </p>
        <div className="tj-status-strip">
          <span className="tj-status-item">QUESTION <strong>Do teams need another chat surface?</strong></span>
          <span className="tj-status-item">SOURCES <strong>5</strong></span>
          <span className="tj-status-item">CONTRADICTIONS <strong>1</strong></span>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead
          title="Source register"
          action={
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {FILTERS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="tj-filter-btn"
                  aria-pressed={item === filter}
                  onClick={() => setFilter(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          }
        />
        <div className="tj-evidence-board">
          {visible.map((evidence) => (
            <div className="tj-source-row" key={evidence.id}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong>{evidence.label}</strong>
                <StatusPill tone={evidence.tone === 'verified' ? 'ok' : evidence.tone === 'stale' ? 'wait' : 'neutral'}>
                  {evidence.tone}
                </StatusPill>
              </div>
              <small>{evidence.source} · {evidence.meta}</small>
              <p style={{ marginTop: 6, color: 'var(--tj-ink-2)', fontSize: 11, lineHeight: 1.5 }}>{evidence.body}</p>
              <div className="tj-evidence-row">
                <EvidenceChip evidence={evidence} onOpen={onOpenEvidence} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Claim graph" action={<Button variant="quiet" onClick={() => onToast('Sample only — no claim was added.')}>Add claim</Button>} />
        <div className="tj-ledger">
          <div className="tj-ledger-row">
            <span className="date">CLAIM 01</span>
            <span><strong>Teams want inspectable evidence beside a decision</strong><small>Supported by 5 of 7 discovery interviews</small></span>
            <span className="owner">2 sources</span>
            <span className="state"><StatusPill tone="ok">Supported</StatusPill></span>
          </div>
          <div className="tj-ledger-row">
            <span className="date">CLAIM 02</span>
            <span><strong>Another chat surface reduces research fatigue</strong><small>Contradicted by 2 interviews and 1 teardown</small></span>
            <span className="owner">1 source</span>
            <span className="state"><StatusPill tone="stop">Contradicted</StatusPill></span>
          </div>
          <div className="tj-ledger-row">
            <span className="date">CLAIM 03</span>
            <span><strong>Source-linked decisions are technically feasible now</strong><small>Engineering feasibility note; no runtime evidence yet</small></span>
            <span className="owner">1 source</span>
            <span className="state"><StatusPill tone="wait">Unproven</StatusPill></span>
          </div>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Open gaps" />
        <div className="tj-agent-grid">
          <div className="tj-agent-card">
            <p className="tj-index-label">Gap 01</p>
            <h3>Retention is untested</h3>
            <p className="tj-muted" style={{ fontSize: 12, lineHeight: 1.55, marginTop: 6 }}>
              No source measures whether an owner returns to inspect evidence after the first decision.
            </p>
            <div style={{ marginTop: 12 }}><StatusPill tone="wait">Needs research</StatusPill></div>
          </div>
          <div className="tj-agent-card">
            <p className="tj-index-label">Gap 02</p>
            <h3>Stale competitor pricing</h3>
            <p className="tj-muted" style={{ fontSize: 12, lineHeight: 1.55, marginTop: 6 }}>
              The teardown predates the latest pricing change. Cost claims are marked stale.
            </p>
            <div style={{ marginTop: 12 }}><StatusPill tone="stop">Recheck</StatusPill></div>
          </div>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Research brief" action={<Button variant="quiet" onClick={() => onToast('Sample only — no brief was exported.')}>Export brief</Button>} />
        <div className="tj-decision">
          <p className="tj-index-label">Current finding</p>
          <h3>The strongest case is provenance, not conversation.</h3>
          <p>
            The evidence supports a narrow, inspectable workflow. It does not support a claim that teams want
            another general chat interface. The narrative should say what the product refuses to overclaim.
          </p>
          <div className="tj-decision-actions">
            <Button variant="primary" onClick={() => onToast('Sample only — no decision was recorded.')}>
              Send to decision <ArrowRight size={13} aria-hidden="true" />
            </Button>
            <Button onClick={() => onToast('Sample only — no source was rechecked.')}>Recheck stale source</Button>
          </div>
        </div>
      </div>

      <div className="tj-section">
        <div className="tj-readout-strip">
          <div className="tj-readout"><span><CircleCheck size={11} /> Verified</span><strong>2</strong></div>
          <div className="tj-readout"><span><CircleAlert size={11} /> Stale</span><strong>1</strong></div>
          <div className="tj-readout"><span><CircleDashed size={11} /> Unresolved</span><strong>2</strong></div>
        </div>
      </div>
    </>
  );
}
