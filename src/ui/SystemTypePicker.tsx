import { SYSTEM_TYPES, useStore, type SystemTypeKey } from '../store';
import { useIsMobile } from '../hooks/useMediaQuery';
import { useState } from 'react';

export function SystemTypePicker() {
  const active = useStore((s) => s.systemType);
  const setSystemType = useStore((s) => s.setSystemType);
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  return (
    <div
      className="border-b"
      style={{ borderColor: 'rgb(var(--surface-2))', background: 'rgb(var(--surface-0))' }}
    >
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-2 px-4 py-2 lg:px-6">
        <span
          className="mr-1 hidden text-[11px] uppercase tracking-wide sm:inline"
          style={{ color: 'rgb(var(--mute))' }}
        >
          System type
        </span>

        {isMobile && !open ? (
          <>
            {/* Compact view: only the active type + an expand button */}
            {SYSTEM_TYPES.filter((s) => s.id === active).map((s) => (
              <span
                key={s.id}
                className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                style={{ background: 'rgb(var(--accent))', color: '#fff' }}
              >
                {s.label}
              </span>
            ))}
            <button
              type="button"
              className="btn-ghost btn text-[11px]"
              onClick={() => setOpen(true)}
              aria-label="Show other system types"
            >
              + agents next
            </button>
          </>
        ) : (
          <>
            {SYSTEM_TYPES.map((s) => {
              const isActive = active === s.id;
              const disabled = !s.available;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={isActive}
                  onClick={() => setSystemType(s.id as SystemTypeKey)}
                  className="group flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors"
                  style={{
                    background: isActive ? 'rgb(var(--accent))' : 'rgb(var(--surface-2))',
                    color: isActive ? '#fff' : disabled ? 'rgb(var(--mute))' : 'rgb(var(--ink))',
                    opacity: disabled ? 0.65 : 1,
                    cursor: disabled ? 'not-allowed' : 'pointer',
                  }}
                  title={s.tagline}
                >
                  <span>{s.label}</span>
                  {disabled && (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{ background: 'rgb(var(--surface-0))', color: 'rgb(var(--mute))' }}
                    >
                      coming soon{s.planned ? ` · ${s.planned}` : ''}
                    </span>
                  )}
                </button>
              );
            })}
            {isMobile && (
              <button
                type="button"
                className="btn-ghost btn text-[11px]"
                onClick={() => setOpen(false)}
              >
                Less ▴
              </button>
            )}
          </>
        )}

        <span
          className="ml-2 hidden text-[11px] sm:inline"
          style={{ color: 'rgb(var(--mute))' }}
        >
          RAG today · agents next
        </span>
      </div>
    </div>
  );
}
