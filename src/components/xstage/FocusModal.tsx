import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Moon,
  Scan,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import type {
  MediaAssetState,
  ProfileIdentity,
  SampleContent,
  ScreenId,
  XTheme,
} from '../../types';
import { SCREEN_REGISTRY } from '../../types';
import { copyElementToClipboard, exportElementToPng } from '../../utils/exportPng';
import { SegmentedControl } from '../ui/Controls';
import { ScaledDesktopFrame } from '../ui/ScaledDesktopFrame';
import { renderXScreen } from './XScreens';

type ZoomOption = 'fit' | '75' | '100' | '125' | '150';

interface FocusModalProps {
  screenId: ScreenId;
  media: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  theme: XTheme;
  showSafeZones: boolean;
  onThemeChange: (t: XTheme) => void;
  onToggleSafeZones: () => void;
  onNavigate: (id: ScreenId) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onIdentityChange?: (patch: Partial<ProfileIdentity>) => void;
  onContentChange?: (patch: Partial<SampleContent>) => void;
  onUploadPfp?: (file: File) => void;
  onUploadBanner?: (file: File) => void;
}

export function FocusModal({
  screenId,
  media,
  identity,
  content,
  theme,
  showSafeZones,
  onThemeChange,
  onToggleSafeZones,
  onNavigate,
  onClose,
  onNotify,
  onIdentityChange,
  onContentChange,
  onUploadPfp,
  onUploadBanner,
}: FocusModalProps) {
  const [zoom, setZoom] = useState<ZoomOption>('fit');
  const [withPadding, setWithPadding] = useState(true);
  const [exporting, setExporting] = useState(false);
  const captureRef = useRef<HTMLDivElement | null>(null);

  const metaIndex = SCREEN_REGISTRY.findIndex((s) => s.id === screenId);
  const meta = SCREEN_REGISTRY[metaIndex];

  const goPrev = () => {
    const prev = SCREEN_REGISTRY[(metaIndex - 1 + SCREEN_REGISTRY.length) % SCREEN_REGISTRY.length];
    onNavigate(prev.id);
  };

  const goNext = () => {
    const next = SCREEN_REGISTRY[(metaIndex + 1) % SCREEN_REGISTRY.length];
    onNavigate(next.id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleDownload = async () => {
    if (!captureRef.current || exporting) return;
    setExporting(true);
    try {
      await exportElementToPng(
        captureRef.current,
        `xstage-${screenId}-${theme}.png`,
        withPadding ? '#09090B' : undefined,
        2
      );
      onNotify(`Exported ${meta.title}`);
    } catch {
      onNotify('Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async () => {
    if (!captureRef.current) return;
    try {
      const ok = await copyElementToClipboard(
        captureRef.current,
        withPadding ? '#09090B' : undefined,
        2
      );
      onNotify(ok ? 'Copied image' : 'Copy not supported');
    } catch {
      onNotify('Copy failed');
    }
  };

  const numericScale = zoom === 'fit' ? 1 : Number(zoom) / 100;

  const baseWidth =
    screenId === 'mobile-profile'
      ? 390
      : screenId === 'hover-card'
      ? 360
      : screenId === 'stress-test'
      ? 920
      : 600;

  const screenNode = renderXScreen(screenId, {
    media,
    identity,
    content,
    theme,
    showSafeZones,
    onIdentityChange,
    onContentChange,
    onUploadPfp,
    onUploadBanner,
  });

  const isDesktopProfile = screenId === 'desktop-profile';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      className="fixed inset-0 z-50 flex flex-col bg-[#09090B]/95 backdrop-blur-md transition-opacity duration-150"
      onClick={onClose}
    >
      {/* Clean Single-Row Top Bar */}
      <div
        className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[#1C1C20] bg-[#0C0C0E] px-3 sm:px-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous"
              title="Previous (←)"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#1C1C20] bg-[#121215] text-[#71717A] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA]"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next"
              title="Next (→)"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#1C1C20] bg-[#121215] text-[#71717A] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-[13px] font-medium text-[#FAFAFA]">{meta.title}</span>
            <span className="hidden font-mono text-[10px] tabular-nums text-[#52525B] sm:inline">
              {metaIndex + 1}/{SCREEN_REGISTRY.length}
            </span>
          </div>
        </div>

        {/* Desktop controls inline */}
        <div className="hidden items-center gap-2 lg:flex">
          <SegmentedControl<ZoomOption>
            size="xs"
            value={zoom}
            onChange={setZoom}
            options={[
              { value: 'fit', label: 'Fit' },
              { value: '75', label: '75%' },
              { value: '100', label: '100%' },
              { value: '125', label: '125%' },
              { value: '150', label: '150%' },
            ]}
          />

          <SegmentedControl<XTheme>
            size="xs"
            value={theme}
            onChange={onThemeChange}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dim', label: 'Dim' },
              { value: 'dark', label: 'Dark' },
            ]}
          />

          <button
            type="button"
            onClick={onToggleSafeZones}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[8px] border px-2.5 text-[11px] font-medium transition-colors duration-150 ${
              showSafeZones
                ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                : 'border-[#1C1C20] bg-[#121215] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
            }`}
          >
            <Scan className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Safe zones</span>
          </button>

          <button
            type="button"
            onClick={() => setWithPadding((p) => !p)}
            title="Include frame padding in export"
            className={`h-7 rounded-[8px] border px-2.5 text-[11px] font-medium transition-colors duration-150 ${
              withPadding
                ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                : 'border-[#1C1C20] bg-[#121215] text-[#71717A] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
            }`}
          >
            Pad
          </button>

          <button
            type="button"
            onClick={handleCopy}
            title="Copy image"
            aria-label="Copy image"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#1C1C20] bg-[#121215] text-[#A1A1AA] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA]"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={exporting}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-[#FAFAFA] px-3 text-[12px] font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] disabled:opacity-50 lg:h-7"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{exporting ? 'Exporting…' : 'Export'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#1C1C20] bg-[#121215] text-[#71717A] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA] lg:h-7 lg:w-7"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div
        className="xs-dot-grid xs-scroll flex flex-1 items-start justify-center overflow-auto p-3 sm:items-center sm:p-8"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-full origin-top transition-transform duration-150 sm:origin-center"
          style={{
            transform: zoom === 'fit' ? undefined : `scale(${numericScale})`,
            maxWidth: zoom === 'fit' ? '100%' : 'none',
          }}
        >
          <div
            ref={captureRef}
            className={`mx-auto w-full max-w-fit ${
              withPadding ? 'rounded-[16px] bg-[#09090B] p-2.5 sm:p-8' : ''
            }`}
          >
            <div
              className="w-full overflow-hidden rounded-[12px] border border-[#1C1C20]"
              style={{
                maxWidth: zoom === 'fit' ? `${baseWidth}px` : undefined,
                width: zoom === 'fit' ? '100%' : baseWidth,
              }}
            >
              {isDesktopProfile ? (
                <ScaledDesktopFrame targetWidth={600} disableScale={zoom !== 'fit'}>
                  {screenNode}
                </ScaledDesktopFrame>
              ) : (
                screenNode
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Thumb-friendly Bottom Control Bar on Mobile/Tablet */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-t border-[#1C1C20] bg-[#0C0C0E] px-3 py-2.5 lg:hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <SegmentedControl<XTheme>
          size="xs"
          iconOnly
          ariaLabel="Theme"
          value={theme}
          onChange={onThemeChange}
          options={[
            { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> },
            { value: 'dim', label: 'Dim', icon: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} /> },
            { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} /> },
          ]}
        />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSafeZones}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[8px] border px-2.5 text-[11px] font-medium transition-colors duration-150 ${
              showSafeZones
                ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                : 'border-[#1C1C20] bg-[#121215] text-[#A1A1AA]'
            }`}
          >
            <Scan className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Guides</span>
          </button>

          <button
            type="button"
            onClick={() => setWithPadding((p) => !p)}
            className={`h-7 rounded-[8px] border px-2.5 text-[11px] font-medium transition-colors duration-150 ${
              withPadding
                ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                : 'border-[#1C1C20] bg-[#121215] text-[#71717A]'
            }`}
          >
            Pad
          </button>

          <button
            type="button"
            onClick={handleCopy}
            title="Copy image"
            aria-label="Copy image"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#1C1C20] bg-[#121215] text-[#A1A1AA]"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
