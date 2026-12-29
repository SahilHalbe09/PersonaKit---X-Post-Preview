import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  GripVertical,
  ImagePlus,
  Layers,
  Link2,
  PlaySquare,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ArticleData,
  AvatarSampleKey,
  CarouselMode,
  InspectorTab,
  LinkCardData,
  LiquidGlassMode,
  MediaAssetState,
  PostFormatId,
  PostLengthMode,
  PostMetrics,
  PostStudioState,
  ProfileIdentity,
  QuotePostData,
  SingleMediaKind,
  VerifiedBadgeType,
} from '../../types';
import { getPostFoldCutoff, getSlideCropDiagnostics } from '../../utils/aspectRatio';
import { SAMPLE_AVATARS } from '../../utils/sampleAssets';
import { SegmentedControl, SliderRow } from '../ui/Controls';

interface PostInspectorPanelProps {
  state: PostStudioState;
  media: MediaAssetState;
  identity: ProfileIdentity;
  activeTab?: InspectorTab;
  onTabChange?: (tab: InspectorTab) => void;
  onChange: (patch: Partial<PostStudioState>) => void;
  onIdentityChange: (patch: Partial<ProfileIdentity>) => void;
  onUploadPfp: (file: File) => void;
  onRevertPfp: () => void;
  onSelectSampleAvatar: (key: AvatarSampleKey) => void;
  onResetIdentity: () => void;
  onArticleChange: (patch: Partial<ArticleData>) => void;
  onLinkCardChange: (patch: Partial<LinkCardData>) => void;
  onQuotePostChange: (patch: Partial<QuotePostData>) => void;
  onMetricsChange: (patch: Partial<PostMetrics>) => void;
  onAddCarouselFiles: (files: FileList | File[]) => void;
  onReplaceCarouselSlide: (index: number, file: File) => void;
  onDeleteCarouselSlide: (index: number) => void;
  onReorderCarouselSlides: (fromIndex: number, toIndex: number) => void;
  onUploadSingleMedia: (file: File) => void;
  onUploadArticleCover: (file: File) => void;
  onUploadLinkImage: (file: File) => void;
  onUploadQuoteImage: (file: File) => void;
  onResetSection: (section: 'carousel' | 'single' | 'article' | 'link-quote' | 'copy') => void;
}

const FORMAT_OPTIONS: Array<{
  id: PostFormatId;
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'carousel', label: 'Carousel', icon: Layers },
  { id: 'single-media', label: 'Single', icon: PlaySquare },
  { id: 'article', label: 'Article', icon: BookOpen },
  { id: 'link-quote', label: 'Link', icon: Link2 },
];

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
      <span className="text-[12px] font-medium text-[#FAFAFA]">{label}</span>
      <span
        className={`relative inline-flex h-[18px] w-[32px] shrink-0 items-center rounded-full border transition-colors duration-150 ${
          checked
            ? 'border-[#FAFAFA] bg-[#FAFAFA]'
            : 'border-[#222227] bg-[#121215]'
        }`}
      >
        <span
          className={`h-3 w-3 rounded-full transition-transform duration-150 ${
            checked
              ? 'translate-x-[15px] bg-[#09090B]'
              : 'translate-x-[2px] bg-[#71717A]'
          }`}
        />
      </span>
    </button>
  );
}

export function PostInspectorPanel({
  state,
  media,
  identity,
  activeTab,
  onTabChange,
  onChange,
  onIdentityChange,
  onUploadPfp,
  onRevertPfp,
  onSelectSampleAvatar,
  onResetIdentity,
  onArticleChange,
  onLinkCardChange,
  onQuotePostChange,
  onMetricsChange,
  onAddCarouselFiles,
  onReplaceCarouselSlide,
  onDeleteCarouselSlide,
  onReorderCarouselSlides,
  onUploadSingleMedia,
  onUploadArticleCover,
  onUploadLinkImage,
  onUploadQuoteImage,
  onResetSection,
}: PostInspectorPanelProps) {
  const [internalTab, setInternalTab] = useState<InspectorTab>('media');
  const tab = activeTab ?? internalTab;
  const setTab = (next: InspectorTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  const carouselAddRef = useRef<HTMLInputElement | null>(null);
  const carouselReplaceRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const singleRef = useRef<HTMLInputElement | null>(null);
  const articleRef = useRef<HTMLInputElement | null>(null);
  const linkRef = useRef<HTMLInputElement | null>(null);
  const quoteRef = useRef<HTMLInputElement | null>(null);
  const pfpInputRef = useRef<HTMLInputElement | null>(null);

  const [dragSlideIdx, setDragSlideIdx] = useState<number | null>(null);
  const [overSlideIdx, setOverSlideIdx] = useState<number | null>(null);
  const [dropzoneActive, setDropzoneActive] = useState(false);
  const [postFocused, setPostFocused] = useState(false);
  const [bioFocused, setBioFocused] = useState(false);

  const activeSlide =
    state.carouselSlides[state.activeSlideIndex] ?? state.carouselSlides[0] ?? null;
  const activeSlideDiag = activeSlide
    ? getSlideCropDiagnostics(activeSlide.width, activeSlide.height)
    : null;
  const singleDiag = getSlideCropDiagnostics(state.singleMedia.width, state.singleMedia.height);
  const foldInfo = getPostFoldCutoff(state.postText, state.lengthMode === 'long');
  const isGold = identity.verified === 'gold';

  const handleDropFiles = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDropzoneActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddCarouselFiles(e.dataTransfer.files);
    }
  };

  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-r border-[#1C1C20] bg-[#0C0C0E] lg:w-[300px]">
      {/* Pinned 3-tab switcher */}
      <div className="shrink-0 border-b border-[#1C1C20] px-4 py-3">
        <SegmentedControl<InspectorTab>
          fullWidth
          size="xs"
          ariaLabel="Inspector section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'media', label: 'Media' },
            { value: 'profile', label: 'Profile' },
            { value: 'copy', label: 'Copy' },
          ]}
        />
      </div>

      {/* Scrollable panel content */}
      <div className="xs-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {tab === 'media' && (
          <div className="space-y-5">
            {/* Compact 2×2 Format Selector */}
            <section className="space-y-2">
              <span className="block text-[11px] font-medium text-[#71717A]">Format</span>
              <div className="grid grid-cols-2 gap-1.5">
                {FORMAT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = state.format === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ format: opt.id })}
                      className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-[8px] border text-[12px] font-medium transition-colors duration-150 ${
                        active
                          ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                          : 'border-[#1C1C20] bg-[#121215] text-[#71717A] hover:border-[#2C2C33] hover:text-[#D4D4D8]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="h-px bg-[#1C1C20]" />

            {/* Format 1: Carousel */}
            {state.format === 'carousel' && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#FAFAFA]">Slides</span>
                  <button
                    type="button"
                    onClick={() => onResetSection('carousel')}
                    title="Reset carousel"
                    className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                    <span>Reset</span>
                  </button>
                </div>

                <SegmentedControl<CarouselMode>
                  fullWidth
                  size="xs"
                  ariaLabel="Carousel mode"
                  value={state.carouselMode}
                  onChange={(carouselMode) => onChange({ carouselMode })}
                  options={[
                    { value: 'carousel-2026', label: 'Carousel' },
                    { value: 'legacy-grid', label: 'Legacy grid' },
                  ]}
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropzoneActive(true);
                  }}
                  onDragLeave={() => setDropzoneActive(false)}
                  onDrop={handleDropFiles}
                  onClick={() => carouselAddRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      carouselAddRef.current?.click();
                    }
                  }}
                  className={`flex h-9 cursor-pointer items-center justify-between rounded-[8px] border border-dashed px-3 transition-colors duration-150 ${
                    dropzoneActive
                      ? 'border-[#FAFAFA] bg-[#17171B]'
                      : 'border-[#222227] bg-[#121215] hover:border-[#3F3F46]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA]">
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Drop slides</span>
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-[#52525B]">
                    {state.carouselSlides.length}/20
                  </span>
                  <input
                    ref={carouselAddRef}
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                      if (e.target.files && e.target.files.length > 0) {
                        onAddCarouselFiles(e.target.files);
                      }
                      e.target.value = '';
                    }}
                  />
                </div>

                {/* Reorderable rows */}
                <div className="space-y-1">
                  {state.carouselSlides.map((slide, idx) => {
                    const diag = getSlideCropDiagnostics(slide.width, slide.height);
                    const isSelected = idx === state.activeSlideIndex;
                    const isCroppedAny = diag.mobile.cropped || diag.desktop.cropped;
                    const tooltip = `iOS: ${diag.mobile.cropped ? diag.mobile.label : 'Uncropped'} · Web: ${
                      diag.desktop.cropped ? diag.desktop.label : 'Uncropped'
                    }`;

                    return (
                      <div
                        key={slide.id}
                        draggable
                        title={tooltip}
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
                        onClick={() => onChange({ activeSlideIndex: idx })}
                        className={`group flex cursor-pointer items-center gap-2 rounded-[8px] px-1.5 py-1.5 transition-colors duration-150 ${
                          overSlideIdx === idx && dragSlideIdx !== idx
                            ? 'bg-[#1D9BF0]/10 ring-1 ring-[#1D9BF0]/60'
                            : isSelected
                            ? 'bg-[#17171B]'
                            : 'hover:bg-[#121215]'
                        }`}
                      >
                        <GripVertical
                          className="h-3.5 w-3.5 shrink-0 cursor-grab text-[#3F3F46] group-hover:text-[#71717A]"
                          strokeWidth={1.5}
                        />
                        <span className="w-4 shrink-0 font-mono text-[10px] tabular-nums text-[#52525B]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="h-7 w-7 shrink-0 overflow-hidden rounded-[5px] border border-[#222227] bg-[#09090B]">
                          <img
                            src={slide.url}
                            alt={slide.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-medium text-[#D4D4D8]">
                            {slide.name}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] ${
                            isCroppedAny ? 'text-amber-400' : 'text-[#52525B]'
                          }`}
                        >
                          {isCroppedAny ? (
                            <AlertTriangle className="h-2.5 w-2.5" strokeWidth={1.75} />
                          ) : (
                            <Check className="h-2.5 w-2.5 text-emerald-500/80" strokeWidth={2} />
                          )}
                          {diag.ratioLabel}
                        </span>
                        <div className="flex shrink-0 items-center opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                          <button
                            type="button"
                            title="Replace slide"
                            onClick={(e) => {
                              e.stopPropagation();
                              carouselReplaceRefs.current[slide.id]?.click();
                            }}
                            className="inline-flex h-5 w-5 items-center justify-center rounded text-[#71717A] hover:text-[#FAFAFA]"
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
                              const file = e.target.files?.[0];
                              if (file) onReplaceCarouselSlide(idx, file);
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            title={
                              state.carouselSlides.length <= 2
                                ? 'Minimum 2 slides'
                                : 'Delete slide'
                            }
                            disabled={state.carouselSlides.length <= 2}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCarouselSlide(idx);
                            }}
                            className="inline-flex h-5 w-5 items-center justify-center rounded text-[#71717A] hover:text-rose-400 disabled:opacity-25"
                          >
                            <Trash2 className="h-2.5 w-2.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Compact active slide crop readout */}
                {activeSlide && activeSlideDiag && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <span
                      title={`iOS (4:5–20:17): ${activeSlide.width}×${activeSlide.height}`}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-[6px] border py-1 font-mono text-[10px] ${
                        activeSlideDiag.mobile.cropped
                          ? 'border-amber-500/25 bg-amber-500/10 text-amber-400'
                          : 'border-[#1C1C20] bg-[#121215] text-[#A1A1AA]'
                      }`}
                    >
                      <span>iOS</span>
                      {activeSlideDiag.mobile.cropped ? (
                        <span>−{activeSlideDiag.mobile.cropPercent}%</span>
                      ) : (
                        <Check className="h-2.5 w-2.5 text-emerald-500/90" strokeWidth={2} />
                      )}
                    </span>
                    <span
                      title={`Web (3:4–4:3): ${activeSlide.width}×${activeSlide.height}`}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-[6px] border py-1 font-mono text-[10px] ${
                        activeSlideDiag.desktop.cropped
                          ? 'border-amber-500/25 bg-amber-500/10 text-amber-400'
                          : 'border-[#1C1C20] bg-[#121215] text-[#A1A1AA]'
                      }`}
                    >
                      <span>Web</span>
                      {activeSlideDiag.desktop.cropped ? (
                        <span>−{activeSlideDiag.desktop.cropPercent}%</span>
                      ) : (
                        <Check className="h-2.5 w-2.5 text-emerald-500/90" strokeWidth={2} />
                      )}
                    </span>
                  </div>
                )}
              </section>
            )}

            {/* Format 2: Single Media */}
            {state.format === 'single-media' && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#FAFAFA]">Media</span>
                  <button
                    type="button"
                    onClick={() => onResetSection('single')}
                    title="Reset media"
                    className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                    <span>Reset</span>
                  </button>
                </div>

                <SegmentedControl<SingleMediaKind>
                  fullWidth
                  size="xs"
                  ariaLabel="Media type"
                  value={state.singleMedia.kind}
                  onChange={(kind) =>
                    onChange({ singleMedia: { ...state.singleMedia, kind } })
                  }
                  options={[
                    { value: 'image', label: 'Image' },
                    { value: 'video', label: 'Video' },
                  ]}
                />

                <div
                  onClick={() => singleRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      singleRef.current?.click();
                    }
                  }}
                  className="group relative aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[8px] border border-[#222227] bg-[#09090B] transition-colors duration-150 hover:border-[#3F3F46]"
                >
                  <img
                    src={state.singleMedia.url}
                    alt={state.singleMedia.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 backdrop-blur-[2px] transition-opacity duration-150 group-hover:opacity-100">
                    <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#09090B]">
                      <Upload className="h-3 w-3" strokeWidth={1.75} />
                      Replace
                    </span>
                  </div>
                </div>
                <input
                  ref={singleRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadSingleMedia(file);
                    e.target.value = '';
                  }}
                />

                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="tabular-nums text-[#71717A]">
                    {state.singleMedia.width}×{state.singleMedia.height} · {singleDiag.ratioLabel}
                  </span>
                  <span
                    className={
                      singleDiag.single.cropped ? 'text-amber-400' : 'text-emerald-500/90'
                    }
                  >
                    {singleDiag.single.cropped ? singleDiag.single.label : 'Uncropped'}
                  </span>
                </div>

                {state.singleMedia.kind === 'video' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    <label className="block space-y-1.5">
                      <span className="block text-[11px] font-medium text-[#71717A]">Duration</span>
                      <input
                        type="text"
                        value={state.singleMedia.duration}
                        onChange={(e) =>
                          onChange({
                            singleMedia: { ...state.singleMedia, duration: e.target.value },
                          })
                        }
                        className="xs-input font-mono"
                      />
                    </label>
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-medium text-[#71717A]">Audio</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            singleMedia: {
                              ...state.singleMedia,
                              muted: !state.singleMedia.muted,
                            },
                          })
                        }
                        className="flex h-[32px] w-full items-center justify-center rounded-[8px] border border-[#222227] bg-[#121215] text-[12px] font-medium text-[#FAFAFA] transition-colors duration-150 hover:border-[#3F3F46]"
                      >
                        {state.singleMedia.muted ? 'Muted' : 'On'}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Format 3: Article */}
            {state.format === 'article' && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#FAFAFA]">Cover</span>
                  <button
                    type="button"
                    onClick={() => onResetSection('article')}
                    title="Reset article"
                    className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                    <span>Reset</span>
                  </button>
                </div>

                <SegmentedControl<'card' | 'reader'>
                  fullWidth
                  size="xs"
                  ariaLabel="Article mode"
                  value={state.articleReaderView ? 'reader' : 'card'}
                  onChange={(mode) => onChange({ articleReaderView: mode === 'reader' })}
                  options={[
                    { value: 'card', label: 'Card' },
                    { value: 'reader', label: 'Reader' },
                  ]}
                />

                <div
                  onClick={() => articleRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      articleRef.current?.click();
                    }
                  }}
                  className="group relative aspect-[16/9] w-full cursor-pointer overflow-hidden rounded-[8px] border border-[#222227] bg-[#09090B] transition-colors duration-150 hover:border-[#3F3F46]"
                >
                  <img
                    src={state.article.coverUrl}
                    alt="Article cover"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 backdrop-blur-[2px] transition-opacity duration-150 group-hover:opacity-100">
                    <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#09090B]">
                      <Upload className="h-3 w-3" strokeWidth={1.75} />
                      Replace
                    </span>
                  </div>
                </div>
                <input
                  ref={articleRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadArticleCover(file);
                    e.target.value = '';
                  }}
                />
              </section>
            )}

            {/* Format 4: Link & Quote */}
            {state.format === 'link-quote' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#FAFAFA]">Attachments</span>
                  <button
                    type="button"
                    onClick={() => onResetSection('link-quote')}
                    title="Reset link and quote"
                    className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  <MiniSwitch
                    label="Link card"
                    checked={state.linkCard.enabled}
                    onChange={(enabled) => onLinkCardChange({ enabled })}
                  />
                  {state.linkCard.enabled && (
                    <div className="space-y-2.5 pl-0.5">
                      <div
                        onClick={() => linkRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            linkRef.current?.click();
                          }
                        }}
                        className="group relative aspect-[1.91/1] w-full cursor-pointer overflow-hidden rounded-[8px] border border-[#222227] bg-[#09090B] transition-colors duration-150 hover:border-[#3F3F46]"
                      >
                        <img
                          src={state.linkCard.imageUrl}
                          alt="Link card preview"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 backdrop-blur-[2px] transition-opacity duration-150 group-hover:opacity-100">
                          <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#09090B]">
                            <Upload className="h-3 w-3" strokeWidth={1.75} />
                            Replace
                          </span>
                        </div>
                      </div>
                      <input
                        ref={linkRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onUploadLinkImage(file);
                          e.target.value = '';
                        }}
                      />
                      <MiniSwitch
                        label="Headline strip"
                        checked={state.linkCard.showHeadlineStrip}
                        onChange={(showHeadlineStrip) =>
                          onLinkCardChange({ showHeadlineStrip })
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="h-px bg-[#1C1C20]" />

                <div className="space-y-2.5">
                  <MiniSwitch
                    label="Quote post"
                    checked={state.quotePost.enabled}
                    onChange={(enabled) => onQuotePostChange({ enabled })}
                  />
                  {state.quotePost.enabled && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => quoteRef.current?.click()}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[#222227] bg-[#121215] text-[11px] font-medium text-[#A1A1AA] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                      >
                        <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>{state.quotePost.imageUrl ? 'Replace image' : 'Add image'}</span>
                      </button>
                      {state.quotePost.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            onQuotePostChange({ imageUrl: null, imageName: null })
                          }
                          title="Remove quote image"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#222227] bg-[#121215] text-[#71717A] transition-colors hover:text-rose-400"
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
                          const file = e.target.files?.[0];
                          if (file) onUploadQuoteImage(file);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  )}
                </div>
              </section>
            )}

            <div className="h-px bg-[#1C1C20]" />

            {/* iOS 26 Liquid Glass Bar */}
            <section className="space-y-3">
              <MiniSwitch
                label="Liquid Glass bar"
                checked={state.liquidGlassEnabled}
                onChange={(liquidGlassEnabled) => onChange({ liquidGlassEnabled })}
              />

              {state.liquidGlassEnabled && (
                <SegmentedControl<LiquidGlassMode>
                  fullWidth
                  size="xs"
                  ariaLabel="Liquid Glass bar style"
                  value={state.liquidGlassMode}
                  onChange={(liquidGlassMode) => onChange({ liquidGlassMode })}
                  options={[
                    { value: 'expanded', label: 'Expanded' },
                    { value: 'compact', label: 'Compact' },
                  ]}
                />
              )}

              <SliderRow
                label="Scroll"
                value={state.mobileScrollOffset}
                min={0}
                max={100}
                step={1}
                displayValue={`${Math.round(state.mobileScrollOffset)}%`}
                onChange={(mobileScrollOffset) => onChange({ mobileScrollOffset })}
                onReset={
                  state.mobileScrollOffset !== 0
                    ? () => onChange({ mobileScrollOffset: 0 })
                    : undefined
                }
              />
            </section>
          </div>
        )}

        {tab === 'profile' && (
          <div className="space-y-4">
            {/* Synced mini Avatar */}
            <section className="space-y-2.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Avatar</span>
              <div className="flex items-center gap-3">
                <div
                  className="h-11 w-11 shrink-0 overflow-hidden border border-[#222227] bg-[#09090B]"
                  style={{ borderRadius: isGold ? 9 : '9999px' }}
                >
                  <img
                    src={media.pfpUrl}
                    alt="Avatar preview"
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
                      className="inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-[#222227] bg-[#121215] px-2 text-[11px] font-medium text-[#FAFAFA] transition-colors duration-150 hover:border-[#3F3F46]"
                    >
                      <Upload className="h-3 w-3 text-[#A1A1AA]" strokeWidth={1.5} />
                      <span>Replace</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRevertPfp}
                      title="Reset avatar"
                      className="inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[11px] text-[#71717A] transition-colors duration-150 hover:bg-[#121215] hover:text-[#FAFAFA]"
                    >
                      <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                      <span>Reset</span>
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
            </section>

            <div className="h-px bg-[#1C1C20]" />

            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="block text-[11px] font-medium text-[#71717A]">Name</span>
                <input
                  type="text"
                  value={identity.displayName}
                  onChange={(e) => onIdentityChange({ displayName: e.target.value })}
                  className="xs-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-[11px] font-medium text-[#71717A]">Handle</span>
                <div className="flex items-center rounded-[8px] border border-[#222227] bg-[#121215] px-2.5 transition-colors duration-150 hover:border-[#3F3F46] focus-within:border-[#52525B] focus-within:bg-[#151519]">
                  <span className="text-[12px] text-[#52525B]">@</span>
                  <input
                    type="text"
                    value={identity.handle}
                    onChange={(e) =>
                      onIdentityChange({ handle: e.target.value.replace(/^@/, '') })
                    }
                    className="w-full bg-transparent py-1.5 pl-1 text-[12px] text-[#FAFAFA] outline-none"
                  />
                </div>
              </label>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[#71717A]">Badge</span>
                <SegmentedControl<VerifiedBadgeType>
                  fullWidth
                  size="xs"
                  ariaLabel="Verification badge"
                  value={identity.verified}
                  onChange={(verified) => onIdentityChange({ verified })}
                  options={[
                    { value: 'none', label: 'None' },
                    { value: 'blue', label: 'Blue' },
                    { value: 'gold', label: 'Gold', title: 'Gold badge uses squircle avatar' },
                    { value: 'grey', label: 'Grey' },
                  ]}
                />
              </div>

              <label className="block space-y-1.5">
                <span className="block text-[11px] font-medium text-[#71717A]">Bio</span>
                <div className="relative">
                  <textarea
                    rows={3}
                    value={identity.bio}
                    onFocus={() => setBioFocused(true)}
                    onBlur={() => setBioFocused(false)}
                    onChange={(e) => onIdentityChange({ bio: e.target.value })}
                    className="xs-input resize-none pb-5 leading-relaxed"
                  />
                  {bioFocused && (
                    <span
                      className={`pointer-events-none absolute right-2.5 bottom-1.5 font-mono text-[10px] tabular-nums ${
                        identity.bio.length > 160 ? 'text-amber-400' : 'text-[#52525B]'
                      }`}
                    >
                      {identity.bio.length}/160
                    </span>
                  )}
                </div>
              </label>

              <div className="flex justify-end border-t border-[#1C1C20] pt-3">
                <button
                  type="button"
                  onClick={onResetIdentity}
                  className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'copy' && (
          <div className="space-y-3.5">
            {/* Post copy */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#71717A]">Post</span>
                <SegmentedControl<PostLengthMode>
                  size="xs"
                  ariaLabel="Length mode"
                  value={state.lengthMode}
                  onChange={(lengthMode) =>
                    onChange({ lengthMode, showMoreExpanded: false })
                  }
                  options={[
                    { value: 'standard', label: '280' },
                    { value: 'long', label: 'Long' },
                  ]}
                />
              </div>

              <div className="relative">
                <textarea
                  rows={4}
                  value={state.postText}
                  onFocus={() => setPostFocused(true)}
                  onBlur={() => setPostFocused(false)}
                  onChange={(e) => onChange({ postText: e.target.value })}
                  placeholder="Write post…"
                  className="xs-input resize-y pb-5 leading-relaxed"
                />
                {postFocused && (
                  <span
                    className={`pointer-events-none absolute right-2.5 bottom-1.5 font-mono text-[10px] tabular-nums ${
                      foldInfo.shouldFold ? 'text-[#1D9BF0]' : 'text-[#52525B]'
                    }`}
                  >
                    {foldInfo.charCount}
                    {state.lengthMode === 'standard' ? '/280' : ''}
                  </span>
                )}
              </div>

              {foldInfo.shouldFold && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({ showMoreExpanded: !state.showMoreExpanded })
                  }
                  className="text-[11px] font-medium text-[#1D9BF0] transition-opacity hover:opacity-80"
                >
                  {state.showMoreExpanded ? 'Collapse fold' : 'Expand post'}
                </button>
              )}
            </div>

            {/* Conditional Article copy */}
            {state.format === 'article' && (
              <>
                <div className="h-px bg-[#1C1C20]" />
                <div className="space-y-2.5">
                  <label className="block space-y-1.5">
                    <span className="block text-[11px] font-medium text-[#71717A]">Headline</span>
                    <input
                      type="text"
                      value={state.article.headline}
                      onChange={(e) => onArticleChange({ headline: e.target.value })}
                      className="xs-input"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="block text-[11px] font-medium text-[#71717A]">Excerpt</span>
                    <textarea
                      rows={2}
                      value={state.article.subtitle}
                      onChange={(e) => onArticleChange({ subtitle: e.target.value })}
                      className="xs-input resize-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="block text-[11px] font-medium text-[#71717A]">Body</span>
                    <textarea
                      rows={4}
                      value={state.article.body}
                      onChange={(e) => onArticleChange({ body: e.target.value })}
                      className="xs-input resize-y leading-relaxed"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="block text-[11px] font-medium text-[#71717A]">Read time</span>
                    <input
                      type="text"
                      value={state.article.readTime}
                      onChange={(e) => onArticleChange({ readTime: e.target.value })}
                      className="xs-input font-mono"
                    />
                  </label>
                </div>
              </>
            )}

            {/* Conditional Link & Quote copy */}
            {state.format === 'link-quote' && state.linkCard.enabled && (
              <>
                <div className="h-px bg-[#1C1C20]" />
                <div className="space-y-2.5">
                  <span className="block text-[11px] font-medium text-[#71717A]">Link card</span>
                  <input
                    type="text"
                    placeholder="domain.io"
                    value={state.linkCard.domain}
                    onChange={(e) => onLinkCardChange({ domain: e.target.value })}
                    className="xs-input font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Card title"
                    value={state.linkCard.title}
                    onChange={(e) => onLinkCardChange({ title: e.target.value })}
                    className="xs-input"
                  />
                </div>
              </>
            )}

            {state.format === 'link-quote' && state.quotePost.enabled && (
              <>
                <div className="h-px bg-[#1C1C20]" />
                <div className="space-y-2.5">
                  <span className="block text-[11px] font-medium text-[#71717A]">Quote</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Name"
                      value={state.quotePost.authorName}
                      onChange={(e) => onQuotePostChange({ authorName: e.target.value })}
                      className="xs-input"
                    />
                    <input
                      type="text"
                      placeholder="handle"
                      value={state.quotePost.authorHandle}
                      onChange={(e) =>
                        onQuotePostChange({
                          authorHandle: e.target.value.replace(/^@/, ''),
                        })
                      }
                      className="xs-input font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={state.quotePost.verified}
                      onChange={(e) =>
                        onQuotePostChange({
                          verified: e.target.value as VerifiedBadgeType,
                        })
                      }
                      className="xs-input"
                    >
                      <option value="none">No badge</option>
                      <option value="blue">Blue</option>
                      <option value="gold">Gold</option>
                      <option value="grey">Grey</option>
                    </select>
                    <input
                      type="text"
                      placeholder="6h"
                      value={state.quotePost.time}
                      onChange={(e) => onQuotePostChange({ time: e.target.value })}
                      className="xs-input font-mono"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={state.quotePost.text}
                    onChange={(e) => onQuotePostChange({ text: e.target.value })}
                    className="xs-input resize-none leading-relaxed"
                  />
                </div>
              </>
            )}

            <div className="h-px bg-[#1C1C20]" />

            {/* Metrics + Time */}
            <div className="space-y-2.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Metrics</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#52525B]">Replies</span>
                  <input
                    type="text"
                    value={state.metrics.replies}
                    onChange={(e) => onMetricsChange({ replies: e.target.value })}
                    className="xs-input font-mono tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#52525B]">Reposts</span>
                  <input
                    type="text"
                    value={state.metrics.reposts}
                    onChange={(e) => onMetricsChange({ reposts: e.target.value })}
                    className="xs-input font-mono tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#52525B]">Likes</span>
                  <input
                    type="text"
                    value={state.metrics.likes}
                    onChange={(e) => onMetricsChange({ likes: e.target.value })}
                    className="xs-input font-mono tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#52525B]">Views</span>
                  <input
                    type="text"
                    value={state.metrics.views}
                    onChange={(e) => onMetricsChange({ views: e.target.value })}
                    className="xs-input font-mono tabular-nums"
                  />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-[11px] font-medium text-[#71717A]">Time</span>
                <input
                  type="text"
                  value={state.postTime}
                  onChange={(e) => onChange({ postTime: e.target.value })}
                  className="xs-input font-mono"
                />
              </label>
            </div>

            <div className="flex justify-end border-t border-[#1C1C20] pt-3">
              <button
                type="button"
                onClick={() => onResetSection('copy')}
                className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
