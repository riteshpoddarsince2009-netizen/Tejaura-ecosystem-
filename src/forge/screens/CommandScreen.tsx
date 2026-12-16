import { useState } from 'react';
import { ArrowUp, Paperclip, Sparkles } from 'lucide-react';
import { SAMPLE_BRIEFING, SAMPLE_EVIDENCE, SAMPLE_TASKS } from '../data.ts';
import type { CommandMode, Evidence } from '../types.ts';
import { Button, EvidenceChip, Icon, TaskRow } from '../components/Ui.tsx';

interface CommandScreenProps {
  onOpenEvidence: (evidence: Evidence) => void;
  onOpenApprovals: () => void;
  onToast: (message: string) => void;
}

const MODES: CommandMode[] = ['Ask', 'Plan', 'Build', 'Review'];

export function CommandScreen({ onOpenEvidence, onOpenApprovals, onToast }: CommandScreenProps) {
  const [mode, setMode] = useState<CommandMode>('Plan');
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<string[]>([]);

  function send() {
    const text = draft.trim();
    if (!text) return;
    setMessages((current) => [...current, text]);
    setDraft('');
    onToast('Sample message added locally. No model or agent is connected.');
  }

  return (
    <div className="tj-canvas">
      <div className="tj-workspace-grid">
        <div>
          <section className="tj-mission" aria-labelledby="mission-title">
            <p className="tj-eyebrow">Active mission · AI ATLAS</p>
            <h1 id="mission-title">Shape the AI ATLAS launch narrative</h1>
            <p className="tj-lead">
              Prove one narrow research workflow: a team can find, compare, and cite the sources behind a
              decision in one place.
            </p>
            <div className="tj-status-strip">
              <span className="tj-status-item">STAGE <strong>Prototype</strong></span>
              <span className="tj-status-item">OWNER GATE <strong>Narrative review</strong></span>
              <span className="tj-status-item">EVIDENCE <strong>3 of 5</strong></span>
              <span className="tj-status-item">UPDATED <strong>2h ago</strong></span>
            </div>
          </section>

          <section className="tj-briefing" aria-labelledby="briefing-title">
            <div className="tj-briefing-block">
              <p className="tj-assistant-label">
                <Sparkles size={12} aria-hidden="true" />
                Tejaura briefing
              </p>
              <h2 id="briefing-title">{SAMPLE_BRIEFING.title}</h2>
              <p>{SAMPLE_BRIEFING.body}</p>
              <p className="tj-muted">{SAMPLE_BRIEFING.muted}</p>
              <div className="tj-evidence-row" aria-label="Evidence behind this briefing">
                {SAMPLE_EVIDENCE.slice(0, 5).map((evidence) => (
                  <EvidenceChip key={evidence.id} evidence={evidence} onOpen={onOpenEvidence} />
                ))}
              </div>

              <div className="tj-decision">
                <p className="tj-index-label">Decision needed</p>
                <h3>Approve the narrative direction?</h3>
                <p>Lead with inspectable sources and a narrow workflow. Do not claim general research automation.</p>
                <div className="tj-decision-actions">
                  <Button variant="primary" onClick={onOpenApprovals}>
                    Open approval
                  </Button>
                  <Button onClick={() => onToast('Sample only — no change request was sent.')}>Request changes</Button>
                </div>
              </div>

              {messages.map((message, index) => (
                <div className="tj-owner-message" key={`${message}-${index}`}>
                  {message}
                  <small>Owner · sample message</small>
                </div>
              ))}
              {messages.length > 0 && (
                <p className="tj-system-note">
                  Message kept in this browser session only. No assistant reply was generated because no model is connected.
                </p>
              )}
            </div>
          </section>

          <div className="tj-composer-wrap">
            <form
              className="tj-composer"
              onSubmit={(event) => {
                event.preventDefault();
                send();
              }}
            >
              <div className="tj-composer-top">
                <div className="tj-mode-switch" aria-label="Composer mode">
                  {MODES.map((item) => (
                    <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)}>
                      {item}
                    </button>
                  ))}
                </div>
                <span className="tj-mono" style={{ fontSize: 9, color: 'var(--tj-ink-3)' }}>LOCAL · SAMPLE</span>
              </div>
              <textarea
                aria-label="Direct the mission"
                placeholder="Direct the mission…"
                rows={1}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
              />
              <div className="tj-composer-bottom">
                <div className="tj-context-chips">
                  <span className="tj-chip">AI ATLAS</span>
                  <span className="tj-chip">Strategy Lead</span>
                  <span className="tj-chip">{mode} · L1</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button type="button" className="tj-quiet-btn" aria-label="Attach sample file" onClick={() => onToast('Attachments are not implemented in this visual prototype.')}>
                    <Paperclip size={14} aria-hidden="true" />
                  </button>
                  <button className="tj-send" type="submit" aria-label="Send sample message" disabled={!draft.trim()}>
                    <ArrowUp size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>

        <aside className="tj-workstream" aria-labelledby="workstream-title">
          <h2 id="workstream-title">Workstream</h2>
          <div className="tj-gate">
            <p className="tj-index-label">Next gate</p>
            <h3>Narrative review</h3>
            <p>Owner decision required before the copy can move to design.</p>
            <Button variant="primary" onClick={onOpenApprovals}>Review evidence</Button>
          </div>

          <div className="tj-task-list">
            {SAMPLE_TASKS.map((task) => (
              <TaskRow key={task.id} task={task} />
            ))}
          </div>

          <div className="tj-readout-strip">
            <div className="tj-readout"><span>Evidence coverage</span><strong>3 / 5</strong></div>
            <div className="tj-readout"><span>Open decisions</span><strong>1</strong></div>
            <div className="tj-readout"><span>Model</span><strong>Local · AirLLM</strong></div>
          </div>

          <p className="tj-system-note" style={{ marginTop: 14 }}>
            <Icon name="shield" size={12} /> Sample data only. No agent, model, approval, or audit service is connected.
          </p>
        </aside>
      </div>
    </div>
  );
}
