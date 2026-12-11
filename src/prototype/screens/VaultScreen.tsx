import {
  ArrowLeft,
  EyeOff,
  KeyRound,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { VaultItem } from '../types.ts';
import { Badge, Button, SampleBadge } from '../components/Ui.tsx';
import { PageHeader } from '../components/Shell.tsx';

interface VaultScreenProps {
  items: VaultItem[];
  onBack: () => void;
}

function vaultStatusTone(status: VaultItem['status']): 'neutral' | 'warning' | 'accent' {
  if (status === 'Needs rotation') return 'warning';
  if (status === 'Not connected') return 'neutral';
  return 'accent';
}

export function VaultScreen({ items, onBack }: VaultScreenProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageHeader
        title="Secret Vault Preview"
        description="The intended structure of a secure owner vault. This page is a visual prototype and is not connected to storage or encryption."
        backLabel="Settings"
        onBack={onBack}
        actions={<SampleBadge>Prototype only</SampleBadge>}
      />
      <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex items-start gap-3 rounded-2xl border border-[var(--tj-warning-border)] bg-[var(--tj-warning-soft)] p-4">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tj-warning)]" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-[var(--tj-text)]">
              Never enter a real API key, password, token, or credential here.
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
              Every value on this page is masked sample content. There is no vault backend, no
              encryption, no reveal action, and no copy action in this prototype.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="overflow-hidden rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tj-border)] px-4 py-3 sm:px-5">
              <div>
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">
                  Intended vault records
                </h2>
                <p className="mt-0.5 text-[11px] text-[var(--tj-text-tertiary)]">
                  Structure preview · sample metadata only
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled
                title="Secret creation is not available in the prototype"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Add secret
              </Button>
            </div>
            <ul className="divide-y divide-[var(--tj-border)]">
              {items.map((item) => (
                <li key={item.id} className="px-4 py-4 sm:px-5">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface-raised)] text-[var(--tj-text-secondary)]">
                      <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[var(--tj-text)]">{item.name}</p>
                        <Badge tone="neutral">{item.kind}</Badge>
                        <Badge tone={vaultStatusTone(item.status)}>{item.status}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--tj-text-tertiary)]">
                        {item.scope} · {item.lastRotated}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <code className="rounded-md border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] px-2 py-1 font-mono text-[11px] tracking-[0.08em] text-[var(--tj-text-secondary)]">
                          {item.maskedValue}
                        </code>
                        <span className="inline-flex items-center gap-1 text-[10px] text-[var(--tj-text-tertiary)]">
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                          Reveal disabled
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-[var(--tj-border)] bg-[var(--tj-surface-muted)] px-4 py-3 text-[11px] leading-5 text-[var(--tj-text-tertiary)] sm:px-5">
              Real vault entries would be owner-scoped, encrypted at rest, and readable only
              through the production control plane. This prototype does not request or store any
              credential.
            </div>
          </section>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--tj-text-secondary)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--tj-text)]">Prototype boundaries</h2>
              </div>
              <ul className="mt-3 space-y-2.5 text-[11px] leading-5 text-[var(--tj-text-secondary)]">
                <li>No real secret values are displayed.</li>
                <li>No browser storage or network request is used.</li>
                <li>No encryption or key management is connected.</li>
                <li>No agent can read a secret from this page.</li>
                <li>Production access remains owner-only.</li>
              </ul>
            </section>

            <section className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4">
              <h2 className="text-sm font-semibold text-[var(--tj-text)]">Record shape</h2>
              <pre className="mt-3 overflow-x-auto rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface-muted)] p-3 font-mono text-[10px] leading-5 text-[var(--tj-text-secondary)]">
{`{
  "name": "Provider key",
  "kind": "api_key",
  "scope": "project:...",
  "secret": "••••••••",
  "rotated_at": "sample",
  "access": "owner-only"
}`}
              </pre>
              <p className="mt-2 text-[10px] leading-4 text-[var(--tj-text-tertiary)]">
                Field names are illustrative. No schema or backend change is introduced.
              </p>
            </section>
          </aside>
        </div>

        <div className="mt-6">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Settings
          </Button>
        </div>
      </div>
    </div>
  );
}
