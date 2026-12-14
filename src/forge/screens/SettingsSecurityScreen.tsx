import { LockKeyhole, ShieldCheck, Unplug } from 'lucide-react';
import { AUDIT_FINDINGS } from '../construction.ts';
import { SAMPLE_CONNECTIONS } from '../connections-data.ts';
import { Button, SectionHead, StatusPill, Toggle } from '../components/Ui.tsx';
import type { Theme } from '../types.ts';

interface SettingsSecurityScreenProps {
  theme: Theme;
  onToggleTheme: () => void;
  compact: boolean;
  onToggleCompact: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  onOpenConnections: () => void;
  onToast: (message: string) => void;
}

export function SettingsSecurityScreen({
  theme,
  onToggleTheme,
  compact,
  onToggleCompact,
  reducedMotion,
  onToggleReducedMotion,
  onOpenConnections,
  onToast,
}: SettingsSecurityScreenProps) {
  return (
    <>
      <div className="tj-page-head">
        <p className="tj-eyebrow">Governance workspace · owner authority</p>
        <h1>Settings &amp; Security</h1>
        <p>
          Appearance is local. Authority is not. This screen shows the intended control surface and the
          boundary between a visual prototype and the governed control plane.
        </p>
        <div className="tj-status-strip">
          <span className="tj-status-item">BACKEND <strong>Not connected</strong></span>
          <span className="tj-status-item">AUTH <strong>Prototype only</strong></span>
          <span className="tj-status-item">AUDIT <strong>Read-only sample</strong></span>
        </div>
      </div>

      <div className="tj-section">
        <div className="tj-settings-grid">
          <section className="tj-settings-card" aria-labelledby="appearance-title">
            <h2 id="appearance-title" className="tj-index-label">Appearance</h2>
            <h3>Owner workspace</h3>
            <p>Preferences apply to this browser session only.</p>
            <div className="tj-setting-row">
              <div>
                <strong>Theme</strong>
                <small>Warm paper or graphite. No automatic theme is connected.</small>
              </div>
              <Toggle label="Use dark theme" pressed={theme === 'dark'} onChange={onToggleTheme} />
            </div>
            <div className="tj-setting-row">
              <div>
                <strong>Compact density</strong>
                <small>Reduces list height without changing type size.</small>
              </div>
              <Toggle label="Use compact density" pressed={compact} onChange={onToggleCompact} />
            </div>
            <div className="tj-setting-row">
              <div>
                <strong>Reduce motion</strong>
                <small>Disables non-essential transitions and sheet motion.</small>
              </div>
              <Toggle label="Reduce motion" pressed={reducedMotion} onChange={onToggleReducedMotion} />
            </div>
            <div className="tj-setting-row">
              <div>
                <strong>Owner profile</strong>
                <small>RP · local sample identity. Authentication is not connected.</small>
              </div>
              <StatusPill tone="neutral">Prototype</StatusPill>
            </div>
          </section>

          <section className="tj-settings-card" aria-labelledby="authority-title">
            <h2 id="authority-title" className="tj-index-label">Authority</h2>
            <h3>Owner gate</h3>
            <p>The owner is the only L4 authority. No agent may approve its own action.</p>
            <div className="tj-setting-row">
              <div><strong>Approval policy</strong><small>High-impact actions require explicit owner approval.</small></div>
              <StatusPill tone="ok">Enforced by design</StatusPill>
            </div>
            <div className="tj-setting-row">
              <div><strong>Self-approval</strong><small>Agent-originated approvals cannot be decided by the same agent.</small></div>
              <StatusPill tone="stop">Blocked</StatusPill>
            </div>
            <div className="tj-setting-row">
              <div><strong>Emergency stop</strong><small>Independent of the normal agent loop in the target architecture.</small></div>
              <StatusPill tone="wait">Not wired</StatusPill>
            </div>
            <div style={{ marginTop: 12 }}>
              <Button onClick={() => onToast('Sample only — no security setting was changed.')}>
                <LockKeyhole size={13} aria-hidden="true" /> Review security model
              </Button>
            </div>
          </section>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead
          title="AI Connections"
          action={
            <Button variant="primary" onClick={onOpenConnections}>
              <LockKeyhole size={13} aria-hidden="true" /> Open AI Connections
            </Button>
          }
        />
        <p className="tj-system-note" style={{ marginTop: 0, marginBottom: 12 }}>
          Provider-independent connections, discovered models, and Secret Vault references. Open the dedicated
          workspace to add Groq, Google Gemini, a custom provider, or a local endpoint.
        </p>
        <div className="tj-ledger">
          {SAMPLE_CONNECTIONS.map((connection) => (
            <div className="tj-ledger-row" key={connection.id}>
              <span className="date">{connection.providerLabel.toUpperCase()}</span>
              <span>
                <strong>{connection.name}</strong>
                <small>{connection.endpoint || 'Endpoint not configured'} · {connection.modelCount} models</small>
              </span>
              <span className="owner">{connection.capabilities.join(' · ') || 'No verified capabilities'}</span>
              <span className="state">
                <StatusPill tone={connection.health === 'healthy' ? 'ok' : connection.health === 'degraded' || connection.health === 'needs-validation' ? 'wait' : 'neutral'}>
                  {connection.health === 'needs-validation' ? 'Needs validation' : connection.health}
                </StatusPill>
              </span>
            </div>
          ))}
        </div>
        <p className="tj-system-note" style={{ marginTop: 12 }}>
          <Unplug size={12} /> Provider rows are sample data. No network call, credential read, or model
          routing occurs in this prototype.
        </p>
      </div>

      <div className="tj-section">
        <SectionHead title="Security boundary" action={<StatusPill tone="stop">Not connected</StatusPill>} />
        <div className="tj-settings-grid">
          <div className="tj-settings-card">
            <h3>What this prototype does</h3>
            <p>Renders a visual interface from local sample data and stores only local UI preferences.</p>
            <div className="tj-setting-row"><div><strong>Backend requests</strong><small>None. The boundary test rejects network calls from this prototype.</small></div><StatusPill tone="ok">Verified</StatusPill></div>
            <div className="tj-setting-row"><div><strong>Secrets</strong><small>No secret input, storage, reveal, or copy exists.</small></div><StatusPill tone="ok">Verified</StatusPill></div>
            <div className="tj-setting-row"><div><strong>Approvals</strong><small>Buttons show a sample-only notice and change no state.</small></div><StatusPill tone="ok">Verified</StatusPill></div>
          </div>
          <div className="tj-settings-card">
            <h3>What is still blocked</h3>
            <p>Dependent backend work cannot begin until H1–H6 are closed with code and tests.</p>
            {AUDIT_FINDINGS.map((finding) => (
              <div className="tj-setting-row" key={finding.id}>
                <div><strong>{finding.id} · {finding.title}</strong><small>{finding.gate} · {finding.plan}</small></div>
                <StatusPill tone="stop">Open</StatusPill>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="tj-section">
        <div className="tj-decision">
          <p className="tj-index-label">Owner review gate</p>
          <h3>Approve the direction before expanding the interface.</h3>
          <p>
            The visual system, shell, and six representative workspaces are ready for review. No merge, deploy,
            backend integration, or production change is authorised by this artifact.
          </p>
          <div className="tj-decision-actions">
            <Button variant="primary" onClick={() => onToast('Sample only — review approval is not recorded here.')}>
              <ShieldCheck size={13} aria-hidden="true" /> Mark reviewed
            </Button>
            <Button onClick={() => onToast('Sample only — no settings were exported.')}>Export review notes</Button>
          </div>
        </div>
      </div>
    </>
  );
}
