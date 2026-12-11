import {
  ExternalLink,
  Gauge,
  KeyRound,
  Moon,
  RotateCcw,
  ShieldAlert,
  Sun,
  UserRound,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { Theme } from '../types.ts';
import { Avatar, Badge, Button, SampleBadge } from '../components/Ui.tsx';
import { PageHeader } from '../components/Shell.tsx';

interface SettingsScreenProps {
  ownerName: string;
  theme: Theme;
  compactMode: boolean;
  reducedMotion: boolean;
  onThemeChange: (theme: Theme) => void;
  onCompactModeChange: (value: boolean) => void;
  onReducedMotionChange: (value: boolean) => void;
  onOpenVault: () => void;
  onResetPrototype: () => void;
  onSignOut: () => void;
}

function PreferenceSwitch({
  label,
  description,
  checked,
  onChange,
  icon,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="tj-focus flex w-full items-start gap-3 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] p-3 text-left transition-colors hover:bg-[var(--tj-surface-muted)]"
    >
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface)] text-[var(--tj-text-secondary)]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-[var(--tj-text)]">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-5 text-[var(--tj-text-secondary)]">
          {description}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
          checked
            ? 'border-[var(--tj-accent-border)] bg-[var(--tj-accent-solid)]'
            : 'border-[var(--tj-border-strong)] bg-[var(--tj-surface-muted)]'
        }`}
      >
        <span
          className={`h-3.5 w-3.5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsScreen({
  ownerName,
  theme,
  compactMode,
  reducedMotion,
  onThemeChange,
  onCompactModeChange,
  onReducedMotionChange,
  onOpenVault,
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
          <h2 className="text-sm font-semibold text-[var(--tj-text)]">Profile</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
            A local display identity for reviewing the prototype. It is not an authenticated
            account.
          </p>
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] p-3">
            <Avatar name={ownerName} size="md" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--tj-text)]">{ownerName}</p>
              <p className="mt-0.5 text-[11px] text-[var(--tj-text-tertiary)]">
                Owner · local prototype identity
              </p>
            </div>
            <Badge tone="neutral">Not signed in</Badge>
          </div>
          <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
            <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Profile editing, sessions, and identity providers are intentionally not implemented.
          </p>
        </section>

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
          <h2 className="text-sm font-semibold text-[var(--tj-text)]">Interface</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
            These preferences change the local prototype immediately.
          </p>
          <div className="mt-4 space-y-2">
            <PreferenceSwitch
              label="Compact conversation list"
              description="Reduce row height in the history rail."
              checked={compactMode}
              onChange={onCompactModeChange}
              icon={<Gauge className="h-4 w-4" aria-hidden="true" />}
            />
            <PreferenceSwitch
              label="Reduce motion"
              description="Shorten transitions and remove drawer movement."
              checked={reducedMotion}
              onChange={onReducedMotionChange}
              icon={<Moon className="h-4 w-4" aria-hidden="true" />}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-warning-border)] bg-[var(--tj-warning-soft)] text-[var(--tj-warning)]">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">Security</h2>
                <Badge tone="warning">Prototype only</Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                Authentication, MFA, sessions, CSRF, owner permissions, policy, approvals, and audit
                are not connected to this prototype. They remain enforced by the production control
                plane. Do not enter real secrets or credentials here.
              </p>
              <dl className="mt-4 divide-y divide-[var(--tj-border)] rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-raised)]">
                <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <dt className="text-[11px] text-[var(--tj-text-secondary)]">Owner authority</dt>
                  <dd><Badge tone="neutral">Production control plane</Badge></dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <dt className="text-[11px] text-[var(--tj-text-secondary)]">Auth, MFA, sessions</dt>
                  <dd><Badge tone="warning">Not connected</Badge></dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <dt className="text-[11px] text-[var(--tj-text-secondary)]">Secret Vault</dt>
                  <dd><Badge tone="neutral">Preview only</Badge></dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={onOpenVault}>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Open Secret Vault preview
                </Button>
                <a
                  href="/index.html"
                  className="tj-focus inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--tj-border-strong)] bg-[var(--tj-surface-raised)] px-4 text-sm font-medium text-[var(--tj-text)] hover:bg-[var(--tj-surface-muted)]"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Open production control plane
                </a>
              </div>
            </div>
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
