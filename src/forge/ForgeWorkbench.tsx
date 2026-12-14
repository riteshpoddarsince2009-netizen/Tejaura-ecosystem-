import { useMemo, useState } from 'react';
import { ExternalLink, FileCode2, RefreshCw, Smartphone, Monitor, CheckCircle2, AlertTriangle } from 'lucide-react';
import { BUILD_STAGES, QUALITY_CHECKS, AUDIT_FINDINGS } from './construction.ts';
import { WORKSPACES } from './data.ts';
import type { ScreenId, Theme } from './types.ts';
import { cn } from './components/Ui.tsx';

type StageId = 'A' | 'B' | 'C' | 'D';
type Device = 'desktop' | 'mobile';

const STATUS_LABEL: Record<string, string> = {
  verified: 'Verified',
  'in-progress': 'In progress',
  pending: 'Pending',
};

export default function ForgeWorkbench() {
  const [stageId, setStageId] = useState<StageId>('D');
  const [screen, setScreen] = useState<ScreenId>('command');
  const [device, setDevice] = useState<Device>('desktop');
  const [theme, setTheme] = useState<Theme>('light');
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);

  const stage = useMemo(() => BUILD_STAGES.find((item) => item.id === stageId) ?? BUILD_STAGES[0]!, [stageId]);
  const iframeSrc = `/forge-app.html?theme=${theme}#${screen}`;

  return (
    <div className="wb-app">
      <header className="wb-bar">
        <div className="wb-brand">
          <div className="wb-mark" aria-hidden="true">T</div>
          <div>
            <strong>TEJAURA</strong>
            <span>Visual construction · Phase 2.5A</span>
          </div>
        </div>
        <div className="wb-bar-actions">
          <div className="wb-stage-switch" aria-label="Construction stage">
            {BUILD_STAGES.map((item) => (
              <button key={item.id} type="button" aria-pressed={item.id === stageId} onClick={() => setStageId(item.id)}>
                {item.id}
              </button>
            ))}
          </div>
          <a className="wb-link primary" href="/forge-app.html" target="_blank" rel="noreferrer">
            <ExternalLink size={13} aria-hidden="true" /> Open live app
          </a>
        </div>
      </header>

      <div className="wb-grid">
        <aside className="wb-panel" aria-label="Construction workspace">
          <div className="wb-panel-head">
            <div>
              <p className="wb-kicker">Current stage</p>
              <h1>Visual construction</h1>
            </div>
            <span className={cn('wb-status', stage.status === 'in-progress' && 'progress', stage.status === 'pending' && 'pending')}>
              {stage.id} · {STATUS_LABEL[stage.status]}
            </span>
          </div>

          <section className="wb-section" aria-labelledby="stage-list-title">
            <h2 id="stage-list-title">Build sequence</h2>
            <div className="wb-stage-list">
              {BUILD_STAGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="wb-stage-row"
                  style={{ width: '100%', border: 0, background: item.id === stageId ? 'var(--tj-ember-soft)' : 'transparent', textAlign: 'left' }}
                  onClick={() => setStageId(item.id)}
                  aria-pressed={item.id === stageId}
                >
                  <span className="id">{item.id}</span>
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.summary}</small>
                  </span>
                  <span className={`state ${item.status}`}>{STATUS_LABEL[item.status]}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="wb-section" aria-labelledby="stage-detail-title">
            <h2 id="stage-detail-title">What this stage built</h2>
            <p>{stage.summary}</p>
            <div style={{ marginTop: 10 }}>
              {stage.items.map((item) => (
                <div className="wb-item" key={item.label}>
                  <span className={cn('dot', item.status === 'in-progress' && 'progress', item.status === 'pending' && 'pending')} />
                  <div>
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="wb-section" aria-labelledby="files-title">
            <h2 id="files-title">Relevant files</h2>
            {stage.files.map((file) => (
              <div className="wb-file" key={file}>
                <FileCode2 size={12} aria-hidden="true" /> {file}
              </div>
            ))}
          </section>

          <section className="wb-section" aria-labelledby="decisions-title">
            <h2 id="decisions-title">Design decisions</h2>
            {stage.decisions.map((decision) => (
              <div className="wb-decision" key={decision}>{decision}</div>
            ))}
          </section>

          <section className="wb-section" aria-labelledby="activity-title">
            <h2 id="activity-title">Current activity</h2>
            <div className="wb-check-row">
              <div>
                <strong>Live preview rendering</strong>
                <small>{loadedAt ? `iframe loaded at ${loadedAt}` : 'Waiting for iframe load'}</small>
              </div>
              <span className="wb-check-state pass">Live</span>
            </div>
            <div className="wb-check-row">
              <div>
                <strong>Selected workspace</strong>
                <small>{WORKSPACES.find((item) => item.id === screen)?.label} · {device} · {theme}</small>
              </div>
              <span className="wb-check-state pass">Running</span>
            </div>
            <div className="wb-check-row">
              <div>
                <strong>Backend integration</strong>
                <small>Not attempted. The prototype boundary test rejects network calls.</small>
              </div>
              <span className="wb-check-state open">Off</span>
            </div>
          </section>

          <section className="wb-section" aria-labelledby="qa-title">
            <h2 id="qa-title">Quality checks</h2>
            {QUALITY_CHECKS.map((check) => (
              <div className="wb-check-row" key={check.label}>
                <div>
                  <strong>{check.label}</strong>
                  <small>{check.detail}</small>
                </div>
                <span className={cn('wb-check-state', check.status === 'pass' && 'pass', check.status === 'open' && 'open')}>
                  {check.status === 'pass' ? 'Pass' : check.status === 'open' ? 'Open' : 'Pending'}
                </span>
              </div>
            ))}
          </section>

          <section className="wb-section" aria-labelledby="audit-title">
            <h2 id="audit-title">Audit gate · H1–H6</h2>
            <p>Reconciled from the Phase 2.4 independent review. All six remain open; no backend integration is claimed.</p>
            <div className="wb-audit">
              {AUDIT_FINDINGS.map((finding) => (
                <div className="wb-audit-row" key={finding.id}>
                  <span className="id">{finding.id}</span>
                  <span>
                    <strong>{finding.title}</strong>
                    <small>{finding.gate} · {finding.plan}</small>
                  </span>
                  <span className="open">Open</span>
                </div>
              ))}
            </div>
            <div className="wb-note">
              <AlertTriangle size={12} aria-hidden="true" /> H1–H6 are not fixed by this visual phase. See
              `docs/tejaura-forge/PHASE_2_5A_H1_H6_RECONCILIATION.md` and `core/10` for the remediation plan and
              contract tests.
            </div>
          </section>

          <section className="wb-section" aria-labelledby="limits-title">
            <h2 id="limits-title">Known limits</h2>
            <div className="wb-note">
              <CheckCircle2 size={12} aria-hidden="true" /> Sample data only. No model, agent runtime, approval
              service, database, authentication, or audit service is connected. This is not a production
              accessibility certification.
            </div>
          </section>
        </aside>

        <section className="wb-preview" aria-label="Live product preview">
          <div className="wb-preview-head">
            <div className="wb-preview-title">
              <strong>Live product preview</strong>
              <span>{WORKSPACES.find((item) => item.id === screen)?.label}</span>
            </div>
            <div className="wb-preview-actions">
              <div className="wb-screen-switch" aria-label="Preview workspace">
                {WORKSPACES.map((workspace) => (
                  <button key={workspace.id} type="button" aria-pressed={workspace.id === screen} onClick={() => setScreen(workspace.id)}>
                    {workspace.label}
                  </button>
                ))}
              </div>
              <div className="wb-stage-switch" aria-label="Preview device">
                <button type="button" aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')} aria-label="Desktop preview">
                  <Monitor size={12} aria-hidden="true" />
                </button>
                <button type="button" aria-pressed={device === 'mobile'} onClick={() => setDevice('mobile')} aria-label="Mobile preview">
                  <Smartphone size={12} aria-hidden="true" />
                </button>
              </div>
              <div className="wb-stage-switch" aria-label="Preview theme">
                <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>Light</button>
                <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>Dark</button>
              </div>
              <button type="button" className="wb-link" onClick={() => setReloadKey((key) => key + 1)} aria-label="Reload preview">
                <RefreshCw size={12} aria-hidden="true" /> Reload
              </button>
            </div>
          </div>

          <div className={cn('wb-frame-shell', device === 'mobile' && 'is-mobile')}>
            <iframe
              key={`${screen}-${theme}-${reloadKey}`}
              className="wb-iframe"
              title={`TEJAURA live preview: ${WORKSPACES.find((item) => item.id === screen)?.label}`}
              src={iframeSrc}
              onLoad={() => setLoadedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }))}
            />
          </div>

          <div className="wb-preview-foot">
            <span><span className="wb-live-dot" /> Running from /forge-app.html · sample data · no backend</span>
            <span>{device === 'mobile' ? '390 × 844 frame' : 'Responsive desktop frame'}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
