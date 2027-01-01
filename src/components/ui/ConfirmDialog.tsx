import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ArrowUpRight } from 'lucide-react';

export type ConfirmDialogTone = 'destructive' | 'primary';

export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone: ConfirmDialogTone;
  onConfirm: () => void;
}

export interface ConfirmDialogProps extends Partial<ConfirmRequest> {
  open: boolean;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title = 'Confirm action',
  description = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'destructive',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const active = document.activeElement;
    previousFocusRef.current = active instanceof HTMLElement ? active : null;

    // Anti-misclick default: always focus Cancel first on destructive or broad actions
    const raf = window.requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(raf);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          // Ignore focus restore errors if element became unfocusable
        }
      }
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const isDestructive = tone === 'destructive';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
      return;
    }

    if (e.key === 'Tab') {
      const focusables = [cancelBtnRef.current, confirmBtnRef.current].filter(
        (el): el is HTMLButtonElement => Boolean(el && !el.disabled)
      );
      if (focusables.length === 0) return;

      const currentIdx = focusables.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) {
        const nextIdx = currentIdx <= 0 ? focusables.length - 1 : currentIdx - 1;
        focusables[nextIdx].focus();
      } else {
        const nextIdx = currentIdx === -1 || currentIdx >= focusables.length - 1 ? 0 : currentIdx + 1;
        focusables[nextIdx].focus();
      }
    }
  };

  return createPortal(
    <div
      data-export-ignore="true"
      data-canvas-hud="true"
      data-confirm-dialog="true"
      className="fixed inset-0 z-[220] flex items-center justify-center p-4 backdrop-blur-[2px]"
      style={{ backgroundColor: 'var(--xs-scrim)' }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
      }}
      onWheel={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        style={{ boxShadow: 'var(--xs-shadow-popover)' }}
        className="xs-popover w-full max-w-[380px] rounded-xl p-5 backdrop-blur-xl"
      >
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
              isDestructive
                ? 'border-[var(--xs-danger-border)] bg-[var(--xs-danger-bg)] text-[var(--xs-danger-text)]'
                : 'border-[var(--xs-border)] bg-[var(--xs-surface-alt)] text-[var(--xs-text)]'
            }`}
            aria-hidden="true"
          >
            {isDestructive ? (
              <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-[14px] font-semibold leading-snug tracking-[-0.015em] text-[var(--xs-text)]"
            >
              {title}
            </h2>
            <p
              id={descId}
              className="mt-1.5 text-[13px] font-normal leading-[1.5] tabular-nums text-[var(--xs-text-secondary)]"
            >
              {description}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="inline-flex h-8 items-center justify-center rounded-lg border border-[var(--xs-border)] bg-transparent px-3 text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:border-[var(--xs-border-strong)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--xs-border-focus)]"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={() => onConfirm?.()}
            className={`inline-flex h-8 items-center justify-center rounded-lg px-3 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--xs-surface-card)] ${
              isDestructive
                ? 'bg-[#E11D48] text-white hover:bg-[#BE123C] focus-visible:ring-[#E11D48]'
                : 'bg-[var(--xs-cta-bg)] text-[var(--xs-cta-text)] hover:bg-[var(--xs-cta-hover)] focus-visible:ring-[var(--xs-border-focus)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
