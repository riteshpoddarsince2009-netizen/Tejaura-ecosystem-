import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
} from 'react';
import { Search, X } from 'lucide-react';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--tj-accent-solid)] text-white border border-transparent hover:bg-[var(--tj-accent-hover)]',
  secondary:
    'bg-[var(--tj-surface)] text-[var(--tj-text)] border border-[var(--tj-border-strong)] hover:bg-[var(--tj-surface-muted)]',
  ghost:
    'bg-transparent text-[var(--tj-text-secondary)] border border-transparent hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]',
  danger:
    'bg-[var(--tj-danger-soft)] text-[var(--tj-danger)] border border-[var(--tj-danger-border)] hover:bg-[var(--tj-danger-soft-strong)]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'tj-focus inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45',
        size === 'sm' ? 'min-h-9 px-3 text-xs' : 'min-h-11 px-4 text-sm',
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'sm' | 'md';
}

export function IconButton({
  label,
  size = 'md',
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'tj-focus inline-flex shrink-0 items-center justify-center rounded-lg text-[var(--tj-text-secondary)] transition-colors hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)] disabled:cursor-not-allowed disabled:opacity-45',
        size === 'sm' ? 'h-8 w-8' : 'h-11 w-11',
        className,
      )}
      {...props}
    />
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)] font-semibold text-[var(--tj-accent-strong)]',
        size === 'sm' && 'h-7 w-7 text-[11px]',
        size === 'md' && 'h-9 w-9 text-xs',
        size === 'lg' && 'h-12 w-12 text-sm',
      )}
    >
      {initials || 'T'}
    </span>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
}) {
  const tones = {
    neutral:
      'border-[var(--tj-border)] bg-[var(--tj-surface-muted)] text-[var(--tj-text-secondary)]',
    accent:
      'border-[var(--tj-accent-border)] bg-[var(--tj-accent-soft)] text-[var(--tj-accent-strong)]',
    success:
      'border-[var(--tj-success-border)] bg-[var(--tj-success-soft)] text-[var(--tj-success)]',
    warning:
      'border-[var(--tj-warning-border)] bg-[var(--tj-warning-soft)] text-[var(--tj-warning)]',
    danger:
      'border-[var(--tj-danger-border)] bg-[var(--tj-danger-soft)] text-[var(--tj-danger)]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function SampleBadge({ children = 'Sample' }: { children?: ReactNode }) {
  return <Badge tone="warning">{children}</Badge>;
}

export function SearchField({
  value,
  onChange,
  placeholder = 'Search…',
  label = 'Search',
  className,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tj-text-tertiary)]"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="tj-focus h-10 w-full rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface)] pl-9 pr-9 text-sm text-[var(--tj-text)] outline-none placeholder:text-[var(--tj-text-tertiary)]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="tj-focus absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[var(--tj-text-tertiary)] hover:bg-[var(--tj-surface-muted)] hover:text-[var(--tj-text)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function Menu({
  children,
  className,
  onClose,
}: {
  children: ReactNode;
  className?: string;
  onClose?: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'),
    );
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(current + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(current - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      onClose?.();
    }
  }

  return (
    <div ref={menuRef} role="menu" onKeyDown={handleKeyDown} className={className}>
      {children}
    </div>
  );
}

export function TextInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'tj-focus h-11 w-full rounded-lg border border-[var(--tj-border)] bg-[var(--tj-surface)] px-3 text-sm text-[var(--tj-text)] outline-none placeholder:text-[var(--tj-text-tertiary)]',
        className,
      )}
      {...props}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--tj-border)] bg-[var(--tj-surface)] text-[var(--tj-text-secondary)]">
          {icon}
        </div>
      )}
      <h2 className="text-lg font-semibold tracking-[-0.01em] text-[var(--tj-text)]">
        {title}
      </h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--tj-text-secondary)]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'tj-skeleton rounded-lg bg-[var(--tj-surface-muted)]',
        className,
      )}
      aria-hidden="true"
    />
  );
}

export function Modal({
  title,
  description,
  children,
  onClose,
  dismissible = true,
  footer,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  onClose: () => void;
  dismissible?: boolean;
  footer?: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissible) {
        onClose();
      }
      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      const target =
        dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]') ??
        firstFocusable ??
        dialogRef.current;
      target?.focus();
    }, 0);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(timer);
      window.setTimeout(() => previous?.focus(), 0);
    };
  }, [dismissible, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="prototype-dialog-title"
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl border border-[var(--tj-border)] bg-[var(--tj-surface)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.28)] outline-none sm:p-6"
      >
        <h2
          id="prototype-dialog-title"
          className="text-base font-semibold tracking-[-0.01em] text-[var(--tj-text)]"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-sm leading-6 text-[var(--tj-text-secondary)]">
            {description}
          </p>
        )}
        {children && <div className="mt-4">{children}</div>}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Toast({
  message,
  actionLabel,
  onAction,
  onDismiss,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[min(92vw,480px)] -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-[var(--tj-border-strong)] bg-[var(--tj-surface-raised)] px-4 py-3 text-sm text-[var(--tj-text)] shadow-[0_16px_48px_rgba(0,0,0,0.24)]"
    >
      <span className="min-w-0">{message}</span>
      <div className="flex shrink-0 items-center gap-1">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="tj-focus rounded-md px-2 py-1 text-xs font-semibold text-[var(--tj-accent-strong)] hover:bg-[var(--tj-accent-soft)]"
          >
            {actionLabel}
          </button>
        )}
        <IconButton label="Dismiss notification" size="sm" onClick={onDismiss}>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  );
}
