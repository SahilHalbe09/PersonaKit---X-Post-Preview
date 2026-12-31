import type { ReactNode } from 'react';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  title?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'solid' | 'subtle';
  iconOnly?: boolean;
  fullWidth?: boolean;
  bare?: boolean;
  ariaLabel?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  variant = 'subtle',
  iconOnly = false,
  fullWidth = false,
  bare = false,
  ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center ${
        bare
          ? 'gap-0.5'
          : 'gap-0.5 rounded-lg border border-[#222227] bg-[#0D0D10] p-0.5'
      } ${fullWidth ? 'w-full' : ''}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            title={opt.title ?? (iconOnly ? opt.label : undefined)}
            aria-label={iconOnly ? opt.label : undefined}
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] ${
              fullWidth ? 'flex-1' : ''
            } ${
              iconOnly
                ? size === 'md'
                  ? 'h-8 w-8'
                  : 'h-7 w-7'
                : size === 'xs'
                ? 'h-7 px-2 text-[11px]'
                : size === 'sm'
                ? 'h-7 px-2.5 text-[12px]'
                : 'h-8 px-3 text-[12px]'
            } ${
              active
                ? variant === 'solid'
                  ? 'bg-[#FAFAFA] text-[#09090B]'
                  : 'bg-white/[0.10] text-[#FAFAFA]'
                : 'text-[#A1A1AA] hover:bg-white/[0.06] hover:text-[#FAFAFA]'
            }`}
          >
            {opt.icon}
            {!iconOnly && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
  onReset?: () => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
  onReset,
  onDragStart,
  onDragEnd,
}: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#71717A]">{label}</span>
        <div className="flex items-center gap-2">
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="text-[10px] text-[#52525B] transition-colors hover:text-[#D4D4D8]"
            >
              Reset
            </button>
          )}
          <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
            {displayValue}
          </span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={onDragStart}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onBlur={onDragEnd}
        onKeyUp={onDragEnd}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="xs-slider"
        aria-label={label}
      />
    </div>
  );
}

export function Toast({
  message,
  actionLabel,
  onAction,
}: {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
}) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-canvas-hud="true"
      className={`fixed z-[120] flex items-center gap-2.5 rounded-[10px] border border-[#27272E] bg-[#111114]/95 px-3.5 py-2 text-[12px] font-medium text-[#FAFAFA] shadow-2xl backdrop-blur-md transition-opacity duration-150 ${
        actionLabel && onAction
          ? 'bottom-16 left-3 lg:bottom-4 lg:left-4'
          : 'bottom-16 left-1/2 -translate-x-1/2 sm:bottom-20'
      }`}
    >
      <span>{message}</span>
      {actionLabel && onAction && (
        <>
          <span className="h-3.5 w-px bg-[#27272E]" aria-hidden="true" />
          <button
            type="button"
            onClick={onAction}
            className="rounded-[6px] px-1.5 py-0.5 text-[11px] font-semibold text-[#FAFAFA] transition-colors hover:bg-[#222227]"
          >
            {actionLabel}
          </button>
        </>
      )}
    </div>
  );
}
