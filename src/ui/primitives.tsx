import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`surface p-5 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-base font-semibold">{title}</h3>}
            {subtitle && (
              <p className="mt-1 text-sm" style={{ color: 'rgb(var(--mute))' }}>
                {subtitle}
              </p>
            )}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function LabelRow({
  label,
  hint,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="label">
        <span>{label}</span>
        {hint && <Tooltip content={hint} />}
      </label>
      {children}
    </div>
  );
}

export function NumberInput({
  value,
  onChange,
  min = 0,
  step = 1,
  yellow = false,
  className = '',
  ariaLabel,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  step?: number;
  yellow?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <input
      type="number"
      aria-label={ariaLabel}
      className={`input num ${yellow ? 'input-yellow' : ''} ${className}`}
      value={Number.isFinite(value) ? value : 0}
      min={min}
      step={step}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

export function Tooltip({ content }: { content: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label="Help"
        className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
        style={{ background: 'rgb(var(--surface-2))', color: 'rgb(var(--mute))' }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
      >
        ⓘ
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute left-5 top-0 z-30 max-w-xs rounded-md px-2.5 py-2 text-xs shadow-md"
          style={{
            background: 'rgb(var(--ink))',
            color: 'rgb(var(--surface-0))',
            whiteSpace: 'normal',
          }}
        >
          {content}
        </span>
      )}
    </span>
  );
}

export function Badge({
  children,
  variant = 'default',
}: {
  children: ReactNode;
  variant?: 'default' | 'accent' | 'warn' | 'danger' | 'muted';
}) {
  const bg =
    variant === 'accent'
      ? 'rgb(var(--accent) / 0.12)'
      : variant === 'warn'
      ? 'rgb(var(--warn) / 0.14)'
      : variant === 'danger'
      ? 'rgb(var(--danger) / 0.14)'
      : variant === 'muted'
      ? 'rgb(var(--surface-2))'
      : 'rgb(var(--surface-2))';
  const color =
    variant === 'accent'
      ? 'rgb(var(--accent))'
      : variant === 'warn'
      ? 'rgb(var(--warn))'
      : variant === 'danger'
      ? 'rgb(var(--danger))'
      : 'rgb(var(--ink))';
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ background: bg, color }}
    >
      {children}
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
      <span
        role="switch"
        aria-checked={checked}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onChange(!checked);
          }
        }}
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-5 w-9 flex-shrink-0 rounded-full transition-colors"
        style={{ background: checked ? 'rgb(var(--accent))' : 'rgb(var(--surface-2))' }}
      >
        <span
          className="absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform"
          style={{ transform: checked ? 'translateX(18px)' : 'translateX(2px)' }}
        />
      </span>
      {label && <span>{label}</span>}
    </label>
  );
}

export function useLocalToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const [action, setAction] = useState<{ label: string; run: () => void } | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (msg) {
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = setTimeout(() => setMsg(null), 5000);
    }
  }, [msg]);
  const show = (text: string, actionObj?: { label: string; run: () => void }) => {
    setMsg(text);
    setAction(actionObj ?? null);
  };
  const el = msg ? (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg px-4 py-2 text-sm shadow-lg"
      style={{ background: 'rgb(var(--ink))', color: 'rgb(var(--surface-0))' }}
    >
      {msg}
      {action && (
        <button
          className="ml-3 font-semibold underline"
          onClick={() => {
            action.run();
            setMsg(null);
          }}
        >
          {action.label}
        </button>
      )}
    </div>
  ) : null;
  return { show, toast: el };
}

export function Pill({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
      style={{
        background: active ? 'rgb(var(--accent))' : 'rgb(var(--surface-2))',
        color: active ? '#fff' : 'rgb(var(--ink))',
      }}
    >
      {children}
    </button>
  );
}
