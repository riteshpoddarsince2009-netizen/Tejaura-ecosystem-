import { ExternalLink, Moon, RotateCcw, ShieldAlert, Sun } from 'lucide-react';
import type { Theme } from '../types.ts';
import { Badge, Button, SampleBadge } from '../components/Ui.tsx';
import { PageHeader } from '../components/Shell.tsx';

interface SettingsScreenProps {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onResetPrototype: () => void;
  onSignOut: () => void;
}

export function SettingsScreen({
  theme,
  onThemeChange,
  onResetPrototype,
  onSignOut,
}: SettingsScreenProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageHeader
        title="Settings"
        description="Prototype preferences and account entry points. Real security controls remain in the production control plane."
        actions={<SampleBadge>Prototype</SampleBadge>}
      />
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-[var(--tj-text)]">Appearance</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
            Choose the theme for this prototype. The preference applies for this browser session only.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              aria-pressed={theme === 'light'}
              className={`tj-focus flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                theme === 'light'
                  ? 'border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)]'
                  : 'border-[var(--tj-border)] bg-[var(--tj-surface-raised)] hover:bg-[var(--tj-surface-muted)]'
              }`}
            >
              <Sun className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
              <span>
                <span className="block text-xs font-semibold text-[var(--tj-text)]">Light</span>
                <span className="block text-[10px] text-[var(--tj-text-tertiary)]">Warm paper</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              aria-pressed={theme === 'dark'}
              className={`tj-focus flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                theme === 'dark'
                  ? 'border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)]'
                  : 'border-[var(--tj-border)] bg-[var(--tj-surface-raised)] hover:bg-[var(--tj-surface-muted)]'
              }`}
            >
              <Moon className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
              <span>
                <span className="block text-xs font-semibold text-[var(--tj-text)]">Dark</span>
                <span className="block text-[10px] text-[var(--tj-text-tertiary)]">Low-light workspace</span>
              </span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--tj-text)]">Prototype data</h2>
              <p className="mt-1 max-w-xl text-xs leading-5 text-[var(--tj-text-secondary)]">
                Conversations, projects, agents, and approvals on this site are local sample data.
                Resetting restores the original sample set in this browser.
              </p>
            </div>
            <Button variant="secondary" onClick={onResetPrototype}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset sample data
            </Button>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-warning-border)] bg-[var(--tj-warning-soft)] text-[var(--tj-warning)]">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">Security</h2>
                <Badge tone="warning">Prototype only</Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                Authentication, MFA, sessions, CSRF, owner permissions, policy, approvals, and audit
                are not connected to this prototype. They remain enforced by the production control
                plane. Do not enter real secrets or credentials here.
              </p>
              <a
                href="/index.html"
                className="tj-focus mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-[var(--tj-border-strong)] bg-[var(--tj-surface-raised)] px-3 text-xs font-medium text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Open production control plane
              </a>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-[var(--tj-text)]">Account</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
            This preview does not have a real sign-in or sign-out flow. The account action is
            intentionally labelled as a prototype.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={onSignOut}>
              Sign out (prototype only)
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
