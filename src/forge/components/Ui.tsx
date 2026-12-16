import type { ButtonHTMLAttributes, ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUp,
  Bot,
  CalendarClock,
  Check,
  CheckSquare,
  ChevronRight,
  Clock,
  Code2,
  FileText,
  Folder,
  Grid2X2,
  KeyRound,
  Layers,
  MessageSquare,
  Package,
  Palette,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { Evidence, Task } from '../types.ts';

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

const ICONS = {
  activity: Activity,
  grid: Grid2X2,
  key: KeyRound,
  folder: Folder,
  search: Search,
  palette: Palette,
  bot: Bot,
  settings: Settings,
  message: MessageSquare,
  package: Package,
  calendar: CalendarClock,
  layers: Layers,
  users: Users,
  check: CheckSquare,
  shield: ShieldCheck,
  code: Code2,
  file: FileText,
  clock: Clock,
  plus: Plus,
  chevron: ChevronRight,
  arrow: ArrowUp,
  spark: Sparkles,
  close: X,
  alert: AlertTriangle,
};

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const Component = ICONS[name];
  return <Component width={size} height={size} strokeWidth={1.5} aria-hidden="true" />;
}

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

export function Button({
  variant = 'secondary',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const variantClass =
    variant === 'primary'
      ? 'tj-primary-btn'
      : variant === 'quiet'
        ? 'tj-quiet-btn'
        : variant === 'danger'
          ? 'tj-danger-btn'
          : 'tj-secondary-btn';
  return (
    <button type="button" className={cn(variantClass, className)} {...props}>
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cn('tj-icon-btn', className)} {...props}>
      {children}
    </button>
  );
}

export function SampleBadge() {
  return <span className="tj-sample-badge">Sample data</span>;
}

export function StatusPill({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'ok' | 'wait' | 'stop';
}) {
  const className =
    tone === 'accent'
      ? 'tj-status run'
      : tone === 'ok'
        ? 'tj-status ok'
        : tone === 'wait'
          ? 'tj-status wait'
          : tone === 'stop'
            ? 'tj-status stop'
            : 'tj-status';
  return <span className={className}>{children}</span>;
}

export function EvidenceChip({ evidence, onOpen }: { evidence: Evidence; onOpen: (evidence: Evidence) => void }) {
  return (
    <button
      type="button"
      className={cn('tj-evidence', evidence.tone)}
      onClick={() => onOpen(evidence)}
      aria-label={`Open evidence: ${evidence.label}`}
    >
      <Icon name={evidence.tone === 'stale' ? 'clock' : 'file'} size={12} />
      {evidence.label}
    </button>
  );
}

export function SectionHead({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="tj-section-head">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export function Readout({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="tj-readout">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <em>{note}</em>}
    </div>
  );
}

export function TaskRow({ task }: { task: Task }) {
  const tone = task.state === 'done' ? 'ok' : task.state === 'running' ? 'accent' : 'wait';
  const label = task.state === 'done' ? 'Done' : task.state === 'running' ? 'Running' : 'Waiting';
  return (
    <div className="tj-task-row">
      <div>
        <strong>{task.title}</strong>
        <small>{task.meta}</small>
      </div>
      <StatusPill tone={tone}>{label}</StatusPill>
    </div>
  );
}

export function Toggle({
  label,
  pressed,
  onChange,
  disabled = false,
}: {
  label: string;
  pressed: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="tj-toggle"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onChange}
      disabled={disabled}
    >
      <span />
    </button>
  );
}

export function CheckLine({ children }: { children: ReactNode }) {
  return (
    <div className="tj-a11y">
      <Check size={12} aria-hidden="true" />
      {children}
    </div>
  );
}
