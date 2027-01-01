import { useEffect, useState, type RefObject } from 'react';
import { ArrowUpRight, RotateCcw, X } from 'lucide-react';
import type {
  CompareMediaSlot,
  CompareSurfaceMode,
  CompareVariant,
  MediaAssetState,
  MediaTransform,
  PostStudioState,
} from '../../types';
import {
  DEFAULT_MEDIA_TRANSFORM,
  isDefaultMediaTransform,
  resolveVariantMediaTransform,
} from '../../types';
import { AnchoredPortalMenu } from '../ui/AnchoredPortalMenu';
import { SegmentedControl, SliderRow } from '../ui/Controls';

export interface SlotTabOption {
  slot: CompareMediaSlot;
  label: string;
}

export function getSurfaceSlotTabs(
  surfaceMode: CompareSurfaceMode,
  variant?: CompareVariant
): SlotTabOption[] {
  if (surfaceMode === 'pfp-matrix' || surfaceMode === 'hover-card') {
    return [{ slot: 'avatar', label: 'Avatar' }];
  }
  if (surfaceMode === 'banner-strip') {
    return [
      { slot: 'banner', label: 'Banner' },
      { slot: 'avatar', label: 'Avatar' },
    ];
  }
  if (surfaceMode === 'desktop-profile' || surfaceMode === 'mobile-profile') {
    return [
      { slot: 'avatar', label: 'Avatar' },
      { slot: 'banner', label: 'Banner' },
    ];
  }
  // feed-post
  if (variant?.formatType === 'article') {
    return [
      { slot: 'articleCover', label: 'Cover' },
      { slot: 'avatar', label: 'Avatar' },
    ];
  }
  if (variant?.formatType === 'link-card') {
    return [
      { slot: 'linkImage', label: 'Link' },
      { slot: 'avatar', label: 'Avatar' },
    ];
  }
  if (variant?.formatType === 'text-only') {
    return [{ slot: 'avatar', label: 'Avatar' }];
  }
  return [
    { slot: 'post', label: 'Post' },
    { slot: 'avatar', label: 'Avatar' },
  ];
}

function getSlotPanBounds(slot: CompareMediaSlot): number {
  return slot === 'banner' ? 40 : 45;
}

function getSlotPreviewUrl(
  variant: CompareVariant,
  slot: CompareMediaSlot,
  media: MediaAssetState,
  postState: PostStudioState,
  slideIndex: number
): string | undefined {
  const o = variant.overrides;
  if (slot === 'avatar') return o.avatarUrl !== undefined ? o.avatarUrl : media.pfpUrl;
  if (slot === 'banner') return o.bannerUrl !== undefined ? o.bannerUrl : media.bannerUrl;
  if (slot === 'articleCover') {
    return o.articleCoverUrl !== undefined ? o.articleCoverUrl : postState.article.coverUrl;
  }
  if (slot === 'linkImage') {
    return o.linkImageUrl !== undefined ? o.linkImageUrl : postState.linkCard.imageUrl;
  }
  if (variant.formatType === 'carousel') {
    const slides =
      o.postMediaUrls !== undefined
        ? o.postMediaUrls
        : postState.carouselSlides.map((s) => s.url);
    return slides[slideIndex] ?? slides[0];
  }
  if (o.postMediaUrls !== undefined) return o.postMediaUrls[0];
  if (variant.formatType === 'quote-post') {
    return postState.quotePost.imageUrl ?? undefined;
  }
  return (
    postState.singleMedia.url ??
    media.postImageUrl ??
    postState.carouselSlides[0]?.url
  );
}

function hasExplicitTransform(
  variant: CompareVariant,
  slot: CompareMediaSlot,
  slideIndex: number
): boolean {
  const o = variant.overrides;
  if (slot === 'avatar') return Boolean(o.avatarTransform);
  if (slot === 'banner') return Boolean(o.bannerTransform);
  if (slot === 'articleCover') return Boolean(o.articleCoverTransform);
  if (slot === 'linkImage') return Boolean(o.linkImageTransform);
  return Boolean(o.postMediaTransforms?.[slideIndex]);
}

function isCustomImageSlot(variant: CompareVariant, slot: CompareMediaSlot): boolean {
  const o = variant.overrides;
  if (slot === 'avatar') return o.avatarUrl !== undefined;
  if (slot === 'banner') return o.bannerUrl !== undefined;
  if (slot === 'articleCover') return o.articleCoverUrl !== undefined;
  if (slot === 'linkImage') return o.linkImageUrl !== undefined;
  return o.postMediaUrls !== undefined;
}

export interface CompareVariantAdjustEditorProps {
  variant: CompareVariant;
  surfaceMode: CompareSurfaceMode;
  media: MediaAssetState;
  postState: PostStudioState;
  activeSlideIndex?: number;
  onActiveSlideChange?: (idx: number) => void;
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
}

export function CompareVariantAdjustEditor({
  variant,
  surfaceMode,
  media,
  postState,
  activeSlideIndex = 0,
  onActiveSlideChange,
  onTransformStart,
  onTransformEnd,
  onUpdateTransform,
  onResetTransform,
}: CompareVariantAdjustEditorProps) {
  const slotTabs = getSurfaceSlotTabs(surfaceMode, variant);
  const [slot, setSlot] = useState<CompareMediaSlot>(slotTabs[0]?.slot ?? 'avatar');
  const [localSlideIdx, setLocalSlideIdx] = useState(activeSlideIndex);

  useEffect(() => {
    if (!slotTabs.some((t) => t.slot === slot)) {
      setSlot(slotTabs[0]?.slot ?? 'avatar');
    }
  }, [slot, slotTabs]);

  useEffect(() => {
    setLocalSlideIdx(activeSlideIndex);
  }, [activeSlideIndex]);

  const isCarouselPost = slot === 'post' && variant.formatType === 'carousel';
  const slides = isCarouselPost
    ? variant.overrides.postMediaUrls !== undefined
      ? variant.overrides.postMediaUrls
      : postState.carouselSlides.map((s) => s.url)
    : [];
  const safeSlideIdx = isCarouselPost
    ? Math.min(localSlideIdx, Math.max(0, slides.length - 1))
    : 0;

  const transform = resolveVariantMediaTransform(
    variant.overrides,
    slot,
    media,
    safeSlideIdx
  );
  const panBound = getSlotPanBounds(slot);
  const previewUrl = getSlotPreviewUrl(variant, slot, media, postState, safeSlideIdx);
  const explicit = hasExplicitTransform(variant, slot, safeSlideIdx);
  const customImg = isCustomImageSlot(variant, slot);
  const isDefault = isDefaultMediaTransform(transform);
  const stateLabel = explicit
    ? isDefault
      ? 'Default'
      : 'Custom'
    : customImg
    ? 'Default'
    : slot === 'avatar' || slot === 'banner'
    ? 'Inherited'
    : 'Default';

  const handleSelectSlide = (idx: number) => {
    setLocalSlideIdx(idx);
    onActiveSlideChange?.(idx);
  };

  const thumbAspect =
    slot === 'avatar'
      ? 'h-16 w-16 rounded-full mx-auto'
      : slot === 'banner'
      ? 'aspect-[3/1] w-full rounded-[8px]'
      : slot === 'articleCover'
      ? 'aspect-[16/9] w-full rounded-[8px]'
      : slot === 'linkImage'
      ? 'aspect-[1.91/1] w-full rounded-[8px]'
      : 'aspect-[16/10] w-full rounded-[8px]';

  return (
    <div className="space-y-3" data-export-ignore="true">
      {/* Slot tabs when current surface exposes multiple media slots */}
      {slotTabs.length > 1 && (
        <SegmentedControl<CompareMediaSlot>
          fullWidth
          size="xs"
          ariaLabel="Adjustment slot"
          value={slot}
          onChange={setSlot}
          options={slotTabs.map((t) => ({ value: t.slot, label: t.label }))}
        />
      )}

      {/* Per-slide pills for multi-image carousels */}
      {isCarouselPost && slides.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <span className="xs-ui-caption text-[var(--xs-text-muted)]">Slide</span>
          <div className="flex flex-wrap items-center gap-1">
            {slides.map((_, idx) => {
              const active = idx === safeSlideIdx;
              const slideCustom = Boolean(
                variant.overrides.postMediaTransforms?.[idx] &&
                  !isDefaultMediaTransform(variant.overrides.postMediaTransforms[idx])
              );
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectSlide(idx)}
                  className={`relative inline-flex h-6 min-w-[24px] items-center justify-center rounded-[6px] border px-1.5 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                    active
                      ? 'border-[var(--xs-cta-bg)] bg-[var(--xs-cta-bg)] text-[var(--xs-cta-text)]'
                      : 'border-[var(--xs-border)] bg-[var(--xs-surface-alt)] text-[var(--xs-text-secondary)] hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]'
                  }`}
                >
                  {idx + 1}
                  {slideCustom && !active && (
                    <span
                      className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[#3B82F6]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Preview thumbnail reflecting exact zoom + X/Y transform */}
      <div className="relative rounded-[10px] border border-[var(--xs-border)] bg-[var(--xs-surface-sunken)] p-2">
        <div className={`overflow-hidden border border-[var(--xs-border)] bg-[var(--xs-surface-card)] ${thumbAspect}`}>
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={slot}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              style={{
                transform: `translate(${transform.panX}%, ${transform.panY}%) scale(${transform.zoom})`,
                transformOrigin: 'center center',
              }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-[var(--xs-text-muted)]">
              No image
            </div>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span
            className={`inline-flex items-center gap-1 font-mono text-[10px] ${
              stateLabel === 'Custom' ? 'text-[var(--xs-accent-text)]' : 'text-[var(--xs-text-muted)]'
            }`}
          >
            {stateLabel === 'Custom' && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]" aria-hidden="true" />
            )}
            {stateLabel}
          </span>
          <button
            type="button"
            disabled={isDefault && !explicit}
            onClick={() => onResetTransform([variant.id], slot, safeSlideIdx)}
            className="inline-flex h-7 items-center gap-1 rounded-[7px] px-2 text-[11px] font-medium text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)] disabled:opacity-35"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Sliders: Zoom, X, Y (exact Studio ranges + coalesced Undo transactions) */}
      <div className="space-y-2.5">
        <SliderRow
          label="Zoom"
          value={transform.zoom}
          min={1}
          max={2}
          step={0.02}
          displayValue={`${Math.round(transform.zoom * 100)}%`}
          onChange={(zoom) =>
            onUpdateTransform([variant.id], slot, { zoom }, safeSlideIdx)
          }
          onReset={
            Math.abs(transform.zoom - 1) >= 0.001
              ? () => onUpdateTransform([variant.id], slot, { zoom: 1 }, safeSlideIdx, true)
              : undefined
          }
          onDragStart={() => onTransformStart('Zoom Variant Image')}
          onDragEnd={onTransformEnd}
        />

        <div className="grid grid-cols-2 gap-3">
          <SliderRow
            label="X"
            value={transform.panX}
            min={-panBound}
            max={panBound}
            step={1}
            displayValue={`${transform.panX}%`}
            onChange={(panX) =>
              onUpdateTransform([variant.id], slot, { panX }, safeSlideIdx)
            }
            onDragStart={() => onTransformStart('Pan Variant Image')}
            onDragEnd={onTransformEnd}
          />
          <SliderRow
            label="Y"
            value={transform.panY}
            min={-panBound}
            max={panBound}
            step={1}
            displayValue={`${transform.panY}%`}
            onChange={(panY) =>
              onUpdateTransform([variant.id], slot, { panY }, safeSlideIdx)
            }
            onDragStart={() => onTransformStart('Pan Variant Image')}
            onDragEnd={onTransformEnd}
          />
        </div>
      </div>
    </div>
  );
}

export interface CompareMultiAdjustEditorProps {
  variants: CompareVariant[];
  surfaceMode: CompareSurfaceMode;
  media: MediaAssetState;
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
}

export function CompareMultiAdjustEditor({
  variants,
  surfaceMode,
  media,
  onTransformStart,
  onTransformEnd,
  onUpdateTransform,
  onResetTransform,
}: CompareMultiAdjustEditorProps) {
  const slotTabs: SlotTabOption[] =
    surfaceMode === 'pfp-matrix' || surfaceMode === 'hover-card'
      ? [{ slot: 'avatar', label: 'Avatar' }]
      : surfaceMode === 'desktop-profile' ||
        surfaceMode === 'mobile-profile' ||
        surfaceMode === 'banner-strip'
      ? [
          { slot: 'avatar', label: 'Avatar' },
          { slot: 'banner', label: 'Banner' },
        ]
      : [
          { slot: 'post', label: 'Post' },
          { slot: 'avatar', label: 'Avatar' },
          { slot: 'banner', label: 'Banner' },
        ];

  const [slot, setSlot] = useState<CompareMediaSlot>(slotTabs[0]?.slot ?? 'avatar');
  const ids = variants.map((v) => v.id);
  const first = variants[0];
  const transform = first
    ? resolveVariantMediaTransform(first.overrides, slot, media, 0)
    : DEFAULT_MEDIA_TRANSFORM;
  const panBound = getSlotPanBounds(slot);

  useEffect(() => {
    if (!slotTabs.some((t) => t.slot === slot)) {
      setSlot(slotTabs[0]?.slot ?? 'avatar');
    }
  }, [slot, slotTabs]);

  return (
    <div className="space-y-3" data-export-ignore="true">
      {slotTabs.length > 1 && (
        <SegmentedControl<CompareMediaSlot>
          fullWidth
          size="xs"
          ariaLabel="Batch adjustment slot"
          value={slot}
          onChange={setSlot}
          options={slotTabs.map((t) => ({ value: t.slot, label: t.label }))}
        />
      )}

      <div className="flex items-center justify-between">
        <span className="xs-mono-tech text-[11px] text-[var(--xs-text-secondary)]">
          {variants.length} selected
        </span>
        <button
          type="button"
          onClick={() => onResetTransform(ids, slot, 0)}
          className="inline-flex h-5 items-center gap-1 rounded-[5px] px-1.5 text-[11px] font-medium text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
        >
          <RotateCcw className="h-2.5 w-2.5" strokeWidth={1.5} />
          <span>Reset</span>
        </button>
      </div>

      <SliderRow
        label="Zoom"
        value={transform.zoom}
        min={1}
        max={2}
        step={0.02}
        displayValue={`${Math.round(transform.zoom * 100)}%`}
        onChange={(zoom) => onUpdateTransform(ids, slot, { zoom }, 0)}
        onReset={() => onUpdateTransform(ids, slot, { zoom: 1 }, 0, true)}
        onDragStart={() => onTransformStart(`Zoom ${ids.length} Variants`)}
        onDragEnd={onTransformEnd}
      />

      <div className="grid grid-cols-2 gap-3">
        <SliderRow
          label="X"
          value={transform.panX}
          min={-panBound}
          max={panBound}
          step={1}
          displayValue={`${transform.panX}%`}
          onChange={(panX) => onUpdateTransform(ids, slot, { panX }, 0)}
          onDragStart={() => onTransformStart(`Pan ${ids.length} Variants`)}
          onDragEnd={onTransformEnd}
        />
        <SliderRow
          label="Y"
          value={transform.panY}
          min={-panBound}
          max={panBound}
          step={1}
          displayValue={`${transform.panY}%`}
          onChange={(panY) => onUpdateTransform(ids, slot, { panY }, 0)}
          onDragStart={() => onTransformStart(`Pan ${ids.length} Variants`)}
          onDragEnd={onTransformEnd}
        />
      </div>
    </div>
  );
}

export interface CompareVariantAdjustPopoverProps extends CompareVariantAdjustEditorProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  variantIndex: number;
  onApplyToStudio: (variantId: string) => void;
  onClose: () => void;
}

export function CompareVariantAdjustPopover({
  open,
  anchorRef,
  variantIndex,
  onApplyToStudio,
  onClose,
  ...editorProps
}: CompareVariantAdjustPopoverProps) {
  const tag = `#${String(variantIndex + 1).padStart(2, '0')}`;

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
      ariaLabel={`${tag} · Adjust`}
      className="xs-popover flex max-h-[min(520px,calc(100vh-24px))] w-[272px] flex-col rounded-xl backdrop-blur-xl"
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--xs-border)] px-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="xs-mono-tech text-[11px] font-medium text-[var(--xs-accent-text)]">{tag}</span>
          <span className="xs-ui-label text-[var(--xs-text-muted)]">·</span>
          <span className="xs-ui-label truncate text-[var(--xs-text)]">Adjust</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close adjust popover"
          className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>

      <div className="xs-scroll min-h-0 flex-1 overflow-y-auto p-2.5">
        <CompareVariantAdjustEditor {...editorProps} />
      </div>

      <div className="shrink-0 border-t border-[var(--xs-border)] px-2.5 py-2">
        <button
          type="button"
          onClick={() => {
            onApplyToStudio(editorProps.variant.id);
            onClose();
          }}
          className="xs-ui-caption inline-flex h-7 w-full items-center justify-center gap-1.5 rounded-[7px] bg-[var(--xs-cta-bg)] font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.8} />
          <span>Apply to Studio</span>
        </button>
      </div>
    </AnchoredPortalMenu>
  );
}
