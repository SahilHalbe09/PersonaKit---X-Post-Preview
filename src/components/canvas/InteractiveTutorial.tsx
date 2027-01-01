import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Minus, Play, X } from 'lucide-react';

export interface TourStepConfig {
  id: string;
  targetSelector: string;
  fallbackSelector?: string;
  title: string;
  body: (isMac: boolean) => ReactNode;
  preferredSide: 'top' | 'bottom';
  preferredAlign: 'start' | 'center' | 'end';
  showCanvasDropHint?: boolean;
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="mx-0.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-[4px] border border-[var(--xs-border)] bg-[var(--xs-kbd-bg)] px-1 align-middle font-mono text-[10px] font-medium tabular-nums text-[var(--xs-text-body)]">
      {children}
    </kbd>
  );
}

export const STUDIO_TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'media',
    targetSelector: '[data-tour-target="media-dock"]',
    title: 'Add your media',
    preferredSide: 'top',
    preferredAlign: 'center',
    showCanvasDropHint: true,
    body: (isMac) => (
      <>
        Drop images or press <Kbd>{isMac ? '⌘V' : 'Ctrl V'}</Kbd> anywhere—auto-routed to avatars,
        banners, and posts.
      </>
    ),
  },
  {
    id: 'navigate',
    targetSelector: '[data-tour-target="camera-tabs"]',
    fallbackSelector: '[data-tour-target="hud-top-left"]',
    title: 'Navigate the canvas',
    preferredSide: 'bottom',
    preferredAlign: 'start',
    body: (isMac) => (
      <>
        Jump between surfaces, pan with <Kbd>Space</Kbd> drag, or press{' '}
        <Kbd>{isMac ? '⇧1' : 'Shift 1'}</Kbd> to fit.
      </>
    ),
  },
  {
    id: 'themes',
    targetSelector: '[data-tour-target="theme-safe-zones"]',
    fallbackSelector: '[data-tour-target="hud-top-right"]',
    title: 'Themes & safe zones',
    preferredSide: 'bottom',
    preferredAlign: 'end',
    body: () => (
      <>
        Switch X themes, toggle safe zones <Kbd>S</Kbd>, or double-click any text to edit inline.
      </>
    ),
  },
  {
    id: 'compare',
    targetSelector: '[data-tour-target="compare-tab"]',
    fallbackSelector: '[data-tour-target="compare-dock"]',
    title: 'Compare side-by-side',
    preferredSide: 'bottom',
    preferredAlign: 'start',
    body: () => <>Drop 10–20+ images or hooks into Compare to shortlist winners fast.</>,
  },
  {
    id: 'export',
    targetSelector: '[data-tour-target="palette-export"]',
    fallbackSelector: '[data-tour-target="hud-top-right"]',
    title: 'Palette & clean export',
    preferredSide: 'bottom',
    preferredAlign: 'end',
    body: (isMac) => (
      <>
        Press <Kbd>{isMac ? '⌘K' : 'Ctrl K'}</Kbd> for quick actions, then export zero-chrome PNGs
        up to 4x.
      </>
    ),
  },
];

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const VIEWPORT_PAD = 12;
const SPOTLIGHT_PAD = 6;
const CARD_GAP = 14;

function findVisibleTarget(step: TourStepConfig): HTMLElement | null {
  const trySelect = (selector?: string) => {
    if (!selector) return null;
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return el;
  };
  return trySelect(step.targetSelector) ?? trySelect(step.fallbackSelector);
}

export interface InteractiveTutorialProps {
  open: boolean;
  minimized: boolean;
  stepIndex: number;
  stepCompleted: boolean;
  isMac: boolean;
  onStepChange: (nextIndex: number) => void;
  onMinimize: () => void;
  onResume: () => void;
  onSkip: () => void;
  onFinish: () => void;
}

export function InteractiveTutorial({
  open,
  minimized,
  stepIndex,
  stepCompleted,
  isMac,
  onStepChange,
  onMinimize,
  onResume,
  onSkip,
  onFinish,
}: InteractiveTutorialProps) {
  const step = STUDIO_TOUR_STEPS[Math.max(0, Math.min(STUDIO_TOUR_STEPS.length - 1, stepIndex))];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STUDIO_TOUR_STEPS.length - 1;

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [cardPos, setCardPos] = useState<{ left: number; top: number; ready: boolean }>({
    left: -9999,
    top: -9999,
    ready: false,
  });

  const measure = useCallback(() => {
    if (!open || minimized) return;
    const el = findVisibleTarget(step);
    const card = cardRef.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (!el) {
      setTargetRect(null);
      if (card) {
        const cw = card.offsetWidth || 292;
        const ch = card.offsetHeight || 148;
        setCardPos({
          left: Math.round(Math.max(VIEWPORT_PAD, (vw - cw) / 2)),
          top: Math.round(Math.max(VIEWPORT_PAD, vh - ch - 84)),
          ready: true,
        });
      }
      return;
    }

    const r = el.getBoundingClientRect();
    const box: RectBox = {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    };
    setTargetRect((prev) => {
      if (
        prev &&
        Math.abs(prev.left - box.left) < 0.5 &&
        Math.abs(prev.top - box.top) < 0.5 &&
        Math.abs(prev.width - box.width) < 0.5 &&
        Math.abs(prev.height - box.height) < 0.5
      ) {
        return prev;
      }
      return box;
    });

    if (!card) return;
    const cw = card.offsetWidth || 292;
    const ch = card.offsetHeight || 148;

    let left =
      step.preferredAlign === 'start'
        ? r.left
        : step.preferredAlign === 'end'
        ? r.right - cw
        : r.left + r.width / 2 - cw / 2;

    left = Math.max(VIEWPORT_PAD, Math.min(vw - VIEWPORT_PAD - cw, left));

    // If fallback resolved to bottom compare dock button, flip card above
    const isBottomHalf = r.top > vh / 2;
    const effectiveSide: 'top' | 'bottom' = isBottomHalf ? 'top' : step.preferredSide;

    let top =
      effectiveSide === 'top'
        ? r.top - SPOTLIGHT_PAD - CARD_GAP - ch
        : r.bottom + SPOTLIGHT_PAD + CARD_GAP;

    if (effectiveSide === 'top' && top < VIEWPORT_PAD) {
      top = Math.min(vh - VIEWPORT_PAD - ch, r.bottom + SPOTLIGHT_PAD + CARD_GAP);
    } else if (effectiveSide === 'bottom' && top + ch > vh - VIEWPORT_PAD) {
      top = Math.max(VIEWPORT_PAD, r.top - SPOTLIGHT_PAD - CARD_GAP - ch);
    }

    setCardPos({
      left: Math.round(left),
      top: Math.round(top),
      ready: true,
    });
  }, [minimized, open, step]);

  useLayoutEffect(() => {
    if (!open || minimized) return;
    measure();
    const raf = window.requestAnimationFrame(measure);
    const onUpdate = () => measure();
    window.addEventListener('resize', onUpdate);
    window.addEventListener('scroll', onUpdate, true);
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null;
    const targetEl = findVisibleTarget(step);
    if (ro && targetEl) ro.observe(targetEl);
    if (ro && cardRef.current) ro.observe(cardRef.current);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onUpdate);
      window.removeEventListener('scroll', onUpdate, true);
      ro?.disconnect();
    };
  }, [measure, minimized, open, step]);

  if (!open || typeof document === 'undefined') return null;

  // Minimized pill tucked cleanly near bottom-left
  if (minimized) {
    return createPortal(
      <button
        type="button"
        data-export-ignore="true"
        data-canvas-hud="true"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onResume}
        style={{ boxShadow: 'var(--xs-shadow-hud)' }}
        className="fixed bottom-16 left-3 z-[155] inline-flex h-8 items-center gap-2 rounded-full border border-[var(--xs-border)] bg-[var(--xs-popover-bg)] px-3 text-[12px] font-medium text-[var(--xs-text)] backdrop-blur-xl transition-colors hover:border-[var(--xs-border-strong)] md:bottom-4 md:left-4"
      >
        <Play className="h-3 w-3 text-[var(--xs-text-secondary)]" strokeWidth={1.6} />
        <span>Tour</span>
        <span className="font-mono text-[11px] tabular-nums text-[var(--xs-text-muted)]">
          {stepIndex + 1}/{STUDIO_TOUR_STEPS.length}
        </span>
      </button>,
      document.body
    );
  }

  return createPortal(
    <div
      data-export-ignore="true"
      className="pointer-events-none fixed inset-0 z-[155]"
      aria-live="polite"
    >
      {/* Subtle non-blocking canvas drop whisper on Step 1 */}
      {step.showCanvasDropHint && (
        <div
          data-export-ignore="true"
          className="pointer-events-none fixed inset-x-6 bottom-24 top-20 mx-auto hidden max-w-[780px] rounded-[24px] border border-dashed border-[var(--xs-border-strong)] opacity-70 sm:block"
        />
      )}

      {/* Subtle pulsing spotlight ring around the real target element */}
      {targetRect && (
        <div
          data-export-ignore="true"
          className="pointer-events-none fixed rounded-[14px] border border-[var(--xs-spotlight-ring)] transition-all duration-200 ease-out"
          style={{
            left: Math.round(targetRect.left - SPOTLIGHT_PAD),
            top: Math.round(targetRect.top - SPOTLIGHT_PAD),
            width: Math.round(targetRect.width + SPOTLIGHT_PAD * 2),
            height: Math.round(targetRect.height + SPOTLIGHT_PAD * 2),
            boxShadow: '0 0 0 1px var(--xs-spotlight-ring), 0 0 22px rgba(59,130,246,0.16)',
          }}
        >
          <span className="absolute inset-0 animate-pulse rounded-[14px] border border-[var(--xs-spotlight-ring)] opacity-45" />
        </div>
      )}

      {/* Compact non-blocking tour card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-label={`Studio tour step ${stepIndex + 1} of ${STUDIO_TOUR_STEPS.length}`}
        data-export-ignore="true"
        data-canvas-hud="true"
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        style={{
          left: cardPos.left,
          top: cardPos.top,
          visibility: cardPos.ready ? 'visible' : 'hidden',
          boxShadow: 'var(--xs-shadow-popover)',
        }}
        className="pointer-events-auto fixed w-[min(300px,calc(100vw-24px))] rounded-xl border border-[var(--xs-border)] bg-[var(--xs-popover-bg)] p-3.5 backdrop-blur-xl transition-[left,top] duration-200 ease-out"
      >
        {/* Top row: step counter, completion check, minimize, skip */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-medium tabular-nums text-[var(--xs-text-muted)]">
              {stepIndex + 1} / {STUDIO_TOUR_STEPS.length}
            </span>
            {stepCompleted && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-[1px] text-[10px] font-medium text-[var(--xs-success-text)]">
                <Check className="h-2.5 w-2.5" strokeWidth={2.2} />
                Done
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onMinimize}
              title="Minimize tour"
              aria-label="Minimize tour"
              className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={onSkip}
              title="Skip tour"
              className="inline-flex h-6 items-center gap-0.5 rounded-[6px] px-1.5 text-[11px] font-medium text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
            >
              <span>Skip</span>
              <X className="h-3 w-3" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Title & 1-sentence instruction */}
        <div className="space-y-1">
          <h3 className="text-[13px] font-semibold leading-tight text-[var(--xs-text)]">{step.title}</h3>
          <p className="text-[12px] leading-[18px] text-[var(--xs-text-secondary)]">{step.body(isMac)}</p>
        </div>

        {/* Footer controls */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div>
            {!isFirst && (
              <button
                type="button"
                onClick={() => onStepChange(stepIndex - 1)}
                className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)] px-2.5 text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Back</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (isLast) onFinish();
              else onStepChange(stepIndex + 1);
            }}
            className="inline-flex h-7 items-center gap-1 rounded-[7px] bg-[var(--xs-cta-bg)] px-3 text-[12px] font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)]"
          >
            <span>{isLast ? 'Start Designing' : 'Next'}</span>
            {!isLast && <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
