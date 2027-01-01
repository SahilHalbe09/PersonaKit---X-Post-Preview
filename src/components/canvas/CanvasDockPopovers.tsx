import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Clipboard,
  GripVertical,
  ImagePlus,
  Layers,
  LayoutGrid,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ArticleData,
  AvatarSampleKey,
  CarouselMode,
  CompareBoardState,
  CompareMediaSlot,
  CompareSurfaceMode,
  CompareVariant,
  LinkCardData,
  LiquidGlassMode,
  MediaAssetState,
  MediaTransform,
  PostFormatId,
  PostLengthMode,
  PostMetrics,
  PostStudioState,
  ProfileIdentity,
  QuotePostData,
  SampleContent,
  VerifiedBadgeType,
} from '../../types';
import type { ExtractedClipboardImage } from '../../utils/clipboardImages';
import { getPostFoldCutoff, getSlideCropDiagnostics } from '../../utils/aspectRatio';
import type { EdgeDiagnostics } from '../../utils/contrastChecker';
import { SAMPLE_AVATARS } from '../../utils/sampleAssets';
import { SegmentedControl, SliderRow } from '../ui/Controls';
import {
  CompareMultiAdjustEditor,
  CompareVariantAdjustEditor,
} from './CompareVariantAdjustPopover';
import { CompareVariantMediaEditor } from './CompareVariantMediaPopover';

export type DockPopoverId = 'media' | 'profile' | 'posts' | 'compare';

interface CanvasDockPopoversProps {
  openPopover: DockPopoverId;
  compareMode: 'A' | 'B';
  compareState: CompareBoardState;
  media: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  postState: PostStudioState;
  diagnostics: EdgeDiagnostics;
  onClose: () => void;
  onCompareModeChange: (mode: 'A' | 'B') => void;
  onMediaChange: (patch: Partial<MediaAssetState>) => void;
  onIdentityChange: (patch: Partial<ProfileIdentity>) => void;
  onContentChange: (patch: Partial<SampleContent>) => void;
  onPostChange: (patch: Partial<PostStudioState>) => void;
  onArticleChange: (patch: Partial<ArticleData>) => void;
  onLinkCardChange: (patch: Partial<LinkCardData>) => void;
  onQuotePostChange: (patch: Partial<QuotePostData>) => void;
  onMetricsChange: (patch: Partial<PostMetrics>) => void;
  onUploadPfp: (file: File) => void;
  onUploadBanner: (file: File) => void;
  onUploadPostImage: (file: File) => void;
  onPasteIntoSlot: (slot: 'avatar' | 'banner' | 'post') => void;
  onSelectSampleAvatar: (key: AvatarSampleKey) => void;
  onRevertPfp: () => void;
  onRevertBanner: () => void;
  onRemovePostImage: () => void;
  onAddCarouselFiles: (files: FileList | File[]) => void;
  onReplaceCarouselSlide: (index: number, file: File) => void;
  onDeleteCarouselSlide: (index: number) => void;
  onReorderCarouselSlides: (fromIndex: number, toIndex: number) => void;
  onUploadArticleCover: (file: File) => void;
  onUploadLinkImage: (file: File) => void;
  onUploadQuoteImage: (file: File) => void;
  onResetIdentity: () => void;
  onResetContent: () => void;
  onFocusPostFormat: (format: PostFormatId) => void;
  onMediaSliderStart?: (label: string) => void;
  onMediaSliderEnd?: () => void;
  onUpdateCompareConfig: (patch: Partial<CompareBoardState>) => void;
  onBatchPasteToCompare: () => void;
  onAddCompareFiles: (files: FileList | File[]) => void;
  onSplitBulkCopyToVariants: (slot: 'postText' | 'bio' | 'displayName', rawText: string) => void;
  onSpawnThemeMatrix: () => void;
  onSpawnFormatMatrix: () => void;
  onClearEliminatedVariants: () => void;
  onResetCompareBoard: () => void;
  selectedCompareVariants?: { variant: CompareVariant; index: number }[];
  onUploadVariantMedia?: (
    variantId: string,
    slot: CompareMediaSlot,
    file: File,
    targetVariantIds?: string[]
  ) => void;
  onApplyImagesToVariant?: (
    variantIdOrIds: string | string[],
    images: ExtractedClipboardImage[],
    explicitSlot?: CompareMediaSlot
  ) => void;
  onClearVariantMediaSlot?: (variantId: string, slot: CompareMediaSlot) => void;
  onResetVariantMediaSlot?: (variantIds: string[], slot: CompareMediaSlot) => void;
  onUpdateVariantSlides?: (
    variantId: string,
    nextSlides: string[],
    label: string,
    nextTransforms?: Record<number, MediaTransform> | null
  ) => void;
  onVariantTransformStart?: (label: string) => void;
  onVariantTransformEnd?: () => void;
  onUpdateVariantTransform?: (
    variantIds: string[],
    slot: CompareMediaSlot,
    patch: Partial<MediaTransform>,
    slideIndex?: number,
    discrete?: boolean
  ) => void;
  onResetVariantTransform?: (
    variantIds: string[],
    slot: CompareMediaSlot,
    slideIndex?: number
  ) => void;
  onNotify?: (msg: string) => void;
}

function MiniSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between py-0.5 text-left"
    >
      <span className="xs-ui-caption font-medium text-[var(--xs-text)]">{label}</span>
      <span
        className={`relative inline-flex h-[18px] w-[32px] shrink-0 items-center rounded-full border transition-colors duration-150 ${
          checked
            ? 'border-[var(--xs-cta-bg)] bg-[var(--xs-cta-bg)]'
            : 'border-[var(--xs-border)] bg-[var(--xs-surface-sunken)]'
        }`}
      >
        <span
          className={`h-3 w-3 rounded-full transition-transform duration-150 ${
            checked
              ? 'translate-x-[15px] bg-[var(--xs-cta-text)]'
              : 'translate-x-[2px] bg-[var(--xs-text-muted)]'
          }`}
        />
      </span>
    </button>
  );
}

export function CanvasDockPopovers({
  openPopover,
  compareMode,
  compareState,
  media,
  identity,
  content,
  postState,
  diagnostics,
  onClose,
  onCompareModeChange,
  onMediaChange,
  onIdentityChange,
  onContentChange,
  onPostChange,
  onArticleChange,
  onLinkCardChange,
  onQuotePostChange,
  onMetricsChange,
  onUploadPfp,
  onUploadBanner,
  onUploadPostImage,
  onPasteIntoSlot,
  onSelectSampleAvatar,
  onRevertPfp,
  onRevertBanner,
  onRemovePostImage,
  onAddCarouselFiles,
  onReplaceCarouselSlide,
  onDeleteCarouselSlide,
  onReorderCarouselSlides,
  onUploadArticleCover,
  onUploadLinkImage,
  onUploadQuoteImage,
  onResetIdentity,
  onResetContent,
  onFocusPostFormat,
  onMediaSliderStart,
  onMediaSliderEnd,
  onUpdateCompareConfig,
  onBatchPasteToCompare,
  onAddCompareFiles,
  onSplitBulkCopyToVariants,
  onSpawnThemeMatrix,
  onSpawnFormatMatrix,
  onClearEliminatedVariants,
  onResetCompareBoard,
  selectedCompareVariants = [],
  onUploadVariantMedia,
  onApplyImagesToVariant,
  onClearVariantMediaSlot,
  onResetVariantMediaSlot,
  onUpdateVariantSlides,
  onVariantTransformStart,
  onVariantTransformEnd,
  onUpdateVariantTransform,
  onResetVariantTransform,
  onNotify,
}: CanvasDockPopoversProps) {
  const pfpInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const postInputRef = useRef<HTMLInputElement | null>(null);
  const carouselAddRef = useRef<HTMLInputElement | null>(null);
  const carouselReplaceRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const articleRef = useRef<HTMLInputElement | null>(null);
  const linkRef = useRef<HTMLInputElement | null>(null);
  const quoteRef = useRef<HTMLInputElement | null>(null);
  const compareFilesRef = useRef<HTMLInputElement | null>(null);

  const [dragSlideIdx, setDragSlideIdx] = useState<number | null>(null);
  const [overSlideIdx, setOverSlideIdx] = useState<number | null>(null);
  const [bulkCopySlot, setBulkCopySlot] = useState<'postText' | 'bio' | 'displayName'>('postText');
  const [bulkCopyText, setBulkCopyText] = useState('');
  const [mediaScope, setMediaScope] = useState<'variant' | 'global'>(
    selectedCompareVariants.length > 0 ? 'variant' : 'global'
  );
  const [variantMediaTab, setVariantMediaTab] = useState<'assets' | 'adjust'>('adjust');

  const selectionKey = selectedCompareVariants.map((s) => s.variant.id).join(',');
  useEffect(() => {
    setMediaScope(selectedCompareVariants.length > 0 ? 'variant' : 'global');
  }, [selectionKey, selectedCompareVariants.length]);

  const singleSelectedCompare =
    selectedCompareVariants.length === 1 ? selectedCompareVariants[0] : null;
  const multiSelectedCompare =
    selectedCompareVariants.length > 1 ? selectedCompareVariants : null;

  const editingSingleVariant =
    singleSelectedCompare &&
    mediaScope === 'variant' &&
    onUploadVariantMedia &&
    onApplyImagesToVariant &&
    onClearVariantMediaSlot &&
    onResetVariantMediaSlot &&
    onUpdateVariantSlides &&
    onNotify;

  const editingMultiVariants =
    multiSelectedCompare &&
    mediaScope === 'variant' &&
    onVariantTransformStart &&
    onVariantTransformEnd &&
    onUpdateVariantTransform &&
    onResetVariantTransform;

  const isGold = identity.verified === 'gold';
  const contrastPills = [
    { key: 'Light', res: diagnostics.light },
    { key: 'Dim', res: diagnostics.dim },
    { key: 'Dark', res: diagnostics.dark },
  ];

  const foldInfo = getPostFoldCutoff(postState.postText, postState.lengthMode === 'long');
  const eliminatedCount = compareState.variants.filter((v) => v.status === 'eliminated').length;

  const titleMap: Record<DockPopoverId, string> = {
    media: 'Media',
    profile: 'Profile',
    posts: 'Posts',
    compare: 'Compare',
  };

  return (
    <div
      role="dialog"
      aria-label={`${titleMap[openPopover]} controls`}
      className="xs-popover pointer-events-auto flex max-h-[min(560px,calc(100vh-148px))] w-[min(308px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl backdrop-blur-xl"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {/* Popover header */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--xs-border)] px-3.5">
        <span className="xs-ui-label text-[var(--xs-text)]">{titleMap[openPopover]}</span>
        <div className="flex items-center gap-2">
          {openPopover === 'media' && (
            <SegmentedControl<'A' | 'B'>
              size="xs"
              ariaLabel="Compare current vs default media"
              value={compareMode}
              onChange={onCompareModeChange}
              options={[
                { value: 'A', label: 'A', title: 'Your media' },
                { value: 'B', label: 'B', title: 'Default baseline' },
              ]}
            />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close popover"
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="xs-scroll min-h-0 flex-1 touch-pan-y overscroll-contain overflow-y-auto px-3.5 py-3.5">
        {openPopover === 'media' && (
          <div className="space-y-4">
            {selectedCompareVariants.length > 0 && (
              <div
                data-export-ignore="true"
                className="flex items-center gap-1 rounded-[9px] border border-[var(--xs-border)] bg-[var(--xs-surface-track)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setMediaScope('variant')}
                  className={`xs-ui-caption flex-1 rounded-[7px] px-2 py-1 font-medium transition-colors ${
                    mediaScope === 'variant'
                      ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                      : 'text-[var(--xs-text-muted)] hover:text-[var(--xs-text)]'
                  }`}
                >
                  {singleSelectedCompare ? (
                    <>
                      Editing{' '}
                      <span className="xs-mono-tech text-[var(--xs-accent-text)]">
                        #{String(singleSelectedCompare.index + 1).padStart(2, '0')}
                      </span>
                    </>
                  ) : (
                    <>
                      Editing{' '}
                      <span className="xs-mono-tech text-[var(--xs-accent-text)]">
                        {selectedCompareVariants.length}
                      </span>{' '}
                      selected
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMediaScope('global')}
                  className={`xs-ui-caption flex-1 rounded-[7px] px-2 py-1 font-medium transition-colors ${
                    mediaScope === 'global'
                      ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                      : 'text-[var(--xs-text-muted)] hover:text-[var(--xs-text)]'
                  }`}
                >
                  Global Studio
                </button>
              </div>
            )}

            {editingMultiVariants ? (
              <CompareMultiAdjustEditor
                variants={multiSelectedCompare.map((s) => s.variant)}
                surfaceMode={compareState.surfaceMode}
                media={media}
                onTransformStart={onVariantTransformStart}
                onTransformEnd={onVariantTransformEnd}
                onUpdateTransform={onUpdateVariantTransform}
                onResetTransform={onResetVariantTransform}
              />
            ) : editingSingleVariant ? (
              <div className="space-y-3">
                <SegmentedControl<'adjust' | 'assets'>
                  fullWidth
                  size="xs"
                  ariaLabel="Variant media editor mode"
                  value={variantMediaTab}
                  onChange={setVariantMediaTab}
                  options={[
                    { value: 'adjust', label: 'Adjust' },
                    { value: 'assets', label: 'Assets' },
                  ]}
                />
                {variantMediaTab === 'adjust' &&
                onVariantTransformStart &&
                onVariantTransformEnd &&
                onUpdateVariantTransform &&
                onResetVariantTransform ? (
                  <CompareVariantAdjustEditor
                    variant={singleSelectedCompare.variant}
                    surfaceMode={compareState.surfaceMode}
                    media={media}
                    postState={postState}
                    onTransformStart={onVariantTransformStart}
                    onTransformEnd={onVariantTransformEnd}
                    onUpdateTransform={onUpdateVariantTransform}
                    onResetTransform={onResetVariantTransform}
                  />
                ) : (
                  <CompareVariantMediaEditor
                    variant={singleSelectedCompare.variant}
                    variantIndex={singleSelectedCompare.index}
                    media={media}
                    postState={postState}
                    onUploadSlot={onUploadVariantMedia}
                    onApplyImages={onApplyImagesToVariant}
                    onClearSlot={onClearVariantMediaSlot}
                    onResetSlot={onResetVariantMediaSlot}
                    onUpdateSlides={onUpdateVariantSlides}
                    onNotify={onNotify}
                  />
                )}
              </div>
            ) : (
            <>
            {/* Avatar */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption font-medium text-[var(--xs-text)]">Avatar</span>
                <span className="xs-mono-tech text-[var(--xs-text-muted)]">1:1</span>
              </div>

              <div className="flex items-center gap-3">
                <div
                  className="h-12 w-12 shrink-0 overflow-hidden border border-[var(--xs-border)] bg-[var(--xs-surface-sunken)]"
                  style={{ borderRadius: isGold ? 9 : '9999px' }}
                >
                  <img
                    src={media.pfpUrl}
                    alt="Avatar"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    style={{
                      transform: `translate(${media.pfpPanX}%, ${media.pfpPanY}%) scale(${media.pfpZoom})`,
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => pfpInputRef.current?.click()}
                      className="xs-ui-caption inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-surface-raised)] font-medium text-[var(--xs-text)] transition-colors hover:border-[var(--xs-border-strong)]"
                    >
                      <Upload className="h-3 w-3 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                      <span>Replace</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPasteIntoSlot('avatar')}
                      title="Paste avatar from clipboard"
                      aria-label="Paste avatar"
                      className="xs-ui-caption inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-surface-raised)] text-[var(--xs-text-secondary)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                    >
                      <Clipboard className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={onRevertPfp}
                      title="Reset avatar"
                      className="xs-ui-caption inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
                    >
                      <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                    </button>
                  </div>
                  <SegmentedControl<AvatarSampleKey>
                    fullWidth
                    size="xs"
                    ariaLabel="Sample avatar"
                    value={media.pfpSample === 'photo' ? 'photo' : 'default'}
                    onChange={onSelectSampleAvatar}
                    options={[
                      { value: 'default', label: SAMPLE_AVATARS.default.label },
                      { value: 'photo', label: SAMPLE_AVATARS.photo.label },
                    ]}
                  />
                </div>
              </div>

              <input
                ref={pfpInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadPfp(f);
                  e.target.value = '';
                }}
              />

              {/* Inline 3-pill edge-contrast badge */}
              <div className="flex items-center gap-1.5">
                {contrastPills.map((item) => {
                  const isLow = item.res.status === 'low';
                  return (
                    <span
                      key={item.key}
                      title={`${item.key}: ${item.res.ratio.toFixed(1)}:1 contrast`}
                      className={`xs-mono-tech inline-flex flex-1 items-center justify-center gap-1 rounded-[6px] border py-1 ${
                        isLow
                          ? 'border-[var(--xs-warn-border)] bg-[var(--xs-warn-bg)] text-[var(--xs-warn-text)]'
                          : 'border-[var(--xs-border)] bg-[var(--xs-surface-alt)] text-[var(--xs-text-secondary)]'
                      }`}
                    >
                      <span>{item.key}</span>
                      {isLow ? (
                        <AlertTriangle className="h-2.5 w-2.5" strokeWidth={1.75} />
                      ) : (
                        <Check className="h-2.5 w-2.5 text-[var(--xs-success-text)]" strokeWidth={2} />
                      )}
                    </span>
                  );
                })}
              </div>

              <SliderRow
                label="Zoom"
                value={media.pfpZoom}
                min={1}
                max={2}
                step={0.02}
                displayValue={`${Math.round(media.pfpZoom * 100)}%`}
                onChange={(pfpZoom) => onMediaChange({ pfpZoom })}
                onReset={media.pfpZoom !== 1 ? () => onMediaChange({ pfpZoom: 1 }) : undefined}
                onDragStart={() => onMediaSliderStart?.('Zoom Avatar')}
                onDragEnd={onMediaSliderEnd}
              />
              <div className="grid grid-cols-2 gap-3">
                <SliderRow
                  label="X"
                  value={media.pfpPanX}
                  min={-45}
                  max={45}
                  step={1}
                  displayValue={`${media.pfpPanX}%`}
                  onChange={(pfpPanX) => onMediaChange({ pfpPanX })}
                  onDragStart={() => onMediaSliderStart?.('Pan Avatar')}
                  onDragEnd={onMediaSliderEnd}
                />
                <SliderRow
                  label="Y"
                  value={media.pfpPanY}
                  min={-45}
                  max={45}
                  step={1}
                  displayValue={`${media.pfpPanY}%`}
                  onChange={(pfpPanY) => onMediaChange({ pfpPanY })}
                  onDragStart={() => onMediaSliderStart?.('Pan Avatar')}
                  onDragEnd={onMediaSliderEnd}
                />
              </div>
            </section>

            <div className="h-px bg-[var(--xs-border)]" />

            {/* Banner */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption font-medium text-[var(--xs-text)]">Banner</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPasteIntoSlot('banner')}
                    title="Paste banner from clipboard"
                    className="xs-ui-caption inline-flex items-center gap-1 rounded-[6px] border border-[var(--xs-border)] bg-[var(--xs-surface-raised)] px-2 py-0.5 text-[var(--xs-text-secondary)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                  >
                    <Clipboard className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Paste</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRevertBanner}
                    className="xs-ui-caption inline-flex items-center gap-1 text-[var(--xs-text-muted)] transition-colors hover:text-[var(--xs-text)]"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
              <div
                onClick={() => bannerInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') bannerInputRef.current?.click();
                }}
                className="group relative aspect-[3/1] w-full cursor-pointer overflow-hidden rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-surface-sunken)] hover:border-[var(--xs-border-strong)]"
              >
                <img
                  src={media.bannerUrl}
                  alt="Banner"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  style={{
                    transform: `translate(${media.bannerPanX}%, ${media.bannerPanY}%) scale(${media.bannerZoom})`,
                  }}
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="xs-ui-caption inline-flex items-center gap-1 rounded-[6px] bg-white px-2.5 py-1 font-medium text-[#09090B]">
                    <Upload className="h-3 w-3" strokeWidth={1.75} />
                    Replace
                  </span>
                </div>
              </div>
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadBanner(f);
                  e.target.value = '';
                }}
              />
              <SliderRow
                label="Zoom"
                value={media.bannerZoom}
                min={1}
                max={2}
                step={0.02}
                displayValue={`${Math.round(media.bannerZoom * 100)}%`}
                onChange={(bannerZoom) => onMediaChange({ bannerZoom })}
                onReset={media.bannerZoom !== 1 ? () => onMediaChange({ bannerZoom: 1 }) : undefined}
                onDragStart={() => onMediaSliderStart?.('Zoom Banner')}
                onDragEnd={onMediaSliderEnd}
              />
              <div className="grid grid-cols-2 gap-3">
                <SliderRow
                  label="X"
                  value={media.bannerPanX}
                  min={-40}
                  max={40}
                  step={1}
                  displayValue={`${media.bannerPanX}%`}
                  onChange={(bannerPanX) => onMediaChange({ bannerPanX })}
                  onDragStart={() => onMediaSliderStart?.('Pan Banner')}
                  onDragEnd={onMediaSliderEnd}
                />
                <SliderRow
                  label="Y"
                  value={media.bannerPanY}
                  min={-40}
                  max={40}
                  step={1}
                  displayValue={`${media.bannerPanY}%`}
                  onChange={(bannerPanY) => onMediaChange({ bannerPanY })}
                  onDragStart={() => onMediaSliderStart?.('Pan Banner')}
                  onDragEnd={onMediaSliderEnd}
                />
              </div>
            </section>

            <div className="h-px bg-[var(--xs-border)]" />

            {/* Feed Post Image */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption font-medium text-[var(--xs-text)]">Feed image</span>
                {media.postImageUrl && (
                  <button
                    type="button"
                    onClick={onRemovePostImage}
                    className="xs-ui-caption inline-flex items-center gap-1 text-[var(--xs-text-muted)] hover:text-[var(--xs-danger-text)]"
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => postInputRef.current?.click()}
                  className="xs-ui-caption flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[var(--xs-border-dashed)] bg-[var(--xs-surface-alt)] font-medium text-[var(--xs-text-secondary)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                >
                  <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{media.postImageUrl ? 'Replace image' : 'Attach image'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPasteIntoSlot('post')}
                  title="Paste image from clipboard"
                  className="xs-ui-caption inline-flex h-8 items-center gap-1 rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-surface-raised)] px-2.5 font-medium text-[var(--xs-text-secondary)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                >
                  <Clipboard className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Paste</span>
                </button>
              </div>
              <input
                ref={postInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadPostImage(f);
                  e.target.value = '';
                }}
              />
            </section>

            <div className="h-px bg-[var(--xs-border)]" />

            {/* Carousel slides uploader & reorder list */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption font-medium text-[var(--xs-text)]">Carousel slides</span>
                <span className="xs-mono-tech text-[var(--xs-text-muted)]">
                  {postState.carouselSlides.length}/20
                </span>
              </div>

              <button
                type="button"
                onClick={() => carouselAddRef.current?.click()}
                className="xs-ui-caption flex h-8 w-full items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[var(--xs-border-dashed)] bg-[var(--xs-surface-alt)] font-medium text-[var(--xs-text-secondary)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Add slides</span>
              </button>
              <input
                ref={carouselAddRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) onAddCarouselFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              <div className="space-y-1">
                {postState.carouselSlides.map((slide, idx) => {
                  const diag = getSlideCropDiagnostics(slide.width, slide.height);
                  const isActive = idx === postState.activeSlideIndex;
                  const cropped = diag.mobile.cropped || diag.desktop.cropped;
                  return (
                    <div
                      key={slide.id}
                      draggable
                      onDragStart={() => setDragSlideIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (overSlideIdx !== idx) setOverSlideIdx(idx);
                      }}
                      onDragLeave={() => {
                        if (overSlideIdx === idx) setOverSlideIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragSlideIdx !== null && dragSlideIdx !== idx) {
                          onReorderCarouselSlides(dragSlideIdx, idx);
                        }
                        setDragSlideIdx(null);
                        setOverSlideIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragSlideIdx(null);
                        setOverSlideIdx(null);
                      }}
                      onClick={() => onPostChange({ activeSlideIndex: idx })}
                      className={`group flex cursor-pointer items-center gap-2 rounded-[8px] px-1.5 py-1.5 transition-colors ${
                        overSlideIdx === idx && dragSlideIdx !== idx
                          ? 'bg-[#3B82F6]/15 ring-1 ring-[#3B82F6]/60'
                          : isActive
                          ? 'bg-[var(--xs-active)]'
                          : 'hover:bg-[var(--xs-hover)]'
                      }`}
                    >
                      <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-[var(--xs-text-muted)]" strokeWidth={1.5} />
                      <span className="xs-mono-tech w-4 shrink-0 text-[var(--xs-text-muted)]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <img
                        src={slide.url}
                        alt={slide.name}
                        className="h-7 w-7 shrink-0 rounded-[4px] border border-[var(--xs-border)] object-cover"
                      />
                      <span className="min-w-0 flex-1 truncate text-[12px] text-[var(--xs-text-body)]">
                        {slide.name}
                      </span>
                      <span className={`xs-mono-tech shrink-0 ${cropped ? 'text-[var(--xs-warn-text)]' : 'text-[var(--xs-text-muted)]'}`}>
                        {diag.ratioLabel}
                      </span>
                      <div className="flex shrink-0 items-center opacity-0 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            carouselReplaceRefs.current[slide.id]?.click();
                          }}
                          title="Replace slide"
                          className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--xs-text-secondary)] hover:text-[var(--xs-text)]"
                        >
                          <RefreshCw className="h-2.5 w-2.5" strokeWidth={1.5} />
                        </button>
                        <input
                          ref={(el) => {
                            carouselReplaceRefs.current[slide.id] = el;
                          }}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) onReplaceCarouselSlide(idx, f);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          disabled={postState.carouselSlides.length <= 2}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCarouselSlide(idx);
                          }}
                          title="Delete slide"
                          className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--xs-text-secondary)] hover:text-[var(--xs-danger-text)] disabled:opacity-25"
                        >
                          <Trash2 className="h-2.5 w-2.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
            </>
            )}
          </div>
        )}

        {openPopover === 'profile' && (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="xs-ui-caption text-[var(--xs-text-muted)]">Name</span>
              <input
                type="text"
                value={identity.displayName}
                onChange={(e) => onIdentityChange({ displayName: e.target.value })}
                className="xs-input"
              />
            </label>
            <label className="block space-y-1">
              <span className="xs-ui-caption text-[var(--xs-text-muted)]">Handle</span>
              <div className="flex items-center rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-input-bg)] px-2.5 focus-within:border-[var(--xs-border-focus)]">
                <span className="xs-ui-body text-[var(--xs-text-muted)]">@</span>
                <input
                  type="text"
                  value={identity.handle}
                  onChange={(e) =>
                    onIdentityChange({ handle: e.target.value.replace(/^@/, '') })
                  }
                  className="xs-ui-body w-full bg-transparent py-1.5 pl-1 text-[var(--xs-text)] outline-none"
                />
              </div>
            </label>
            <div className="space-y-1">
              <span className="xs-ui-caption text-[var(--xs-text-muted)]">Verification badge</span>
              <SegmentedControl<VerifiedBadgeType>
                fullWidth
                size="xs"
                ariaLabel="Verification badge"
                value={identity.verified}
                onChange={(verified) => onIdentityChange({ verified })}
                options={[
                  { value: 'none', label: 'None' },
                  { value: 'blue', label: 'Blue' },
                  { value: 'gold', label: 'Gold' },
                  { value: 'grey', label: 'Grey' },
                ]}
              />
            </div>
            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">Bio</span>
                <span
                  className={`xs-mono-tech ${
                    identity.bio.length > 160 ? 'text-[var(--xs-warn-text)]' : 'text-[var(--xs-text-muted)]'
                  }`}
                >
                  {identity.bio.length}/160
                </span>
              </div>
              <textarea
                rows={3}
                value={identity.bio}
                onChange={(e) => onIdentityChange({ bio: e.target.value })}
                className="xs-input resize-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">Location</span>
                <input
                  type="text"
                  value={identity.location}
                  onChange={(e) => onIdentityChange({ location: e.target.value })}
                  className="xs-input"
                />
              </label>
              <label className="block space-y-1">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">Website</span>
                <input
                  type="text"
                  value={identity.website}
                  onChange={(e) => onIdentityChange({ website: e.target.value })}
                  className="xs-input"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="xs-ui-caption text-[var(--xs-text-muted)]">Joined</span>
              <input
                type="text"
                value={identity.joinDate}
                onChange={(e) => onIdentityChange({ joinDate: e.target.value })}
                className="xs-input"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">Following</span>
                <input
                  type="text"
                  value={identity.following}
                  onChange={(e) => onIdentityChange({ following: e.target.value })}
                  className="xs-input font-mono tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">Followers</span>
                <input
                  type="text"
                  value={identity.followers}
                  onChange={(e) => onIdentityChange({ followers: e.target.value })}
                  className="xs-input font-mono tabular-nums"
                />
              </label>
            </div>
            <div className="flex justify-end border-t border-[var(--xs-border)] pt-2.5">
              <button
                type="button"
                onClick={onResetIdentity}
                className="xs-ui-caption inline-flex items-center gap-1 text-[var(--xs-text-muted)] transition-colors hover:text-[var(--xs-text)]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>Reset profile</span>
              </button>
            </div>
          </div>
        )}

        {openPopover === 'posts' && (
          <div className="space-y-4">
            {/* Focus format switcher */}
            <div className="space-y-1.5">
              <span className="xs-ui-caption text-[var(--xs-text-muted)]">Format</span>
              <SegmentedControl<PostFormatId>
                fullWidth
                size="xs"
                ariaLabel="Post format"
                value={postState.format}
                onChange={(format) => {
                  onPostChange({ format });
                  onFocusPostFormat(format);
                }}
                options={[
                  { value: 'carousel', label: 'Carousel' },
                  { value: 'article', label: 'Article' },
                  { value: 'link-quote', label: 'Link' },
                ]}
              />
            </div>

            <div className="space-y-2.5">
              <span className="xs-ui-caption text-[var(--xs-text-muted)]">Carousel layout</span>
              <SegmentedControl<CarouselMode>
                fullWidth
                size="xs"
                ariaLabel="Carousel mode"
                value={postState.carouselMode}
                onChange={(carouselMode) => onPostChange({ carouselMode })}
                options={[
                  { value: 'carousel-2026', label: '2026 Carousel' },
                  { value: 'legacy-grid', label: 'Legacy grid' },
                ]}
              />
            </div>

            <div className="space-y-2.5 rounded-[10px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)] p-2.5">
              <MiniSwitch
                label="Mobile Liquid Glass bar"
                checked={postState.liquidGlassEnabled}
                onChange={(liquidGlassEnabled) => onPostChange({ liquidGlassEnabled })}
              />
              {postState.liquidGlassEnabled && (
                <SegmentedControl<LiquidGlassMode>
                  fullWidth
                  size="xs"
                  ariaLabel="Liquid Glass bar mode"
                  value={postState.liquidGlassMode}
                  onChange={(liquidGlassMode) => onPostChange({ liquidGlassMode })}
                  options={[
                    { value: 'expanded', label: 'Expanded' },
                    { value: 'compact', label: 'Compact' },
                  ]}
                />
              )}
              <SliderRow
                label="Scroll offset"
                value={postState.mobileScrollOffset}
                min={0}
                max={100}
                step={1}
                displayValue={`${Math.round(postState.mobileScrollOffset)}%`}
                onChange={(mobileScrollOffset) => onPostChange({ mobileScrollOffset })}
              />
            </div>

            <div className="h-px bg-[var(--xs-border)]" />

            {/* Post copy */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">Post copy</span>
                <SegmentedControl<PostLengthMode>
                  size="xs"
                  ariaLabel="Post length"
                  value={postState.lengthMode}
                  onChange={(lengthMode) =>
                    onPostChange({ lengthMode, showMoreExpanded: false })
                  }
                  options={[
                    { value: 'standard', label: '280' },
                    { value: 'long', label: 'Long' },
                  ]}
                />
              </div>
              <textarea
                rows={3}
                value={postState.postText}
                onChange={(e) => onPostChange({ postText: e.target.value })}
                className="xs-input resize-y"
              />
              <div className="flex items-center justify-between">
                <span className="xs-mono-tech text-[var(--xs-text-muted)]">
                  {foldInfo.charCount} chars
                </span>
                {foldInfo.shouldFold && (
                  <button
                    type="button"
                    onClick={() =>
                      onPostChange({ showMoreExpanded: !postState.showMoreExpanded })
                    }
                    className="xs-ui-caption font-medium text-[#3B82F6] hover:opacity-80"
                  >
                    {postState.showMoreExpanded ? 'Collapse fold' : 'Expand fold'}
                  </button>
                )}
              </div>
            </div>

            {/* Article controls */}
            <div className="space-y-2 border-t border-[var(--xs-border)] pt-3">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption font-medium text-[var(--xs-text)]">X Article</span>
                <SegmentedControl<'card' | 'reader'>
                  size="xs"
                  ariaLabel="Article view"
                  value={postState.articleReaderView ? 'reader' : 'card'}
                  onChange={(v) => onPostChange({ articleReaderView: v === 'reader' })}
                  options={[
                    { value: 'card', label: 'Card' },
                    { value: 'reader', label: 'Reader' },
                  ]}
                />
              </div>
              <input
                type="text"
                value={postState.article.headline}
                onChange={(e) => onArticleChange({ headline: e.target.value })}
                placeholder="Article headline"
                className="xs-input"
              />
              <button
                type="button"
                onClick={() => articleRef.current?.click()}
                className="xs-ui-caption flex h-8 w-full items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[var(--xs-border-dashed)] bg-[var(--xs-surface-alt)] text-[var(--xs-text-secondary)] hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Replace article cover</span>
              </button>
              <input
                ref={articleRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadArticleCover(f);
                  e.target.value = '';
                }}
              />
            </div>

            {/* Link & Quote controls */}
            <div className="space-y-2 border-t border-[var(--xs-border)] pt-3">
              <MiniSwitch
                label="Link card"
                checked={postState.linkCard.enabled}
                onChange={(enabled) => onLinkCardChange({ enabled })}
              />
              {postState.linkCard.enabled && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => linkRef.current?.click()}
                    className="xs-ui-caption flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[var(--xs-border-dashed)] bg-[var(--xs-surface-alt)] text-[var(--xs-text-secondary)] hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                  >
                    <Upload className="h-3 w-3" strokeWidth={1.5} />
                    <span>Link image</span>
                  </button>
                  <input
                    ref={linkRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onUploadLinkImage(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              )}
              <MiniSwitch
                label="Quote post"
                checked={postState.quotePost.enabled}
                onChange={(enabled) => onQuotePostChange({ enabled })}
              />
              {postState.quotePost.enabled && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => quoteRef.current?.click()}
                    className="xs-ui-caption flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[var(--xs-border-dashed)] bg-[var(--xs-surface-alt)] text-[var(--xs-text-secondary)] hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                  >
                    <ImagePlus className="h-3 w-3" strokeWidth={1.5} />
                    <span>{postState.quotePost.imageUrl ? 'Replace quote media' : 'Quote media'}</span>
                  </button>
                  {postState.quotePost.imageUrl && (
                    <button
                      type="button"
                      onClick={() => onQuotePostChange({ imageUrl: null, imageName: null })}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--xs-border)] text-[var(--xs-text-secondary)] hover:text-[var(--xs-danger-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  )}
                  <input
                    ref={quoteRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onUploadQuoteImage(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              )}
            </div>

            {/* Feed, Reply & DM Copy */}
            <div className="space-y-2.5 border-t border-[var(--xs-border)] pt-3">
              <label className="block space-y-1">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">Timeline post</span>
                <textarea
                  rows={2}
                  value={content.tweetText}
                  onChange={(e) => onContentChange({ tweetText: e.target.value })}
                  className="xs-input resize-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">Reply copy</span>
                <input
                  type="text"
                  value={content.replyText}
                  onChange={(e) => onContentChange({ replyText: e.target.value })}
                  className="xs-input"
                />
              </label>
              <label className="block space-y-1">
                <span className="xs-ui-caption text-[var(--xs-text-muted)]">DM message</span>
                <input
                  type="text"
                  value={content.dmMessage}
                  onChange={(e) => onContentChange({ dmMessage: e.target.value })}
                  className="xs-input"
                />
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['replies', 'reposts', 'likes', 'views'] as const).map((k) => (
                  <label key={k} className="block space-y-1">
                    <span className="block truncate text-[11px] capitalize text-[var(--xs-text-muted)]">
                      {k}
                    </span>
                    <input
                      type="text"
                      value={postState.metrics[k]}
                      onChange={(e) => onMetricsChange({ [k]: e.target.value })}
                      className="xs-input px-1.5 text-center font-mono text-[11px] tabular-nums"
                    />
                  </label>
                ))}
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onResetContent}
                  className="xs-ui-caption inline-flex items-center gap-1 text-[var(--xs-text-muted)] hover:text-[var(--xs-text)]"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                  <span>Reset copy</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {openPopover === 'compare' && (
          <div className="space-y-4">
            {/* Surface mode */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption font-medium text-[var(--xs-text)]">Surface</span>
                <span className="xs-mono-tech text-[var(--xs-text-muted)]">
                  {compareState.variants.length} items
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { value: 'feed-post', label: 'Feed' },
                    { value: 'desktop-profile', label: 'Desktop' },
                    { value: 'mobile-profile', label: 'Mobile' },
                    { value: 'hover-card', label: 'Hover' },
                    { value: 'pfp-matrix', label: 'PFP' },
                    { value: 'banner-strip', label: 'Banner' },
                  ] as { value: CompareSurfaceMode; label: string }[]
                ).map((opt) => {
                  const active = compareState.surfaceMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateCompareConfig({ surfaceMode: opt.value })}
                      className={`h-7 rounded-[7px] border text-[12px] font-medium transition-colors ${
                        active
                          ? 'border-[var(--xs-cta-bg)] bg-[var(--xs-cta-bg)] text-[var(--xs-cta-text)]'
                          : 'border-[var(--xs-border)] bg-[var(--xs-surface-alt)] text-[var(--xs-text-secondary)] hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Batch media intake */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onBatchPasteToCompare}
                className="xs-ui-caption inline-flex h-8 items-center justify-center gap-1.5 rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-surface-raised)] font-medium text-[var(--xs-text)] transition-colors hover:border-[var(--xs-border-strong)]"
              >
                <Clipboard className="h-3.5 w-3.5 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span>Batch Paste</span>
              </button>
              <button
                type="button"
                onClick={() => compareFilesRef.current?.click()}
                className="xs-ui-caption inline-flex h-8 items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[var(--xs-border-dashed)] bg-[var(--xs-surface-alt)] font-medium text-[var(--xs-text-secondary)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Add Files</span>
              </button>
              <input
                ref={compareFilesRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) onAddCompareFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="h-px bg-[var(--xs-border)]" />

            {/* Matrix spawners */}
            <div className="space-y-2">
              <span className="xs-ui-caption font-medium text-[var(--xs-text)]">Quick Matrix</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onSpawnThemeMatrix}
                  className="xs-ui-caption inline-flex h-8 items-center justify-center gap-1.5 rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)] font-medium text-[var(--xs-text-body)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                >
                  <Layers className="h-3.5 w-3.5 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                  <span>Theme Matrix</span>
                </button>
                <button
                  type="button"
                  onClick={onSpawnFormatMatrix}
                  className="xs-ui-caption inline-flex h-8 items-center justify-center gap-1.5 rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)] font-medium text-[var(--xs-text-body)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                  <span>Format Matrix</span>
                </button>
              </div>
            </div>

            <div className="h-px bg-[var(--xs-border)]" />

            {/* Bulk copy split */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="xs-ui-caption font-medium text-[var(--xs-text)]">Bulk Copy Split</span>
                <SegmentedControl<'postText' | 'bio' | 'displayName'>
                  size="xs"
                  ariaLabel="Bulk copy target slot"
                  value={bulkCopySlot}
                  onChange={setBulkCopySlot}
                  options={[
                    { value: 'postText', label: 'Post' },
                    { value: 'bio', label: 'Bio' },
                    { value: 'displayName', label: 'Name' },
                  ]}
                />
              </div>
              <textarea
                rows={4}
                value={bulkCopyText}
                onChange={(e) => setBulkCopyText(e.target.value)}
                placeholder={'One variant per line…\nHook option A\nHook option B'}
                className="xs-input resize-y"
              />
              <button
                type="button"
                disabled={!bulkCopyText.trim()}
                onClick={() => {
                  onSplitBulkCopyToVariants(bulkCopySlot, bulkCopyText);
                  setBulkCopyText('');
                }}
                className="xs-ui-caption flex h-8 w-full items-center justify-center rounded-[8px] bg-[var(--xs-cta-bg)] font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)] disabled:opacity-35"
              >
                Split Lines
              </button>
            </div>

            <div className="h-px bg-[var(--xs-border)]" />

            {/* Cleanup */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                disabled={eliminatedCount === 0}
                onClick={onClearEliminatedVariants}
                className="xs-ui-caption inline-flex items-center gap-1 text-[var(--xs-text-muted)] transition-colors hover:text-[var(--xs-danger-text)] disabled:opacity-35"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                <span>Clear Out ({eliminatedCount})</span>
              </button>
              <button
                type="button"
                onClick={onResetCompareBoard}
                className="xs-ui-caption inline-flex items-center gap-1 text-[var(--xs-text-muted)] transition-colors hover:text-[var(--xs-text)]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>Reset Compare</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
