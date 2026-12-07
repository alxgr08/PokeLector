"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function TabList<T extends string>({ id, label, items, value, onChange }: {
  id: string; label: string; items: readonly { id: T; label: ReactNode }[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <nav className="tabs" role="tablist" aria-label={label}>
      {items.map((item, index) => (
        <button key={item.id} id={`${id}-tab-${item.id}`} type="button" role="tab"
          aria-selected={item.id === value} aria-controls={`${id}-panel`} tabIndex={item.id === value ? 0 : -1}
          className={item.id === value ? "active" : ""} onClick={() => onChange(item.id)}
          onKeyDown={(event) => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            const next = event.key === "ArrowRight" ? (index + 1) % items.length
              : event.key === "ArrowLeft" ? (index - 1 + items.length) % items.length
                : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : null;
            if (next === null) return;
            event.preventDefault();
            onChange(items[next].id);
            event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
          }}>
          {item.label}
        </button>
      ))}
    </nav>
  );
}

export function TabPanel({ id, value, children }: { id: string; value: string; children: ReactNode }) {
  return <div className="tab-panel" id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${value}`} tabIndex={0}>{children}</div>;
}

export function ScrollRegion({ label, children }: { label: string; children: ReactNode }) {
  return <div className="table-wrap" role="region" aria-label={label} tabIndex={0}>{children}</div>;
}

export function StateMessage({ state, children, onRetry }: {
  state: "loading" | "empty" | "error"; children: ReactNode; onRetry?: () => void;
}) {
  return (
    <div className={`state-message ${state === "error" ? "error banner" : "muted"}`} role={state === "error" ? "alert" : "status"}>
      <span>{children}</span>
      {onRetry && <button className="link" type="button" onClick={onRetry}>Reintentar</button>}
    </div>
  );
}

export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    const fallback = element.closest('[role="tabpanel"]');
    const overflow = document.body.style.overflow;
    const gutter = document.documentElement.style.scrollbarGutter;
    document.documentElement.style.scrollbarGutter = "stable";
    document.body.style.overflow = "hidden";
    element.showModal();
    return () => {
      if (element.open) element.close();
      document.body.style.overflow = overflow;
      document.documentElement.style.scrollbarGutter = gutter;
      const target = previous instanceof HTMLElement && previous.isConnected ? previous : fallback;
      if (target instanceof HTMLElement && target.isConnected) target.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog className="pokemon-dialog" ref={dialog} aria-labelledby={titleId} onClose={onClose}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
          .filter((element) => element.getClientRects().length > 0);
        const first = controls[0], last = controls.at(-1);
        if ((!event.shiftKey && document.activeElement === last) || (event.shiftKey && document.activeElement === first)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}>
      <div className="dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button className="link" type="button" onClick={onClose}>Cerrar</button>
      </div>
      {children}
    </dialog>
  );
}
