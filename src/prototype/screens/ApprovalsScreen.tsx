import { CheckSquare, ShieldCheck } from 'lucide-react';
import type { Approval } from '../types.ts';
import { Badge, Button, EmptyState, SampleBadge } from '../components/Ui.tsx';
import { PageHeader } from '../components/Shell.tsx';

export function ApprovalsScreen({
  approvals,
  onOpenApproval,
}: {
  approvals: Approval[];
  onOpenApproval: (approval: Approval) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageHeader
        title="Approvals"
        description="A preview of where owner decisions would appear. No approval service is connected here."
        actions={<SampleBadge>Sample approvals</SampleBadge>}
      />
      <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 lg:px-8">
        {approvals.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
            title="No sample approvals"
            description="The prototype approval list is empty."
          />
        ) : (
          <ul className="space-y-3">
            {approvals.map((approval) => (
              <li
                key={approval.id}
                className="rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-4 sm:p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--tj-warning-border)] bg-[var(--tj-warning-soft)] text-[var(--tj-warning)]">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-[var(--tj-text)]">
                        {approval.title}
                      </h2>
                      <Badge tone="warning">Sample</Badge>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-[var(--tj-text-secondary)]">
                      {approval.description}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--tj-text-tertiary)]">
                        {approval.meta}
                      </span>
                      <Button size="sm" variant="secondary" onClick={() => onOpenApproval(approval)}>
                        Open sample
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-[11px] leading-5 text-[var(--tj-text-tertiary)]">
          No approve or reject action is available in this prototype. Real approvals remain
          owner-only and are enforced by the production control plane.
        </p>
      </div>
    </div>
  );
}
