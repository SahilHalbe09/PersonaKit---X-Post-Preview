import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowLeft,
  BarChart2,
  BatteryFull,
  Bell,
  Bookmark,
  Camera,
  ChevronLeft,
  ChevronRight,
  Feather,
  Heart,
  Home,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Play,
  Repeat2,
  Search,
  Share,
  Signal,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import type {
  ArticleData,
  LinkCardData,
  MediaAssetState,
  PostMetrics,
  PostStudioState,
  ProfileIdentity,
  QuotePostData,
  VerifiedBadgeType,
  XPalette,
  XTheme,
} from '../../types';
import { X_PALETTES } from '../../types';
import { getPostFoldCutoff, getSlideCropDiagnostics } from '../../utils/aspectRatio';
import { OTHER_PEOPLE_AVATARS } from '../../utils/sampleAssets';
import { InlineText, RichXText, VerifiedIcon, XAvatar } from './XScreens';

export interface PostFormatRenderProps {
  media: MediaAssetState;
  identity: ProfileIdentity;
  postState: PostStudioState;
  theme: XTheme;
  showSafeZones: boolean;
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
}

function nextBadge(current: VerifiedBadgeType): VerifiedBadgeType {
  const order: VerifiedBadgeType[] = ['none', 'blue', 'gold', 'grey'];
  return order[(order.indexOf(current) + 1) % order.length];
}

/** Authentic minimalist Grok icon shown in X's 2026 post header right cluster */
function GrokIcon({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="8.25" stroke={color} strokeWidth="1.8" />
      <path d="M5.5 18.5 L18.5 5.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Crisp X engagement bar with live inline-editable metrics */
function PostActionBar({
  palette,
  metrics,
  compact = false,
  onMetricsChange,
}: {
  palette: XPalette;
  metrics: PostStudioState['metrics'];
  compact?: boolean;
  onMetricsChange?: (patch: Partial<PostMetrics>) => void;
}) {
  const iconSize = compact ? 15 : 16;
  const items: Array<{
    key: keyof PostMetrics;
    icon: typeof MessageCircle;
    value: string;
    label: string;
  }> = [
    { key: 'replies', icon: MessageCircle, value: metrics.replies, label: 'Reply' },
    { key: 'reposts', icon: Repeat2, value: metrics.reposts, label: 'Repost' },
    { key: 'likes', icon: Heart, value: metrics.likes, label: 'Like' },
    { key: 'views', icon: BarChart2, value: metrics.views, label: 'Views' },
  ];

  return (
    <div
      className={`mt-2.5 flex items-center justify-between ${compact ? 'text-[12px]' : 'text-[13px]'}`}
      style={{ color: palette.muted }}
    >
      {items.map(({ key, icon: Icon, value, label }) => (
        <span
          key={label}
          className="inline-flex items-center gap-1.5 tabular-nums transition-opacity hover:opacity-90"
        >
          <Icon style={{ width: iconSize, height: iconSize }} />
          <InlineText
            value={value}
            onSave={onMetricsChange ? (val) => onMetricsChange({ [key]: val }) : undefined}
            placeholder="0"
            inputClassName="w-14 font-mono text-[12px]"
          />
        </span>
      ))}
      <div className="inline-flex items-center gap-3">
        <Bookmark style={{ width: iconSize, height: iconSize }} />
        <Share style={{ width: iconSize, height: iconSize }} />
      </div>
    </div>
  );
}

/** Authentic 2026 Post Header Row — never truncates name, handle, or timestamp */
function PostHeader({
  identity,
  postTime,
  palette,
  theme,
  onIdentityChange,
  onPostChange,
}: {
  identity: ProfileIdentity;
  postTime: string;
  palette: XPalette;
  theme: XTheme;
  onIdentityChange?: (patch: Partial<ProfileIdentity>) => void;
  onPostChange?: (patch: Partial<PostStudioState>) => void;
}) {
  const badgeCheckColor = theme === 'light' ? '#FFFFFF' : palette.bg;
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-tight">
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
          <InlineText
            value={identity.displayName}
            onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
            placeholder="Display Name"
            className="text-[15px] font-bold whitespace-nowrap"
            inputClassName="w-32 text-[15px] font-bold"
          />
          <VerifiedIcon
            type={identity.verified}
            size={16}
            checkColor={badgeCheckColor}
            onClick={
              onIdentityChange
                ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                : undefined
            }
          />
        </span>
        <span
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[14px]"
          style={{ color: palette.muted }}
        >
          <InlineText
            value={identity.handle}
            prefix="@"
            stripPrefix
            onSave={onIdentityChange ? (handle) => onIdentityChange({ handle }) : undefined}
            placeholder="handle"
            className="whitespace-nowrap"
            inputClassName="w-28 text-[14px]"
          />
          <span aria-hidden="true">·</span>
          <InlineText
            value={postTime}
            onSave={onPostChange ? (next) => onPostChange({ postTime: next }) : undefined}
            placeholder="2h"
            className="whitespace-nowrap"
            inputClassName="w-10 text-[14px]"
          />
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 pt-0.5" style={{ color: palette.muted }}>
        <span title="Explain post with Grok" className="opacity-80">
          <GrokIcon color={palette.muted} size={15} />
        </span>
        <MoreHorizontal className="h-4 w-4 opacity-80" />
      </div>
    </div>
  );
}

/** Live post text with direct inline editing and authentic inline blue "Show more" cutoff */
function PostCopyWithFold({
  postState,
  palette,
  onPostChange,
}: {
  postState: PostStudioState;
  palette: XPalette;
  onPostChange: (patch: Partial<PostStudioState>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(postState.postText);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(postState.postText);
  }, [postState.postText]);

  useEffect(() => {
    if (editing && areaRef.current) {
      areaRef.current.focus();
      const len = areaRef.current.value.length;
      areaRef.current.setSelectionRange(len, len);
    }
  }, [editing]);

  const fold = getPostFoldCutoff(postState.postText, postState.lengthMode === 'long');
  const isTruncated = fold.shouldFold && !postState.showMoreExpanded;

  if (editing) {
    return (
      <div className="mt-1 space-y-1">
        <textarea
          ref={areaRef}
          rows={Math.max(4, Math.min(10, draft.split('\n').length + 1))}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            onPostChange({ postText: e.target.value });
          }}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setEditing(false);
          }}
          onClick={(e) => e.stopPropagation()}
          placeholder="Write your post hook…"
          className="w-full resize-y rounded-md bg-[#1D9BF0]/12 p-1.5 text-[15px] leading-[1.38] outline-none ring-1 ring-[#1D9BF0]"
          style={{ color: palette.text }}
        />
        <div
          className="flex items-center justify-between font-mono text-[10px]"
          style={{ color: palette.muted }}
        >
          <span>Editing inline · click outside or Esc to finish</span>
          <span className="tabular-nums">{draft.length} chars</span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      title="Click to edit post text inline"
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setEditing(true);
        }
      }}
      className="mt-1 -mx-0.5 cursor-text whitespace-pre-wrap break-words rounded px-0.5 text-[15px] leading-[1.38] transition-colors hover:outline-1 hover:outline-dashed hover:outline-[#1D9BF0]/70"
      style={{ color: palette.text }}
    >
      <RichXText
        text={(isTruncated ? fold.previewText : postState.postText) || 'Click to write your post…'}
        xBlue={palette.xBlue}
      />
      {isTruncated && (
        <>
          <span>… </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPostChange({ showMoreExpanded: true });
            }}
            className="font-normal hover:underline"
            style={{ color: palette.xBlue }}
          >
            Show more
          </button>
        </>
      )}
      {fold.shouldFold && postState.showMoreExpanded && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPostChange({ showMoreExpanded: false });
          }}
          className="mt-1 block text-[13px] hover:underline"
          style={{ color: palette.xBlue }}
        >
          Show less
        </button>
      )}
    </div>
  );
}

/**
 * Format 1: 2026 Multi-Image Swipeable Carousel & Legacy 2×2 Grid fallback
 */
function CarouselAttachment({
  postState,
  surface,
  palette,
  showSafeZones,
  onPostChange,
}: {
  postState: PostStudioState;
  surface: 'desktop' | 'mobile';
  palette: XPalette;
  showSafeZones: boolean;
  onPostChange: (patch: Partial<PostStudioState>) => void;
}) {
  const slides = postState.carouselSlides;
  const dragStartX = useRef<number | null>(null);
  const [dragDelta, setDragDelta] = useState(0);

  if (slides.length === 0) return null;

  const currentIdx = Math.min(postState.activeSlideIndex, slides.length - 1);
  const currentSlide = slides[currentIdx];
  const isMobile = surface === 'mobile';

  // Legacy 2x2 Grid mode for backward-compatibility checks
  if (postState.carouselMode === 'legacy-grid') {
    const shown = slides.slice(0, 4);
    const extraCount = slides.length - 4;

    return (
      <div
        className="relative mt-2.5 overflow-hidden rounded-2xl border"
        style={{ borderColor: palette.border }}
      >
        <div
          className={`grid gap-[2px] ${shown.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
          style={{ backgroundColor: palette.border }}
        >
          {shown.map((slide, idx) => (
            <div
              key={slide.id}
              onClick={() => onPostChange({ activeSlideIndex: idx })}
              className={`relative cursor-pointer overflow-hidden bg-black ${
                shown.length === 3 && idx === 0 ? 'row-span-2 aspect-[3/4]' : 'aspect-[16/10]'
              }`}
            >
              <img
                src={slide.url}
                alt={slide.name}
                className="h-full w-full object-cover"
              />
              {idx === 3 && extraCount > 0 && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-[20px] font-bold text-white">
                  +{extraCount}
                </div>
              )}
              {showSafeZones && (
                <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] text-white">
                  Legacy {idx + 1}
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-zinc-200">
          Legacy Grid
        </div>
      </div>
    );
  }

  // Authentic 2026 Swipeable Carousel with Real-World Crop Bounds & Peek Sliver
  const diag = getSlideCropDiagnostics(currentSlide.width, currentSlide.height);
  const cropInfo = isMobile ? diag.mobile : diag.desktop;
  const frameAspect = cropInfo.clampedRatio;
  const hasNext = currentIdx < slides.length - 1;
  const hasPrev = currentIdx > 0;
  // Width of the main visible slide so the next slide peeks cleanly along the right edge
  const slideWidthPct = slides.length > 1 ? (isMobile ? 88 : 87) : 100;
  const gapPx = 6;

  const goPrev = () => {
    if (hasPrev) onPostChange({ activeSlideIndex: currentIdx - 1 });
  };
  const goNext = () => {
    if (hasNext) onPostChange({ activeSlideIndex: currentIdx + 1 });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragStartX.current = e.clientX;
    setDragDelta(0);
  };
  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null) return;
    setDragDelta(e.clientX - dragStartX.current);
  };
  const handlePointerUp = () => {
    if (dragStartX.current === null) return;
    if (dragDelta < -42 && hasNext) goNext();
    else if (dragDelta > 42 && hasPrev) goPrev();
    dragStartX.current = null;
    setDragDelta(0);
  };

  const maxOffsetPct =
    slides.length > 1 ? (slides.length - 1) * slideWidthPct - (100 - slideWidthPct) : 0;
  const rawOffsetPct = currentIdx * slideWidthPct;
  const clampedOffsetPct =
    currentIdx === slides.length - 1 && slides.length > 1
      ? maxOffsetPct
      : rawOffsetPct;
  const clampedGapPx =
    currentIdx === slides.length - 1 && slides.length > 1
      ? (slides.length - 1) * gapPx
      : currentIdx * gapPx;

  return (
    <div className="mt-2.5 select-none">
      <div
        className="relative overflow-hidden"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{ touchAction: 'pan-y' }}
      >
        {/* Sliding track */}
        <div
          className="flex items-stretch"
          style={{
            gap: `${gapPx}px`,
            transform: `translateX(calc(-${clampedOffsetPct}% - ${clampedGapPx}px + ${
              dragDelta * 0.65
            }px))`,
            transition: dragStartX.current === null ? 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
          }}
        >
          {slides.map((slide, idx) => {
            const slideDiag = getSlideCropDiagnostics(slide.width, slide.height);
            const slideCrop = isMobile ? slideDiag.mobile : slideDiag.desktop;
            return (
              <div
                key={slide.id}
                onClick={() => {
                  if (Math.abs(dragDelta) < 8 && idx !== currentIdx) {
                    onPostChange({ activeSlideIndex: idx });
                  }
                }}
                className={`relative shrink-0 overflow-hidden rounded-[16px] border ${
                  idx !== currentIdx ? 'cursor-pointer opacity-90' : ''
                }`}
                style={{
                  width: `${slideWidthPct}%`,
                  aspectRatio: String(frameAspect),
                  borderColor: palette.border,
                  backgroundColor: '#0A0A0C',
                }}
              >
                <img
                  src={slide.url}
                  alt={slide.name}
                  draggable={false}
                  className="h-full w-full object-cover"
                />

                {/* Crop safe-zone overlay when Safe Zones is active */}
                {showSafeZones && (
                  <div className="pointer-events-none absolute inset-0">
                    <div
                      className={`absolute left-2 top-2 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold backdrop-blur-sm ${
                        slideCrop.cropped
                          ? 'bg-amber-500/90 text-black'
                          : 'bg-emerald-500/90 text-black'
                      }`}
                    >
                      {slideDiag.ratioLabel} ·{' '}
                      {slideCrop.cropped
                        ? `${slideCrop.label} (−${slideCrop.cropPercent}%)`
                        : 'Uncropped ✓'}
                    </div>
                    {slideCrop.cropped && slideCrop.axis === 'sides' && (
                      <>
                        <div className="absolute inset-y-0 left-0 w-3 border-r border-dashed border-amber-400 bg-amber-500/20" />
                        <div className="absolute inset-y-0 right-0 w-3 border-l border-dashed border-amber-400 bg-amber-500/20" />
                      </>
                    )}
                    {slideCrop.cropped && slideCrop.axis === 'top-bottom' && (
                      <>
                        <div className="absolute inset-x-0 top-0 h-3 border-b border-dashed border-amber-400 bg-amber-500/20" />
                        <div className="absolute inset-x-0 bottom-0 h-3 border-t border-dashed border-amber-400 bg-amber-500/20" />
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Slide counter pill (top right of active frame area) */}
        <div
          className="pointer-events-none absolute top-2.5 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white backdrop-blur-sm"
          style={{
            right: slides.length > 1 ? `calc(${100 - slideWidthPct}% + 10px)` : '10px',
          }}
        >
          {currentIdx + 1} / {slides.length}
        </div>

        {/* Desktop circular prev/next arrows */}
        {!isMobile && hasPrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Previous slide"
            className="absolute left-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm transition-colors hover:bg-black/85"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        {!isMobile && hasNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Next slide"
            style={{
              right: `calc(${100 - slideWidthPct}% + 10px)`,
            }}
            className="absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm transition-colors hover:bg-black/85"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Pagination dots */}
      <div className="mt-2 flex items-center justify-center gap-1.5">
        {slides.map((slide, idx) => {
          const active = idx === currentIdx;
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => onPostChange({ activeSlideIndex: idx })}
              aria-label={`Go to slide ${idx + 1}`}
              className="h-1.5 rounded-full transition-all"
              style={{
                width: active ? 16 : 6,
                backgroundColor: active ? palette.xBlue : palette.muted,
                opacity: active ? 1 : 0.45,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

/** Format 2: Single Media (uncropped 3:4 to 2:1) & Video Thumbnail with click-to-replace */
function SingleMediaAttachment({
  postState,
  palette,
  showSafeZones,
  onPostChange,
  onUploadSingleMedia,
}: {
  postState: PostStudioState;
  palette: XPalette;
  showSafeZones: boolean;
  onPostChange: (patch: Partial<PostStudioState>) => void;
  onUploadSingleMedia?: (file: File) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { singleMedia } = postState;
  const diag = getSlideCropDiagnostics(singleMedia.width, singleMedia.height);

  return (
    <div
      className={`group/sm relative mt-2.5 overflow-hidden rounded-[16px] border bg-black ${
        onUploadSingleMedia ? 'cursor-pointer' : ''
      }`}
      style={{
        borderColor: palette.border,
        aspectRatio: String(diag.single.clampedRatio),
      }}
      title={onUploadSingleMedia ? 'Click to replace media' : undefined}
      onClick={() => {
        if (onUploadSingleMedia) fileRef.current?.click();
      }}
    >
      <img
        src={singleMedia.url}
        alt={singleMedia.name}
        className="h-full w-full object-cover"
      />
      {onUploadSingleMedia && (
        <>
          <div className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity group-hover/sm:opacity-100">
            <Camera className="h-3 w-3" />
            <span>Replace</span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadSingleMedia(file);
              e.target.value = '';
            }}
          />
        </>
      )}
      {singleMedia.kind === 'video' && (
        <>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-white bg-[#1D9BF0] text-white shadow-lg">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </div>
          </div>
          <div
            className="absolute bottom-2.5 left-2.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <InlineText
              value={singleMedia.duration}
              onSave={(duration) =>
                onPostChange({ singleMedia: { ...singleMedia, duration } })
              }
              placeholder="0:42"
              inputClassName="w-12 font-mono text-[11px] text-white"
            />
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPostChange({
                singleMedia: { ...singleMedia, muted: !singleMedia.muted },
              });
            }}
            aria-label={singleMedia.muted ? 'Unmute preview' : 'Mute preview'}
            className="absolute bottom-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
          >
            {singleMedia.muted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        </>
      )}
      {showSafeZones && (
        <div
          className={`pointer-events-none absolute left-2 top-2 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
            diag.single.cropped
              ? 'bg-amber-500/90 text-black'
              : 'bg-emerald-500/90 text-black'
          }`}
        >
          {diag.ratioLabel} ·{' '}
          {diag.single.cropped ? `${diag.single.label}` : 'Uncropped (3:4–2:1)'}
        </div>
      )}
    </div>
  );
}

/** Format 3: Long-Form X Article Card with direct inline editing */
function ArticleCardAttachment({
  postState,
  palette,
  onPostChange,
  onArticleChange,
  onUploadArticleCover,
}: {
  postState: PostStudioState;
  palette: XPalette;
  onPostChange: (patch: Partial<PostStudioState>) => void;
  onArticleChange?: (patch: Partial<ArticleData>) => void;
  onUploadArticleCover?: (file: File) => void;
}) {
  const coverRef = useRef<HTMLInputElement | null>(null);
  const { article } = postState;
  return (
    <div
      className="mt-2.5 block w-full overflow-hidden rounded-[16px] border text-left transition-colors"
      style={{
        borderColor: palette.outlineBorder,
        backgroundColor: palette.bgSecondary,
      }}
    >
      <div
        className={`group/art relative aspect-[16/9] w-full overflow-hidden bg-black ${
          onUploadArticleCover ? 'cursor-pointer' : ''
        }`}
        title={onUploadArticleCover ? 'Click to upload cover image' : undefined}
        onClick={() => {
          if (onUploadArticleCover) coverRef.current?.click();
        }}
      >
        <img
          src={article.coverUrl}
          alt={article.headline}
          className="h-full w-full object-cover transition-transform duration-300 group-hover/art:scale-[1.015]"
        />
        <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm">
          Article
        </span>
        {onUploadArticleCover && (
          <>
            <div className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity group-hover/art:opacity-100">
              <Camera className="h-3 w-3" />
              <span>Change cover</span>
            </div>
            <input
              ref={coverRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadArticleCover(file);
                e.target.value = '';
              }}
            />
          </>
        )}
      </div>
      <div className="space-y-1 p-3.5">
        <div
          className="text-[17px] font-bold leading-snug tracking-tight"
          style={{ color: palette.text }}
        >
          <InlineText
            value={article.headline}
            onSave={onArticleChange ? (headline) => onArticleChange({ headline }) : undefined}
            placeholder="Untitled X Article"
            className="block w-full"
            inputClassName="text-[17px] font-bold"
          />
        </div>
        <div
          className="text-[13px] leading-relaxed"
          style={{ color: palette.muted }}
        >
          <InlineText
            value={article.subtitle}
            onSave={onArticleChange ? (subtitle) => onArticleChange({ subtitle }) : undefined}
            placeholder="Add article subtitle / excerpt"
            className="line-clamp-2 block w-full"
            inputClassName="text-[13px]"
          />
        </div>
        <div
          className="flex items-center gap-2 pt-1 text-[12px]"
          style={{ color: palette.muted }}
        >
          <InlineText
            value={article.readTime}
            onSave={onArticleChange ? (readTime) => onArticleChange({ readTime }) : undefined}
            placeholder="4 min read"
            inputClassName="w-24 text-[12px]"
          />
          <span>·</span>
          <button
            type="button"
            onClick={() => onPostChange({ articleReaderView: true })}
            className="hover:underline"
            style={{ color: palette.xBlue }}
          >
            Open Reader View →
          </button>
        </div>
      </div>
    </div>
  );
}

/** Native full-screen X Article Reader layout with direct inline editing */
function ArticleReaderScreen({
  media,
  identity,
  postState,
  palette,
  theme,
  compact,
  onPostChange,
  onIdentityChange,
  onArticleChange,
  onMetricsChange,
  onUploadArticleCover,
}: {
  media: MediaAssetState;
  identity: ProfileIdentity;
  postState: PostStudioState;
  palette: XPalette;
  theme: XTheme;
  compact: boolean;
  onPostChange: (patch: Partial<PostStudioState>) => void;
  onIdentityChange?: (patch: Partial<ProfileIdentity>) => void;
  onArticleChange?: (patch: Partial<ArticleData>) => void;
  onMetricsChange?: (patch: Partial<PostMetrics>) => void;
  onUploadArticleCover?: (file: File) => void;
}) {
  const coverRef = useRef<HTMLInputElement | null>(null);
  const [editingBody, setEditingBody] = useState(false);
  const { article } = postState;
  const paragraphs = article.body.split(/\n\n+/).filter(Boolean);

  return (
    <div style={{ backgroundColor: palette.bg, color: palette.text }}>
      <div
        className="flex items-center justify-between border-b px-4 py-2.5"
        style={{ borderColor: palette.border }}
      >
        <button
          type="button"
          onClick={() => onPostChange({ articleReaderView: false })}
          className="inline-flex items-center gap-2 text-[13px] font-semibold transition-opacity hover:opacity-75"
          style={{ color: palette.text }}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to post</span>
        </button>
        <span
          className="rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide"
          style={{ backgroundColor: palette.bgSecondary, color: palette.muted }}
        >
          Article Reader
        </span>
      </div>

      <div
        className={`group/art relative aspect-[16/9] w-full overflow-hidden bg-black ${
          onUploadArticleCover ? 'cursor-pointer' : ''
        }`}
        onClick={() => {
          if (onUploadArticleCover) coverRef.current?.click();
        }}
      >
        <img
          src={article.coverUrl}
          alt={article.headline}
          className="h-full w-full object-cover"
        />
        {onUploadArticleCover && (
          <>
            <div className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity group-hover/art:opacity-100">
              <Camera className="h-3 w-3" />
              <span>Change cover</span>
            </div>
            <input
              ref={coverRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadArticleCover(file);
                e.target.value = '';
              }}
            />
          </>
        )}
      </div>

      <article className={compact ? 'px-4 py-4' : 'px-6 py-5'}>
        <div
          className={`${compact ? 'text-[22px]' : 'text-[26px]'} font-extrabold leading-tight tracking-tight`}
          style={{ color: palette.text }}
        >
          <InlineText
            value={article.headline}
            onSave={onArticleChange ? (headline) => onArticleChange({ headline }) : undefined}
            placeholder="Untitled X Article"
            className="block w-full"
            inputClassName={`${compact ? 'text-[22px]' : 'text-[26px]'} font-extrabold`}
          />
        </div>
        <div
          className={`mt-2 ${compact ? 'text-[14px]' : 'text-[16px]'} leading-relaxed`}
          style={{ color: palette.muted }}
        >
          <InlineText
            value={article.subtitle}
            onSave={onArticleChange ? (subtitle) => onArticleChange({ subtitle }) : undefined}
            placeholder="Add subtitle"
            className="block w-full"
            inputClassName={compact ? 'text-[14px]' : 'text-[16px]'}
          />
        </div>

        <div
          className="my-4 flex items-center gap-2.5 border-y py-3"
          style={{ borderColor: palette.border }}
        >
          <XAvatar media={media} identity={identity} size={36} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="truncate text-[14px] font-bold">{identity.displayName}</span>
              <VerifiedIcon
                type={identity.verified}
                size={15}
                checkColor={theme === 'light' ? '#FFFFFF' : palette.bg}
                onClick={
                  onIdentityChange
                    ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                    : undefined
                }
              />
            </div>
            <div className="text-[12px]" style={{ color: palette.muted }}>
              @{identity.handle} ·{' '}
              <InlineText
                value={article.readTime}
                onSave={onArticleChange ? (readTime) => onArticleChange({ readTime }) : undefined}
                placeholder="4 min read"
                inputClassName="w-24 text-[12px]"
              />
            </div>
          </div>
          <span
            className="rounded-full px-3 py-1 text-[12px] font-bold"
            style={{ backgroundColor: palette.buttonBg, color: palette.buttonText }}
          >
            Follow
          </span>
        </div>

        {editingBody && onArticleChange ? (
          <textarea
            rows={8}
            autoFocus
            value={article.body}
            onChange={(e) => onArticleChange({ body: e.target.value })}
            onBlur={() => setEditingBody(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setEditingBody(false);
            }}
            className="w-full resize-y rounded-md bg-[#1D9BF0]/12 p-2 text-[15px] leading-[1.62] outline-none ring-1 ring-[#1D9BF0]"
            style={{ color: palette.text }}
          />
        ) : (
          <div
            role={onArticleChange ? 'button' : undefined}
            tabIndex={onArticleChange ? 0 : undefined}
            title={onArticleChange ? 'Click to edit article body inline' : undefined}
            onClick={() => {
              if (onArticleChange) setEditingBody(true);
            }}
            className={`space-y-3.5 rounded p-1 -mx-1 text-[15px] leading-[1.62] ${
              onArticleChange
                ? 'cursor-text hover:outline-1 hover:outline-dashed hover:outline-[#1D9BF0]/70'
                : ''
            }`}
          >
            {paragraphs.map((p, i) => (
              <p key={i} style={{ color: palette.text }}>
                {p}
              </p>
            ))}
          </div>
        )}

        <div className="mt-5 border-t pt-2" style={{ borderColor: palette.border }}>
          <PostActionBar
            palette={palette}
            metrics={postState.metrics}
            compact={compact}
            onMetricsChange={onMetricsChange}
          />
        </div>
      </article>
    </div>
  );
}

/** Format 4: Large 1.91:1 Link Preview Card & Nested Quote Post with inline editing */
function LinkAndQuoteAttachments({
  postState,
  palette,
  theme,
  onLinkCardChange,
  onQuotePostChange,
  onUploadLinkImage,
  onUploadQuoteImage,
}: {
  postState: PostStudioState;
  palette: XPalette;
  theme: XTheme;
  onLinkCardChange?: (patch: Partial<LinkCardData>) => void;
  onQuotePostChange?: (patch: Partial<QuotePostData>) => void;
  onUploadLinkImage?: (file: File) => void;
  onUploadQuoteImage?: (file: File) => void;
}) {
  const linkFileRef = useRef<HTMLInputElement | null>(null);
  const quoteFileRef = useRef<HTMLInputElement | null>(null);
  const { linkCard, quotePost } = postState;
  const checkColor = theme === 'light' ? '#FFFFFF' : palette.bg;

  return (
    <div className="mt-2.5 space-y-2.5">
      {linkCard.enabled && (
        <div
          className="overflow-hidden rounded-[16px] border"
          style={{ borderColor: palette.outlineBorder }}
        >
          <div
            className={`group/lk relative aspect-[1.91/1] w-full overflow-hidden bg-black ${
              onUploadLinkImage ? 'cursor-pointer' : ''
            }`}
            title={onUploadLinkImage ? 'Click to replace link card image' : undefined}
            onClick={() => {
              if (onUploadLinkImage) linkFileRef.current?.click();
            }}
          >
            <img
              src={linkCard.imageUrl}
              alt={linkCard.title}
              className="h-full w-full object-cover"
            />
            {onUploadLinkImage && (
              <>
                <div className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity group-hover/lk:opacity-100">
                  <Camera className="h-3 w-3" />
                  <span>Replace image</span>
                </div>
                <input
                  ref={linkFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadLinkImage(file);
                    e.target.value = '';
                  }}
                />
              </>
            )}
            <span
              className="absolute bottom-2.5 left-2.5 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm"
              onClick={(e) => e.stopPropagation()}
            >
              <InlineText
                value={linkCard.domain}
                onSave={onLinkCardChange ? (domain) => onLinkCardChange({ domain }) : undefined}
                placeholder="example.com"
                inputClassName="w-32 text-[11px] text-white"
              />
            </span>
          </div>
          {linkCard.showHeadlineStrip && (
            <div
              className="px-3 py-2"
              style={{ backgroundColor: palette.bgSecondary }}
            >
              <div
                className="truncate text-[13px] font-semibold"
                style={{ color: palette.text }}
              >
                <InlineText
                  value={linkCard.title}
                  onSave={onLinkCardChange ? (title) => onLinkCardChange({ title }) : undefined}
                  placeholder="Card headline"
                  className="block w-full"
                  inputClassName="text-[13px] font-semibold"
                />
              </div>
              <div className="truncate text-[11px]" style={{ color: palette.muted }}>
                <InlineText
                  value={linkCard.domain}
                  onSave={onLinkCardChange ? (domain) => onLinkCardChange({ domain }) : undefined}
                  placeholder="example.com"
                  inputClassName="text-[11px]"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {quotePost.enabled && (
        <div
          className="overflow-hidden rounded-[16px] border p-3"
          style={{
            borderColor: palette.outlineBorder,
            backgroundColor: palette.bg,
          }}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-tight">
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
              <div
                className={`h-5 w-5 shrink-0 overflow-hidden ${
                  quotePost.verified === 'gold' ? 'rounded-[4px]' : 'rounded-full'
                }`}
                style={{ backgroundColor: '#18181B' }}
              >
                <img
                  src={quotePost.avatarUrl}
                  alt={quotePost.authorName}
                  className="h-full w-full object-cover"
                />
              </div>
              <InlineText
                value={quotePost.authorName}
                onSave={onQuotePostChange ? (authorName) => onQuotePostChange({ authorName }) : undefined}
                placeholder="Author"
                className="text-[14px] font-bold whitespace-nowrap"
                inputClassName="w-24 text-[14px] font-bold"
              />
              <VerifiedIcon
                type={quotePost.verified}
                size={14}
                checkColor={checkColor}
                onClick={
                  onQuotePostChange
                    ? () => onQuotePostChange({ verified: nextBadge(quotePost.verified) })
                    : undefined
                }
              />
            </span>
            <span
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[13px]"
              style={{ color: palette.muted }}
            >
              <InlineText
                value={quotePost.authorHandle}
                prefix="@"
                stripPrefix
                onSave={onQuotePostChange ? (authorHandle) => onQuotePostChange({ authorHandle }) : undefined}
                placeholder="handle"
                className="whitespace-nowrap"
                inputClassName="w-24 text-[13px]"
              />
              <span aria-hidden="true">·</span>
              <InlineText
                value={quotePost.time}
                onSave={onQuotePostChange ? (time) => onQuotePostChange({ time }) : undefined}
                placeholder="6h"
                className="whitespace-nowrap"
                inputClassName="w-8 text-[13px]"
              />
            </span>
          </div>
          <div
            className="mt-1.5 text-[14px] leading-snug"
            style={{ color: palette.text }}
          >
            <InlineText
              value={quotePost.text}
              onSave={onQuotePostChange ? (text) => onQuotePostChange({ text }) : undefined}
              placeholder="Click to edit quoted text"
              className="block w-full"
              inputClassName="text-[14px]"
            />
          </div>
          {quotePost.imageUrl ? (
            <div
              className={`group/qt relative mt-2 aspect-[16/9] w-full overflow-hidden rounded-[12px] bg-black ${
                onUploadQuoteImage ? 'cursor-pointer' : ''
              }`}
              onClick={() => {
                if (onUploadQuoteImage) quoteFileRef.current?.click();
              }}
            >
              <img
                src={quotePost.imageUrl}
                alt={quotePost.imageName || 'Quoted post attachment'}
                className="h-full w-full object-cover"
              />
              {onUploadQuoteImage && (
                <div className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover/qt:opacity-100">
                  <Camera className="h-3 w-3" />
                  <span>Replace</span>
                </div>
              )}
            </div>
          ) : null}
          {onUploadQuoteImage && (
            <input
              ref={quoteFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadQuoteImage(file);
                e.target.value = '';
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** Shared post renderer used inside both Desktop (600px) and Mobile (390px) frames */
function PostBody({
  media,
  identity,
  postState,
  surface,
  palette,
  theme,
  showSafeZones,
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
}: PostFormatRenderProps & {
  surface: 'desktop' | 'mobile';
  palette: XPalette;
}) {
  if (postState.format === 'article' && postState.articleReaderView) {
    return (
      <ArticleReaderScreen
        media={media}
        identity={identity}
        postState={postState}
        palette={palette}
        theme={theme}
        compact={surface === 'mobile'}
        onPostChange={onPostChange}
        onIdentityChange={onIdentityChange}
        onArticleChange={onArticleChange}
        onMetricsChange={onMetricsChange}
        onUploadArticleCover={onUploadArticleCover}
      />
    );
  }

  return (
    <article
      className={surface === 'mobile' ? 'px-3.5 py-3' : 'px-4 py-3.5'}
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      <div className="flex items-start gap-2.5">
        <XAvatar
          media={media}
          identity={identity}
          size={40}
          onUploadPfp={onUploadPfp}
        />
        <div className="min-w-0 flex-1">
          <PostHeader
            identity={identity}
            postTime={postState.postTime}
            palette={palette}
            theme={theme}
            onIdentityChange={onIdentityChange}
            onPostChange={onPostChange}
          />
          <PostCopyWithFold
            postState={postState}
            palette={palette}
            onPostChange={onPostChange}
          />

          {postState.format === 'carousel' && (
            <CarouselAttachment
              postState={postState}
              surface={surface}
              palette={palette}
              showSafeZones={showSafeZones}
              onPostChange={onPostChange}
            />
          )}
          {postState.format === 'single-media' && (
            <SingleMediaAttachment
              postState={postState}
              palette={palette}
              showSafeZones={showSafeZones}
              onPostChange={onPostChange}
              onUploadSingleMedia={onUploadSingleMedia}
            />
          )}
          {postState.format === 'article' && (
            <ArticleCardAttachment
              postState={postState}
              palette={palette}
              onPostChange={onPostChange}
              onArticleChange={onArticleChange}
              onUploadArticleCover={onUploadArticleCover}
            />
          )}
          {postState.format === 'link-quote' && (
            <LinkAndQuoteAttachments
              postState={postState}
              palette={palette}
              theme={theme}
              onLinkCardChange={onLinkCardChange}
              onQuotePostChange={onQuotePostChange}
              onUploadLinkImage={onUploadLinkImage}
              onUploadQuoteImage={onUploadQuoteImage}
            />
          )}

          <PostActionBar
            palette={palette}
            metrics={postState.metrics}
            compact={surface === 'mobile'}
            onMetricsChange={onMetricsChange}
          />
        </div>
      </div>
    </article>
  );
}

/** Subtle muted placeholder feed item to give realistic scroll context behind Liquid Glass */
function PlaceholderFeedPost({
  palette,
  avatarUrl,
  name,
  handle,
  time,
  text,
}: {
  palette: XPalette;
  avatarUrl: string;
  name: string;
  handle: string;
  time: string;
  text: string;
}) {
  return (
    <div
      className="border-t px-3.5 py-3"
      style={{ borderColor: palette.border, backgroundColor: palette.bg }}
    >
      <div className="flex items-start gap-2.5">
        <img
          src={avatarUrl}
          alt={name}
          className="h-9 w-9 shrink-0 rounded-full object-cover"
          style={{ border: `1px solid ${palette.border}` }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[14px]">
            <span className="font-bold" style={{ color: palette.text }}>
              {name}
            </span>
            <span style={{ color: palette.muted }}>
              @{handle} · {time}
            </span>
          </div>
          <p className="mt-1 text-[14px] leading-snug" style={{ color: palette.text }}>
            {text}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Authentic December 2026 iOS 26 "Liquid Glass" floating bottom navigation pill */
function LiquidGlassBottomBar({
  mode,
  theme,
  palette,
  showSafeZones,
}: {
  mode: 'expanded' | 'compact';
  theme: XTheme;
  palette: XPalette;
  showSafeZones: boolean;
}) {
  const glassBg =
    theme === 'light'
      ? 'rgba(255, 255, 255, 0.72)'
      : theme === 'dim'
      ? 'rgba(21, 32, 43, 0.72)'
      : 'rgba(18, 18, 22, 0.66)';
  const glassBorder =
    theme === 'light' ? 'rgba(15, 20, 25, 0.12)' : 'rgba(255, 255, 255, 0.16)';
  const glassShadow =
    theme === 'light'
      ? '0 10px 30px rgba(15, 20, 25, 0.14), inset 0 1px 0 rgba(255,255,255,0.7)'
      : '0 10px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255,255,255,0.14)';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 pb-3 pt-2">
      {showSafeZones && (
        <div className="mb-1.5 flex items-center justify-between rounded border border-dashed border-amber-400/80 bg-amber-500/20 px-2 py-0.5 font-mono text-[9px] font-semibold text-amber-200 backdrop-blur-xs">
          <span>iOS Liquid Glass Obstruction Zone</span>
          <span>~82px</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2.5">
        <div
          className={`flex items-center rounded-full border ${
            mode === 'expanded' ? 'flex-1 justify-around px-3 py-2.5' : 'gap-4 px-4 py-2.5'
          }`}
          style={{
            backgroundColor: glassBg,
            borderColor: glassBorder,
            boxShadow: glassShadow,
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          }}
        >
          <Home className="h-[19px] w-[19px]" style={{ color: palette.text }} strokeWidth={2.2} />
          <Search className="h-[19px] w-[19px]" style={{ color: palette.muted }} />
          {mode === 'expanded' && (
            <>
              <GrokIcon color={palette.muted} size={19} />
              <Bell className="h-[19px] w-[19px]" style={{ color: palette.muted }} />
              <Mail className="h-[19px] w-[19px]" style={{ color: palette.muted }} />
            </>
          )}
        </div>

        {/* Floating detached Compose button */}
        <div
          className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border"
          style={{
            backgroundColor: palette.xBlue,
            borderColor: 'rgba(255,255,255,0.28)',
            boxShadow: '0 8px 24px rgba(29, 155, 240, 0.42)',
            color: '#FFFFFF',
          }}
          aria-hidden="true"
        >
          <Feather className="h-[18px] w-[18px]" />
        </div>
      </div>

      {/* iOS Home indicator pill */}
      <div className="mx-auto mt-2.5 h-[4px] w-[112px] rounded-full opacity-45" style={{ backgroundColor: palette.text }} />
    </div>
  );
}

/** Authentic 600px Desktop Timeline Column Preview */
export function DesktopPostColumn(props: PostFormatRenderProps) {
  const palette = X_PALETTES[props.theme];
  return (
    <div
      className="x-mockup-surface x-font mx-auto w-full max-w-[600px] overflow-hidden rounded-xl border"
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
      }}
    >
      {/* Slim Desktop timeline header */}
      <div
        className="flex items-center justify-between border-b px-4 py-2.5 text-[14px] font-bold"
        style={{ borderColor: palette.border, color: palette.text }}
      >
        <div className="flex items-center gap-6">
          <span
            className="relative pb-0.5"
            style={{
              borderBottom: `3px solid ${palette.xBlue}`,
            }}
          >
            For you
          </span>
          <span className="font-medium" style={{ color: palette.muted }}>
            Following
          </span>
        </div>
        <span className="font-mono text-[10px] font-medium" style={{ color: palette.muted }}>
          600px · Web
        </span>
      </div>

      <PostBody {...props} surface="desktop" palette={palette} />
    </div>
  );
}

/** Authentic 390px Mobile iOS Frame with Scroll Simulator & iOS 26 Liquid Glass Overlay */
export function MobilePostFrame(props: PostFormatRenderProps) {
  const palette = X_PALETTES[props.theme];
  const { postState, onPostChange } = props;
  const viewportHeight = 640;
  // Smooth scroll translation so user can slide their post right behind the Liquid Glass bar
  const maxScrollPx = 280;
  const translateY = -Math.round((postState.mobileScrollOffset / 100) * maxScrollPx);

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div
        className="x-mockup-surface x-font relative flex w-full max-w-[390px] flex-col overflow-hidden rounded-[34px] border-[5px] border-[#1F1F24] shadow-2xl sm:rounded-[38px] sm:border-[6px]"
        style={{
          height: `${viewportHeight}px`,
          backgroundColor: palette.bg,
          color: palette.text,
        }}
      >
        {/* iOS Status Bar */}
        <div
          className="relative z-20 flex h-10 shrink-0 items-center justify-between px-6 text-[13px] font-semibold"
          style={{ backgroundColor: palette.bg, color: palette.text }}
        >
          <span>9:41</span>
          <div className="absolute left-1/2 top-2 h-5 w-24 -translate-x-1/2 rounded-full bg-black" />
          <div className="flex items-center gap-1.5">
            <Signal className="h-3.5 w-3.5" />
            <Wifi className="h-3.5 w-3.5" />
            <BatteryFull className="h-4 w-4" />
          </div>
        </div>

        {/* Mobile X Top Bar */}
        <div
          className="relative z-20 flex shrink-0 items-center justify-between border-b px-4 py-2"
          style={{ borderColor: palette.border, backgroundColor: palette.bg }}
        >
          <XAvatar media={props.media} identity={props.identity} size={26} />
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
          <span className="font-mono text-[10px]" style={{ color: palette.muted }}>
            390px
          </span>
        </div>

        {/* Scrollable Feed Viewport behind Floating Liquid Glass Pill */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div
            style={{
              transform: `translateY(${translateY}px)`,
              transition: 'transform 120ms ease-out',
            }}
          >
            <PostBody {...props} surface="mobile" palette={palette} />
            <PlaceholderFeedPost
              palette={palette}
              avatarUrl={OTHER_PEOPLE_AVATARS.dsDaily}
              name="Design Systems Daily"
              handle="dsdaily"
              time="4h"
              text="Checking how captions, watermarks, and CTA buttons sit behind iOS 26’s translucent tab bar before shipping."
            />
            <PlaceholderFeedPost
              palette={palette}
              avatarUrl={OTHER_PEOPLE_AVATARS.maya}
              name="Maya Lin"
              handle="mayabuilds"
              time="6h"
              text="4:5 portraits and 1:1 carousels still give the cleanest zero-crop experience across Web and iOS feeds."
            />
            <div className="h-24" />
          </div>

          {/* Floating iOS 26 Liquid Glass Overlay */}
          {postState.liquidGlassEnabled && (
            <LiquidGlassBottomBar
              mode={postState.liquidGlassMode}
              theme={props.theme}
              palette={palette}
              showSafeZones={props.showSafeZones}
            />
          )}
        </div>
      </div>

      {/* Scroll-simulation bar directly beneath mobile frame */}
      <div className="flex w-full max-w-[390px] items-center gap-3 rounded-[10px] border border-[#1C1C20] bg-[#0C0C0E] px-3 py-2">
        <span className="shrink-0 text-[11px] font-medium text-[#71717A]">
          Scroll
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={postState.mobileScrollOffset}
          onChange={(e) =>
            onPostChange({ mobileScrollOffset: parseFloat(e.target.value) })
          }
          className="xs-slider flex-1"
          aria-label="Simulate mobile feed scroll position behind Liquid Glass bar"
        />
        <span className="w-8 text-right font-mono text-[10px] tabular-nums text-[#A1A1AA]">
          {Math.round(postState.mobileScrollOffset)}%
        </span>
      </div>
    </div>
  );
}
