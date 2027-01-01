import { useEffect, useState, type RefObject } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import type {
  CompareMediaSlot,
  CompareSurfaceMode,
  CompareVariant,
  MediaAssetState,
  MediaTransform,
  PostStudioState,
} from '../../types';
import type { ExtractedClipboardImage } from '../../utils/clipboardImages';
import { AnchoredPortalMenu } from '../ui/AnchoredPortalMenu';
import { SegmentedControl } from '../ui/Controls';
import { CompareVariantAdjustEditor } from './CompareVariantAdjustPopover';
import { CompareVariantMediaEditor } from './CompareVariantMediaPopover';

export type CompareEditTab = 'media' | 'adjust';

export interface CompareVariantEditPopoverProps {
  open: boolean;
  initialTab?: CompareEditTab;
  anchorRef: RefObject<HTMLElement | null>;
  variant: CompareVariant;
  variantIndex: number;
  surfaceMode: CompareSurfaceMode;
  media: MediaAssetState;
  postState: PostStudioState;
  activeSlideIndex?: number;
  onActiveSlideChange?: (idx: number) => void;
  onUploadSlot: (variantId: string, slot: CompareMediaSlot, file: File) => void;
  onApplyImages: (
    variantIds: string[],
    images: ExtractedClipboardImage[],
    explicitSlot?: CompareMediaSlot
  ) => void;
  onClearSlot: (variantId: string, slot: CompareMediaSlot) => void;
  onResetSlot: (variantIds: string[], slot: CompareMediaSlot) => void;
  onUpdateSlides: (
    variantId: string,
    nextSlides: string[],
    label: string,
    nextTransforms?: Record<number, MediaTransform> | null
  ) => void;
  onTransformStart: (label: string) => void;
  onTransformEnd: () => void;
  onUpdateTransform: (
    variantIds: string[],
    slot: CompareMediaSlot,
    patch: Partial<MediaTransform>,
    slideIndex?: number,
    discrete?: boolean
  ) => void;
  onResetTransform: (
    variantIds: string[],
    slot: CompareMediaSlot,
    slideIndex?: number
  ) => void;
  onApplyToStudio: (variantId: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function CompareVariantEditPopover({
  open,
  initialTab = 'media',
  anchorRef,
  variant,
  variantIndex,
  surfaceMode,
  media,
  postState,
  activeSlideIndex = 0,
  onActiveSlideChange,
  onUploadSlot,
  onApplyImages,
  onClearSlot,
  onResetSlot,
  onUpdateSlides,
  onTransformStart,
  onTransformEnd,
  onUpdateTransform,
  onResetTransform,
  onApplyToStudio,
  onNotify,
  onClose,
}: CompareVariantEditPopoverProps) {
  const [tab, setTab] = useState<CompareEditTab>(initialTab);
  const tag = `#${String(variantIndex + 1).padStart(2, '0')}`;

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [initialTab, open]);

  return (
    <AnchoredPortalMenu
      open={open}
      anchorRef={anchorRef}
      onClose={onClose}
      align="end"
      side="bottom"
      offset={6}
      zIndexClass="z-[120]"
      role="dialog"
      ariaLabel={`${tag} Edit`}
      className="xs-popover flex max-h-[min(560px,calc(100vh-24px))] w-[304px] flex-col rounded-xl backdrop-blur-xl"
    >
      {/* Unified Header: index + Media | Adjust tabs + close */}
      <div
        data-export-ignore="true"
        className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--xs-border)] px-3"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="font-mono text-[11px] font-medium tabular-nums text-[var(--xs-text-muted)]">
            {tag}
          </span>
          <span className="h-3.5 w-px bg-[var(--xs-border)]" aria-hidden="true" />
          <SegmentedControl<CompareEditTab>
            size="xs"
            bare
            ariaLabel="Edit variant tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'media', label: 'Media' },
              { value: 'adjust', label: 'Adjust' },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close edit popover"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>

      {/* Body */}
      <div className="xs-scroll min-h-0 flex-1 overflow-y-auto p-3">
        {tab === 'media' ? (
          <CompareVariantMediaEditor
            variant={variant}
            variantIndex={variantIndex}
            media={media}
            postState={postState}
            onUploadSlot={onUploadSlot}
            onApplyImages={onApplyImages}
            onClearSlot={onClearSlot}
            onResetSlot={onResetSlot}
            onUpdateSlides={onUpdateSlides}
            onNotify={onNotify}
          />
        ) : (
          <CompareVariantAdjustEditor
            variant={variant}
            surfaceMode={surfaceMode}
            media={media}
            postState={postState}
            activeSlideIndex={activeSlideIndex}
            onActiveSlideChange={onActiveSlideChange}
            onTransformStart={onTransformStart}
            onTransformEnd={onTransformEnd}
            onUpdateTransform={onUpdateTransform}
            onResetTransform={onResetTransform}
          />
        )}
      </div>

      {/* Footer */}
      <div
        data-export-ignore="true"
        className="shrink-0 border-t border-[var(--xs-border)] p-2.5"
      >
        <button
          type="button"
          onClick={() => {
            onApplyToStudio(variant.id);
            onClose();
          }}
          className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--xs-cta-bg)] text-[12px] font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Apply to Studio</span>
        </button>
      </div>
    </AnchoredPortalMenu>
  );
}
