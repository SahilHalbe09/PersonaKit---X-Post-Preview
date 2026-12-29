import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Layers,
  Moon,
  Scan,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import type {
  ArticleData,
  LinkCardData,
  MediaAssetState,
  PostMetrics,
  PostStudioState,
  ProfileIdentity,
  QuotePostData,
  XTheme,
} from '../../types';
import { copyElementToClipboard, exportElementToPng } from '../../utils/exportPng';
import { SegmentedControl } from '../ui/Controls';
import { ScaledDesktopFrame } from '../ui/ScaledDesktopFrame';
import { DesktopPostColumn, MobilePostFrame } from './PostFormatScreens';

export type PostFocusTarget = 'desktop' | 'mobile' | 'both';
type ZoomOption = 'fit' | '75' | '100' | '125' | '150';

interface PostFormatFocusModalProps {
  target: PostFocusTarget;
  media: MediaAssetState;
  identity: ProfileIdentity;
  postState: PostStudioState;
  theme: XTheme;
  showSafeZones: boolean;
  onTargetChange: (t: PostFocusTarget) => void;
  onThemeChange: (t: XTheme) => void;
  onToggleSafeZones: () => void;
  onPostChange: (patch: Partial<PostStudioState>) => void;
  onIdentityChange?: (patch: Partial<ProfileIdentity>) => void;
  onArticleChange?: (patch: Partial<ArticleData>) => void;
  onLinkCardChange?: (patch: Partial<LinkCardData>) => void;
  onQuotePostChange?: (patch: Partial<QuotePostData>) => void;
  onMetricsChange?: (patch: Partial<PostMetrics>) => void;
  onUploadPfp?: (file: File) => void;
  onUploadSingleMedia?: (file: File) => void;
  onUploadArticleCover?: (file: File) => void;
  onUploadLinkImage?: (file: File) => void;
  onUploadQuoteImage?: (file: File) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function PostFormatFocusModal({
  target,
  media,
  identity,
  postState,
  theme,
  showSafeZones,
  onTargetChange,
  onThemeChange,
  onToggleSafeZones,
  onPostChange,
  onIdentityChange,
  onArticleChange,
  onLinkCardChange,
  onQuotePostChange,
  onMetricsChange,
  onUploadPfp,
  onUploadSingleMedia,
  onUploadArticleCover,
  onUploadLinkImage,
  onUploadQuoteImage,
  onClose,
  onNotify,
}: PostFormatFocusModalProps) {
  const [zoom, setZoom] = useState<ZoomOption>('fit');
  const [exporting, setExporting] = useState(false);
  const captureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleExport = async () => {
    if (!captureRef.current || exporting) return;
    setExporting(true);
    try {
      await exportElementToPng(
        captureRef.current,
        `xstage-${postState.format}-${target}-${theme}.png`,
        '#09090B',
        2
      );
      onNotify('Exported PNG');
    } catch {
      onNotify('Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async () => {
    if (!captureRef.current) return;
    try {
      const ok = await copyElementToClipboard(captureRef.current, '#09090B', 2);
      onNotify(ok ? 'Copied image' : 'Copy not supported');
    } catch {
      onNotify('Copy failed');
    }
  };

  const scale = zoom === 'fit' ? 1 : parseInt(zoom, 10) / 100;

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col bg-[#09090B]/95 backdrop-blur-md transition-opacity duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Focus preview"
    >
      {/* Clean Single-Row Top Bar */}
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[#1C1C20] bg-[#0C0C0E] px-3 sm:px-5">
        <SegmentedControl<PostFocusTarget>
          size="xs"
          value={target}
          onChange={onTargetChange}
          options={[
            { value: 'both', label: 'Both' },
            { value: 'desktop', label: 'Desktop' },
            { value: 'mobile', label: 'Mobile' },
          ]}
        />

        {/* Desktop inline controls */}
        <div className="hidden items-center gap-2 lg:flex">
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

          <button
            type="button"
            onClick={() =>
              onPostChange({ liquidGlassEnabled: !postState.liquidGlassEnabled })
            }
            className={`inline-flex h-7 items-center gap-1.5 rounded-[8px] border px-2.5 text-[11px] font-medium transition-colors duration-150 ${
              postState.liquidGlassEnabled
                ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                : 'border-[#1C1C20] bg-[#121215] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Liquid Glass</span>
          </button>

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
            onClick={handleExport}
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
      <div className="xs-dot-grid xs-scroll flex min-h-0 flex-1 items-start justify-center overflow-auto p-3 sm:p-8 md:p-10">
        <div
          className="w-full max-w-full transition-transform duration-150"
          style={{
            transform: zoom === 'fit' ? undefined : `scale(${scale})`,
            transformOrigin: 'top center',
          }}
        >
          <div
            ref={captureRef}
            className={`mx-auto w-full rounded-[16px] bg-[#09090B] p-3 sm:p-6 ${
              target === 'both'
                ? 'flex max-w-[1080px] flex-col items-center gap-6 xl:flex-row xl:items-start xl:justify-center xl:gap-8'
                : 'flex max-w-[680px] justify-center'
            }`}
          >
            {(target === 'desktop' || target === 'both') && (
              <div className="w-full max-w-[600px]">
                <div className="mb-2 text-[11px] font-medium text-[#71717A]">Desktop</div>
                <ScaledDesktopFrame targetWidth={600} disableScale={zoom !== 'fit'}>
                  <DesktopPostColumn
                    media={media}
                    identity={identity}
                    postState={postState}
                    theme={theme}
                    showSafeZones={showSafeZones}
                    onPostChange={onPostChange}
                    onIdentityChange={onIdentityChange}
                    onArticleChange={onArticleChange}
                    onLinkCardChange={onLinkCardChange}
                    onQuotePostChange={onQuotePostChange}
                    onMetricsChange={onMetricsChange}
                    onUploadPfp={onUploadPfp}
                    onUploadSingleMedia={onUploadSingleMedia}
                    onUploadArticleCover={onUploadArticleCover}
                    onUploadLinkImage={onUploadLinkImage}
                    onUploadQuoteImage={onUploadQuoteImage}
                  />
                </ScaledDesktopFrame>
              </div>
            )}

            {(target === 'mobile' || target === 'both') && (
              <div className="mx-auto flex w-full max-w-[390px] flex-col items-center">
                <div className="mb-2 w-full text-[11px] font-medium text-[#71717A]">Mobile iOS</div>
                <MobilePostFrame
                  media={media}
                  identity={identity}
                  postState={postState}
                  theme={theme}
                  showSafeZones={showSafeZones}
                  onPostChange={onPostChange}
                  onIdentityChange={onIdentityChange}
                  onArticleChange={onArticleChange}
                  onLinkCardChange={onLinkCardChange}
                  onQuotePostChange={onQuotePostChange}
                  onMetricsChange={onMetricsChange}
                  onUploadPfp={onUploadPfp}
                  onUploadSingleMedia={onUploadSingleMedia}
                  onUploadArticleCover={onUploadArticleCover}
                  onUploadLinkImage={onUploadLinkImage}
                  onUploadQuoteImage={onUploadQuoteImage}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Thumb-friendly Bottom Control Bar on Mobile/Tablet */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#1C1C20] bg-[#0C0C0E] px-3 py-2.5 lg:hidden">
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
            onClick={() =>
              onPostChange({ liquidGlassEnabled: !postState.liquidGlassEnabled })
            }
            className={`inline-flex h-7 items-center gap-1 rounded-[8px] border px-2 text-[11px] font-medium transition-colors duration-150 ${
              postState.liquidGlassEnabled
                ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                : 'border-[#1C1C20] bg-[#121215] text-[#A1A1AA]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Glass</span>
          </button>

          <button
            type="button"
            onClick={onToggleSafeZones}
            className={`inline-flex h-7 items-center gap-1 rounded-[8px] border px-2 text-[11px] font-medium transition-colors duration-150 ${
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
