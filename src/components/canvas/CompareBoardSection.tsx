import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent as ReactDragEvent,
  type MutableRefObject,
} from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Copy,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  Heart,
  Layers,
  LayoutGrid,
  MessageCircle,
  MoreHorizontal,
  Palette,
  Pencil,
  Plus,
  Repeat2,
  RotateCcw,
  Share,
  SlidersHorizontal,
  Star,
  Trash2,
  Trophy,
  Type,
  Upload,
  X as XIcon,
} from 'lucide-react';
import type {
  CompareBoardState,
  CompareMediaSlot,
  ComparePostFormat,
  CompareSurfaceMode,
  CompareThemeOverride,
  CompareVariant,
  CompareVariantOverrides,
  CompareVariantStatus,
  MediaAssetState,
  MediaTransform,
  PostStudioState,
  ProfileIdentity,
  SampleContent,
  XTheme,
} from '../../types';
import {
  hasCustomTransformOverride,
  mapCompareThemeToXTheme,
  resolveVariantMediaTransform,
  X_PALETTES,
} from '../../types';
import {
  createImageBlobFromFile,
  type ExtractedClipboardImage,
} from '../../utils/clipboardImages';
import { analyzeAvatarEdgeContrast, type EdgeDiagnostics } from '../../utils/contrastChecker';
import { GOOGLE_DRIVE_EXPORT_ENABLED } from '../../utils/googleDrive';
import { AnchoredPortalMenu } from '../ui/AnchoredPortalMenu';
import {
  DesktopProfileScreen,
  HoverCardScreen,
  MobileProfileScreen,
  RichXText,
  VerifiedIcon,
  XAvatar,
} from '../xstage/XScreens';
import { CompareVariantEditPopover } from './CompareVariantEditPopover';
import {
  COMPARE_GRID_GAP_X,
  COMPARE_GRID_GAP_Y,
  COMPARE_SECTION_PADDING,
  getCompareCardWidth,
  getVisibleCompareVariants,
  type Rect,
} from './canvasLayout';

export interface CompareBoardSectionProps {
  bounds: Rect;
  compareState: CompareBoardState;
  globalTheme: XTheme;
  showSafeZones: boolean;
  media: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  postState: PostStudioState;
  selectedVariantIds: string[];
  exportSurfaceRefs: MutableRefObject<Record<string, HTMLElement | null>>;
  onSelectVariant: (variantId: string, additive: boolean) => void;
  onUpdateConfig: (patch: Partial<CompareBoardState>) => void;
  onAddVariant: () => void;
  onAddCompareFiles?: (files: FileList | File[]) => void;
  onSpawnThemeMatrix?: () => void;
  onSpawnFormatMatrix?: () => void;
  onOpenBulkCopy?: () => void;
  onUpdateVariant: (
    variantId: string,
    patch: {
      label?: string;
      status?: CompareVariantStatus;
      formatType?: ComparePostFormat;
      overrides?: Partial<CompareVariantOverrides>;
    },
    discrete?: boolean
  ) => void;
  onDuplicateVariant: (variantId: string) => void;
  onDeleteVariant: (variantId: string) => void;
  onUploadVariantMedia: (
    variantId: string,
    slot: CompareMediaSlot,
    file: File,
    targetVariantIds?: string[]
  ) => void;
  onApplyImagesToVariant: (
    variantIdOrIds: string | string[],
    images: ExtractedClipboardImage[],
    explicitSlot?: CompareMediaSlot
  ) => void;
  onClearVariantMediaSlot: (variantId: string, slot: CompareMediaSlot) => void;
  onResetVariantMediaSlot: (variantIds: string[], slot: CompareMediaSlot) => void;
  onUpdateVariantSlides: (
    variantId: string,
    nextSlides: string[],
    label: string,
    nextTransforms?: Record<number, MediaTransform> | null
  ) => void;
  onVariantTransformStart: (label: string) => void;
  onVariantTransformEnd: () => void;
  onUpdateVariantTransform: (
    variantIds: string[],
    slot: CompareMediaSlot,
    patch: Partial<MediaTransform>,
    slideIndex?: number,
    discrete?: boolean
  ) => void;
  onResetVariantTransform: (
    variantIds: string[],
    slot: CompareMediaSlot,
    slideIndex?: number
  ) => void;
  onResetVariantOverrides?: (variantId: string) => void;
  onApplyVariantToStudio: (variantId: string) => void;
  onNotify: (msg: string) => void;
  onPasteToCompare: () => void;
  onExportSingleVariant: (variant: CompareVariant) => void;
  onExportVariantsRow: (variants: CompareVariant[], label: string) => void;
  onSaveVariantsToDrive: (variants: CompareVariant[], label: string) => void;
  overlayDismissTick?: number;
}

const SURFACE_OPTIONS: { value: CompareSurfaceMode; label: string }[] = [
  { value: 'feed-post', label: 'Feed' },
  { value: 'desktop-profile', label: 'Desktop' },
  { value: 'mobile-profile', label: 'Mobile' },
  { value: 'hover-card', label: 'Hover' },
  { value: 'pfp-matrix', label: 'PFP' },
  { value: 'banner-strip', label: 'Banner' },
];

const FORMAT_OPTIONS: { value: ComparePostFormat; label: string }[] = [
  { value: 'single-media', label: 'Single' },
  { value: 'text-only', label: 'Text' },
  { value: 'long-post', label: 'Long' },
  { value: 'carousel', label: 'Carousel' },
  { value: 'article', label: 'Article' },
  { value: 'link-card', label: 'Link' },
  { value: 'quote-post', label: 'Quote' },
];

const THEME_OPTIONS: { value: CompareThemeOverride | undefined; label: string; title: string }[] = [
  { value: undefined, label: 'Sync', title: 'Sync with global X theme' },
  { value: 'light', label: 'Light', title: 'X theme: Light' },
  { value: 'dim', label: 'Dim', title: 'X theme: Dim' },
  { value: 'lights-out', label: 'Dark', title: 'X theme: Lights Out' },
];

function hasCustomMediaOverride(o: CompareVariantOverrides): boolean {
  return (
    o.avatarUrl !== undefined ||
    o.bannerUrl !== undefined ||
    o.postMediaUrls !== undefined ||
    o.articleCoverUrl !== undefined ||
    o.linkImageUrl !== undefined
  );
}

function hasAnyVariantOverride(o: CompareVariantOverrides): boolean {
  return (
    hasCustomMediaOverride(o) ||
    hasCustomTransformOverride(o) ||
    o.themeOverride !== undefined ||
    o.displayName !== undefined ||
    o.handle !== undefined ||
    o.bio !== undefined ||
    o.badgeType !== undefined ||
    o.postText !== undefined ||
    o.articleTitle !== undefined ||
    o.linkTitle !== undefined ||
    o.linkDomain !== undefined
  );
}

function getActiveSlotForVariant(
  surfaceMode: CompareSurfaceMode,
  formatType?: ComparePostFormat
): CompareMediaSlot {
  if (surfaceMode === 'pfp-matrix' || surfaceMode === 'hover-card') return 'avatar';
  if (surfaceMode === 'banner-strip') return 'banner';
  if (surfaceMode === 'feed-post' && formatType === 'article') return 'articleCover';
  if (surfaceMode === 'feed-post' && formatType === 'link-card') return 'linkImage';
  return 'post';
}

function transformCss(t: MediaTransform) {
  return {
    transform: `translate(${t.panX}%, ${t.panY}%) scale(${t.zoom})`,
    transformOrigin: 'center center',
  };
}

function resolveVariantContext(
  variant: CompareVariant,
  globalTheme: XTheme,
  media: MediaAssetState,
  identity: ProfileIdentity,
  content: SampleContent,
  postState: PostStudioState
) {
  const o = variant.overrides;
  const resolvedTheme = mapCompareThemeToXTheme(o.themeOverride, globalTheme);
  const resolvedPfpUrl = o.avatarUrl !== undefined ? o.avatarUrl : media.pfpUrl;
  const resolvedBannerUrl = o.bannerUrl !== undefined ? o.bannerUrl : media.bannerUrl;
  const hasPostOverride = o.postMediaUrls !== undefined;
  const resolvedPostUrl = hasPostOverride ? o.postMediaUrls?.[0] : media.postImageUrl;

  const avatarTransform = resolveVariantMediaTransform(o, 'avatar', media);
  const bannerTransform = resolveVariantMediaTransform(o, 'banner', media);
  const articleCoverTransform = resolveVariantMediaTransform(o, 'articleCover', media);
  const linkImageTransform = resolveVariantMediaTransform(o, 'linkImage', media);

  const resolvedMedia: MediaAssetState = {
    ...media,
    pfpUrl: resolvedPfpUrl,
    pfpSample: o.avatarUrl !== undefined ? 'custom' : media.pfpSample,
    pfpZoom: avatarTransform.zoom,
    pfpPanX: avatarTransform.panX,
    pfpPanY: avatarTransform.panY,
    bannerUrl: resolvedBannerUrl,
    bannerIsCustom: o.bannerUrl !== undefined ? true : media.bannerIsCustom,
    bannerZoom: bannerTransform.zoom,
    bannerPanX: bannerTransform.panX,
    bannerPanY: bannerTransform.panY,
    postImageUrl: resolvedPostUrl ?? null,
  };
  const resolvedIdentity: ProfileIdentity = {
    ...identity,
    displayName: o.displayName ?? identity.displayName,
    handle: o.handle ?? identity.handle,
    bio: o.bio ?? identity.bio,
    verified: o.badgeType ?? identity.verified,
  };
  const resolvedPostText =
    o.postText ?? (variant.formatType === 'long-post' ? postState.postText : content.tweetText);
  const resolvedContent: SampleContent = {
    ...content,
    tweetText: o.postText ?? content.tweetText,
  };
  const resolvedSlides = hasPostOverride
    ? [...(o.postMediaUrls ?? [])]
    : postState.carouselSlides.map((s) => s.url);

  const singleMediaUrl = hasPostOverride
    ? o.postMediaUrls?.[0]
    : postState.singleMedia.url ?? media.postImageUrl ?? postState.carouselSlides[0]?.url;

  const articleCover =
    o.articleCoverUrl !== undefined ? o.articleCoverUrl : postState.article.coverUrl;
  const linkImage =
    o.linkImageUrl !== undefined ? o.linkImageUrl : postState.linkCard.imageUrl;

  return {
    theme: resolvedTheme,
    palette: X_PALETTES[resolvedTheme],
    media: resolvedMedia,
    identity: resolvedIdentity,
    content: resolvedContent,
    postText: resolvedPostText,
    slides: resolvedSlides,
    singleMediaUrl,
    articleTitle: o.articleTitle ?? postState.article.headline,
    articleCover,
    articleCoverTransform,
    linkTitle: o.linkTitle ?? postState.linkCard.title,
    linkDomain: o.linkDomain ?? postState.linkCard.domain,
    linkImage,
    linkImageTransform,
    getPostTransform: (idx = 0) => resolveVariantMediaTransform(o, 'post', media, idx),
  };
}

function VariantFeedPostSurface({
  variant,
  ctx,
  postState,
  slideIdx,
  onSlideIdxChange,
  onUploadAvatar,
  onUploadSlot,
}: {
  variant: CompareVariant;
  ctx: ReturnType<typeof resolveVariantContext>;
  postState: PostStudioState;
  slideIdx: number;
  onSlideIdxChange: (idx: number) => void;
  onUploadAvatar: () => void;
  onUploadSlot: (slot: CompareMediaSlot) => void;
}) {
  const { theme, palette, media, identity, postText, slides, singleMediaUrl } = ctx;
  const format: ComparePostFormat = variant.formatType ?? 'single-media';
  const safeIdx = Math.min(slideIdx, Math.max(0, slides.length - 1));
  const checkColor = theme === 'light' ? '#FFFFFF' : theme === 'dim' ? '#15202B' : '#000000';
  const isLong = format === 'long-post';
  const shouldFold = isLong && postText.length > 260;
  const displayText = shouldFold ? `${postText.slice(0, 260).trimEnd()}…` : postText;

  return (
    <div
      className="x-mockup-surface w-[600px] overflow-hidden border px-4 py-3 text-[15px] leading-[20px]"
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.text,
      }}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUploadAvatar();
          }}
          title="Click to replace avatar"
          className="shrink-0 cursor-pointer"
        >
          <XAvatar
            media={media}
            identity={identity}
            size={40}
          />
        </button>

        <div className="min-w-0 flex-1">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1">
              <span className="truncate font-bold" style={{ color: palette.text }}>
                {identity.displayName}
              </span>
              <VerifiedIcon type={identity.verified} size={15} checkColor={checkColor} />
              <span className="truncate text-[14px]" style={{ color: palette.muted }}>
                @{identity.handle} · {postState.postTime}
              </span>
            </div>
            <MoreHorizontal className="h-4 w-4 shrink-0" style={{ color: palette.muted }} />
          </div>

          {/* Body text */}
          <p
            className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-[20px]"
            style={{ color: palette.text }}
          >
            <RichXText text={displayText} xBlue={palette.xBlue} />
            {shouldFold && (
              <span className="ml-1.5 font-normal" style={{ color: palette.xBlue }}>
                Show more
              </span>
            )}
          </p>

          {/* Format-specific attachment */}
          {format === 'single-media' && singleMediaUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUploadSlot('post');
              }}
              title="Click to replace image"
              className="mt-2.5 block w-full overflow-hidden rounded-[16px] border text-left"
              style={{ borderColor: palette.border }}
            >
              <img
                src={singleMediaUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="max-h-[420px] w-full object-cover"
                style={transformCss(ctx.getPostTransform(0))}
              />
            </button>
          )}

          {format === 'carousel' && slides.length > 0 && (
            <div
              className="relative mt-2.5 overflow-hidden rounded-[16px] border"
              style={{ borderColor: palette.border }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUploadSlot('post');
                }}
                title="Click to replace slide media"
                className="block w-full"
              >
                <div className="flex aspect-[5/4] w-full overflow-hidden bg-black/20">
                  <img
                    src={slides[safeIdx]}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    style={transformCss(ctx.getPostTransform(safeIdx))}
                  />
                </div>
              </button>
              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    data-export-ignore="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSlideIdxChange((safeIdx - 1 + slides.length) % slides.length);
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/65 p-1 text-white backdrop-blur-sm hover:bg-black/80"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    data-export-ignore="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSlideIdxChange((safeIdx + 1) % slides.length);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/65 p-1 text-white backdrop-blur-sm hover:bg-black/80"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white">
                    {safeIdx + 1}/{slides.length}
                  </span>
                </>
              )}
            </div>
          )}

          {format === 'article' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUploadSlot('articleCover');
              }}
              title="Click to replace cover"
              className="mt-2.5 block w-full overflow-hidden rounded-[16px] border text-left"
              style={{ borderColor: palette.border, backgroundColor: palette.bgSecondary }}
            >
              <div className="aspect-[16/9] w-full overflow-hidden bg-black/15">
                {ctx.articleCover ? (
                  <img
                    src={ctx.articleCover}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    style={transformCss(ctx.articleCoverTransform)}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[12px]" style={{ color: palette.muted }}>
                    No cover image
                  </div>
                )}
              </div>
              <div className="space-y-1 px-3.5 py-3">
                <div className="text-[12px] font-medium" style={{ color: palette.muted }}>
                  Article · {postState.article.readTime}
                </div>
                <div className="text-[17px] font-bold leading-[22px]" style={{ color: palette.text }}>
                  {ctx.articleTitle}
                </div>
                <div className="line-clamp-2 text-[13px] leading-[18px]" style={{ color: palette.muted }}>
                  {postState.article.subtitle}
                </div>
              </div>
            </button>
          )}

          {format === 'link-card' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUploadSlot('linkImage');
              }}
              title="Click to replace link image"
              className="mt-2.5 block w-full overflow-hidden rounded-[16px] border text-left"
              style={{ borderColor: palette.border }}
            >
              <div className="relative aspect-[1.91/1] w-full overflow-hidden bg-black/15">
                {ctx.linkImage ? (
                  <img
                    src={ctx.linkImage}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    style={transformCss(ctx.linkImageTransform)}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[12px]" style={{ color: palette.muted }}>
                    No preview image
                  </div>
                )}
                <span className="absolute bottom-2.5 left-2.5 max-w-[90%] truncate rounded bg-black/75 px-2 py-0.5 text-[12px] font-medium text-white">
                  {ctx.linkTitle}
                </span>
              </div>
              <div
                className="border-t px-3 py-1.5 text-[12px]"
                style={{ borderColor: palette.border, color: palette.muted }}
              >
                From {ctx.linkDomain}
              </div>
            </button>
          )}

          {format === 'quote-post' && (
            <div
              className="mt-2.5 overflow-hidden rounded-[16px] border p-3"
              style={{ borderColor: palette.border }}
            >
              <div className="flex items-center gap-1.5 text-[14px]">
                <XAvatar
                  media={{
                    ...media,
                    pfpUrl: postState.quotePost.avatarUrl,
                    pfpZoom: 1,
                    pfpPanX: 0,
                    pfpPanY: 0,
                  }}
                  identity={{
                    ...identity,
                    verified: postState.quotePost.verified,
                  }}
                  size={20}
                />
                <span className="truncate font-bold" style={{ color: palette.text }}>
                  {postState.quotePost.authorName}
                </span>
                <VerifiedIcon
                  type={postState.quotePost.verified}
                  size={13}
                  checkColor={checkColor}
                />
                <span className="truncate" style={{ color: palette.muted }}>
                  @{postState.quotePost.authorHandle} · {postState.quotePost.time}
                </span>
              </div>
              <p className="mt-1.5 text-[14px] leading-[19px]" style={{ color: palette.text }}>
                <RichXText text={postState.quotePost.text} xBlue={palette.xBlue} />
              </p>
              {(variant.overrides.postMediaUrls?.[0] || postState.quotePost.imageUrl) && (
                <div className="mt-2 max-h-[200px] w-full overflow-hidden rounded-[12px]">
                  <img
                    src={variant.overrides.postMediaUrls?.[0] ?? postState.quotePost.imageUrl ?? ''}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="max-h-[200px] w-full object-cover"
                    style={transformCss(ctx.getPostTransform(0))}
                  />
                </div>
              )}
            </div>
          )}

          {/* Engagement bar */}
          <div
            className="mt-3 flex items-center justify-between pr-2 text-[13px] tabular-nums"
            style={{ color: palette.muted }}
          >
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="h-4 w-4" strokeWidth={1.6} />
              {postState.metrics.replies}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Repeat2 className="h-4 w-4" strokeWidth={1.6} />
              {postState.metrics.reposts}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Heart className="h-4 w-4" strokeWidth={1.6} />
              {postState.metrics.likes}
            </span>
            <span className="inline-flex items-center gap-3">
              <Bookmark className="h-4 w-4" strokeWidth={1.6} />
              <Share className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function VariantPfpMatrixSurface({
  ctx,
  diag,
  onUploadAvatar,
}: {
  ctx: ReturnType<typeof resolveVariantContext>;
  diag?: EdgeDiagnostics;
  onUploadAvatar: () => void;
}) {
  const { theme, palette, media, identity } = ctx;
  const scales: { label: string; renderSize: number }[] = [
    { label: '134px', renderSize: 100 },
    { label: '64px', renderSize: 64 },
    { label: '40px', renderSize: 40 },
    { label: '32px', renderSize: 32 },
    { label: '24px', renderSize: 24 },
  ];

  // Elevated dark studio surface (#0C0C0E) keeps the inner #000000 Dark swatch tile distinct;
  // Light and Dim use their authentic native X palettes.
  const surfaceBg = theme === 'dark' ? '#0C0C0E' : palette.bg;
  const surfaceBorder = theme === 'dark' ? '#1F1F24' : palette.border;
  const dividerColor =
    theme === 'dark' ? '#18181D' : theme === 'dim' ? '#263340' : '#EFF3F4';
  const labelMuted = theme === 'dark' ? '#71717A' : palette.muted;

  return (
    <div
      className="w-full overflow-hidden rounded-[14px] border transition-colors duration-150"
      style={{
        backgroundColor: surfaceBg,
        borderColor: surfaceBorder,
        color: palette.text,
      }}
    >
      {/* Avatar scale strip: vertically centered circles with shared aligned mono baseline */}
      <div className="px-5 pb-5 pt-6">
        <div className="flex items-end justify-between gap-2">
          {scales.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUploadAvatar();
              }}
              title="Click to replace avatar"
              className="group/av flex flex-col items-center gap-3 transition-opacity hover:opacity-85"
            >
              <div className="flex h-[104px] items-center justify-center">
                <XAvatar
                  media={media}
                  identity={identity}
                  size={item.renderSize}
                />
              </div>
              <span
                className="font-mono text-[11px] font-normal leading-none tabular-nums"
                style={{ color: labelMuted }}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Surface swatches: Light / Dim / Dark */}
      <div
        className="grid grid-cols-3 gap-2.5 border-t px-4 py-4"
        style={{ borderColor: dividerColor }}
      >
        {(
          [
            { key: 'light', label: 'Light', bg: '#FFFFFF', text: '#0F1419', border: '#D8DEE3' },
            { key: 'dim', label: 'Dim', bg: '#15202B', text: '#F7F9F9', border: '#2D3A47' },
            { key: 'dark', label: 'Dark', bg: '#000000', text: '#E7E9EA', border: '#26292D' },
          ] as const
        ).map((s) => {
          const res = diag?.[s.key];
          const isLow = res?.status === 'low';
          return (
            <div
              key={s.key}
              className="flex flex-col items-center justify-center gap-2 rounded-[10px] border px-2 py-3.5"
              style={{ backgroundColor: s.bg, borderColor: s.border, color: s.text }}
            >
              <XAvatar
                media={media}
                identity={identity}
                size={40}
              />
              <span className="x-mockup-surface text-[12px] font-medium leading-none">
                {s.label}
              </span>
              <span
                className={`inline-flex items-center justify-center gap-1 font-mono text-[11px] font-medium leading-none tabular-nums ${
                  isLow ? 'text-amber-500' : 'text-emerald-500'
                }`}
              >
                {res ? (
                  <>
                    {isLow ? (
                      <AlertTriangle className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    ) : (
                      <Check className="h-3 w-3 shrink-0" strokeWidth={2} />
                    )}
                    {res.ratio.toFixed(1)}:1
                  </>
                ) : (
                  '…'
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function VariantBannerStripSurface({
  ctx,
  showSafeZones,
  onUploadBanner,
}: {
  ctx: ReturnType<typeof resolveVariantContext>;
  showSafeZones: boolean;
  onUploadBanner: () => void;
}) {
  const { palette, media, identity } = ctx;
  const isGold = identity.verified === 'gold';

  return (
    <div
      className="x-mockup-surface w-[560px] overflow-hidden border"
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.text,
      }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onUploadBanner();
        }}
        title="Click to replace banner"
        className="relative block aspect-[3/1] w-full overflow-hidden bg-black/20"
      >
        {media.bannerUrl ? (
          <img
            src={media.bannerUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{
              transform: `translate(${media.bannerPanX}%, ${media.bannerPanY}%) scale(${media.bannerZoom})`,
            }}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-[12px] text-[#71717A]">
            No banner
          </div>
        )}
        {/* Mobile safe-zone crop overlay */}
        {showSafeZones && (
          <>
            <div className="pointer-events-none absolute inset-y-0 left-0 w-[14%] bg-black/45" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-[14%] bg-black/45" />
            <div className="pointer-events-none absolute inset-x-[14%] inset-y-0 border-x border-dashed border-[#3B82F6]/80" />
            <div className="pointer-events-none absolute bottom-0 left-[4%] h-[42%] w-[18%] rounded-t-full border border-dashed border-amber-400/90 bg-amber-400/15" />
          </>
        )}
      </button>

      {/* Avatar overlap preview */}
      <div className="flex items-end justify-between px-4 pb-3">
        <div
          className="-mt-9 rounded-full p-1"
          style={{
            backgroundColor: palette.bg,
            borderRadius: isGold ? 14 : '9999px',
          }}
        >
          <XAvatar
            media={media}
            identity={identity}
            size={64}
          />
        </div>
        <div className="flex items-center gap-3 pb-1 text-[11px] tabular-nums" style={{ color: palette.muted }}>
          <span>3:1 Desktop</span>
          <span>1500×500</span>
        </div>
      </div>

      {/* Mobile safe-zone crop strip */}
      <div className="border-t px-4 py-2.5" style={{ borderColor: palette.border }}>
        <div className="flex items-center gap-3">
          <div className="relative aspect-[3/1] w-[180px] shrink-0 overflow-hidden rounded-[6px] border" style={{ borderColor: palette.border }}>
            {media.bannerUrl ? (
              <img
                src={media.bannerUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                style={{
                  transform: `translate(${media.bannerPanX}%, ${media.bannerPanY}%) scale(${Math.max(1.18, media.bannerZoom)})`,
                }}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-[10px] text-[#71717A]">
                Empty
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 text-[12px]">
            <div className="font-semibold" style={{ color: palette.text }}>
              Mobile Crop
            </div>
            <div className="truncate" style={{ color: palette.muted }}>
              {identity.displayName} · @{identity.handle}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface CompareVariantCardProps {
  variant: CompareVariant;
  variantIndex: number;
  cardWidth: number;
  surfaceMode: CompareSurfaceMode;
  globalTheme: XTheme;
  showSafeZones: boolean;
  media: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  postState: PostStudioState;
  isSelected: boolean;
  isEditingLabel: boolean;
  isEditOpen: boolean;
  diag?: EdgeDiagnostics;
  selectedVariantIds: string[];
  exportSurfaceRefs: MutableRefObject<Record<string, HTMLElement | null>>;
  onStartEditLabel: (variantId: string) => void;
  onStopEditLabel: () => void;
  onToggleEditPopover: (variantId: string | null) => void;
  onSelectVariant: (variantId: string, additive: boolean) => void;
  onUpdateVariant: CompareBoardSectionProps['onUpdateVariant'];
  onDuplicateVariant: (variantId: string) => void;
  onDeleteVariant: (variantId: string) => void;
  onUploadVariantMedia: CompareBoardSectionProps['onUploadVariantMedia'];
  onApplyImagesToVariant: CompareBoardSectionProps['onApplyImagesToVariant'];
  onClearVariantMediaSlot: CompareBoardSectionProps['onClearVariantMediaSlot'];
  onResetVariantMediaSlot: CompareBoardSectionProps['onResetVariantMediaSlot'];
  onUpdateVariantSlides: CompareBoardSectionProps['onUpdateVariantSlides'];
  onVariantTransformStart: CompareBoardSectionProps['onVariantTransformStart'];
  onVariantTransformEnd: CompareBoardSectionProps['onVariantTransformEnd'];
  onUpdateVariantTransform: CompareBoardSectionProps['onUpdateVariantTransform'];
  onResetVariantTransform: CompareBoardSectionProps['onResetVariantTransform'];
  onResetVariantOverrides?: CompareBoardSectionProps['onResetVariantOverrides'];
  onApplyVariantToStudio: CompareBoardSectionProps['onApplyVariantToStudio'];
  onExportSingleVariant: (variant: CompareVariant) => void;
  onNotify: (msg: string) => void;
  overlayDismissTick?: number;
}

const CompareVariantCard = memo(function CompareVariantCard({
  variant,
  variantIndex,
  cardWidth,
  surfaceMode,
  globalTheme,
  showSafeZones,
  media,
  identity,
  content,
  postState,
  isSelected,
  isEditingLabel,
  isEditOpen,
  diag,
  selectedVariantIds,
  exportSurfaceRefs,
  onStartEditLabel,
  onStopEditLabel,
  onToggleEditPopover,
  onSelectVariant,
  onUpdateVariant,
  onDuplicateVariant,
  onDeleteVariant,
  onUploadVariantMedia,
  onApplyImagesToVariant,
  onClearVariantMediaSlot,
  onResetVariantMediaSlot,
  onUpdateVariantSlides,
  onVariantTransformStart,
  onVariantTransformEnd,
  onUpdateVariantTransform,
  onResetVariantTransform,
  onResetVariantOverrides,
  onApplyVariantToStudio,
  onExportSingleVariant,
  onNotify,
  overlayDismissTick,
}: CompareVariantCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadSlotRef = useRef<CompareMediaSlot>('post');
  const editBtnRef = useRef<HTMLButtonElement | null>(null);
  const moreBtnRef = useRef<HTMLButtonElement | null>(null);
  const dragDepthRef = useRef(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (overlayDismissTick) {
      setMoreOpen(false);
    }
  }, [overlayDismissTick]);

  const isWinner = variant.status === 'winner';
  const isShortlist = variant.status === 'shortlist';
  const isEliminated = variant.status === 'eliminated';
  const hasCustomMedia = hasCustomMediaOverride(variant.overrides);
  const hasCustomTransform = hasCustomTransformOverride(variant.overrides);
  const hasCustomEdits = hasCustomMedia || hasCustomTransform;
  const hasAnyOverride = hasAnyVariantOverride(variant.overrides);
  const tag = `#${String(variantIndex + 1).padStart(2, '0')}`;
  const showToolbar = isSelected || isEditOpen || moreOpen || isEditingLabel;
  const showEditLabel = cardWidth >= 400;

  const ctx = useMemo(
    () => resolveVariantContext(variant, globalTheme, media, identity, content, postState),
    [content, globalTheme, identity, media, postState, variant]
  );

  const triggerUpload = useCallback((slot: CompareMediaSlot) => {
    pendingUploadSlotRef.current = slot;
    fileInputRef.current?.click();
  }, []);

  const hasImageFiles = (e: ReactDragEvent) =>
    Array.from(e.dataTransfer?.types ?? []).includes('Files');

  const handleDragEnter = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!hasImageFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragOver(true);
  };

  const handleDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!hasImageFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!hasImageFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragOver(false);
  };

  const handleDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!hasImageFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length === 0) return;

    const targetSlot = getActiveSlotForVariant(surfaceMode, variant.formatType);

    if (surfaceMode === 'feed-post' && variant.formatType === 'carousel' && files.length > 1) {
      void Promise.all(files.map((f) => createImageBlobFromFile(f)))
        .then((created) => {
          const base =
            variant.overrides.postMediaUrls !== undefined
              ? [...variant.overrides.postMediaUrls]
              : postState.carouselSlides.map((s) => s.url);
          onUpdateVariantSlides(
            variant.id,
            [...base, ...created.map((c) => c.url)],
            `Add ${tag} Slides`
          );
          onNotify(`${tag} added ${created.length} slides`);
        })
        .catch(() => onNotify('Could not read dropped images'));
      return;
    }

    const batchTargets =
      isSelected && selectedVariantIds.length > 1 ? selectedVariantIds : undefined;
    onUploadVariantMedia(variant.id, targetSlot, files[0], batchTargets);
  };

  const statusDotColor = isWinner
    ? 'bg-emerald-400'
    : isShortlist
    ? 'bg-amber-400'
    : hasCustomEdits
    ? 'bg-[#3B82F6]'
    : null;

  const statusDotTitle = isWinner
    ? 'Winner'
    : isShortlist
    ? 'Shortlisted'
    : hasCustomEdits
    ? 'Custom edits'
    : undefined;

  return (
    <div
      data-compare-variant={variant.id}
      className={`canvas-frame-shell group relative transition-opacity duration-200 ${
        isEliminated ? 'opacity-25 hover:opacity-75' : ''
      }`}
      style={{ width: cardWidth }}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectVariant(variant.id, e.shiftKey);
      }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Calm Variant Header (strictly excluded from PNG exports) */}
      <div
        data-export-ignore="true"
        className="mb-2 flex h-7 items-center justify-between gap-2 px-0.5"
      >
        {/* Left: Geist Mono index + single quiet status dot + subtle title */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span
            className={`shrink-0 font-mono text-[11px] font-medium tabular-nums transition-colors ${
              isSelected
                ? 'text-[var(--xs-text)]'
                : 'text-[var(--xs-text-muted)] group-hover:text-[var(--xs-text-secondary)]'
            }`}
          >
            {tag}
          </span>

          {statusDotColor && (
            <span
              title={statusDotTitle}
              aria-label={statusDotTitle}
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotColor}`}
            />
          )}

          {isEditingLabel ? (
            <input
              autoFocus
              type="text"
              defaultValue={variant.label}
              onClick={(e) => e.stopPropagation()}
              onBlur={(e) => {
                const next = e.target.value.trim();
                if (next && next !== variant.label) {
                  onUpdateVariant(variant.id, { label: next }, true);
                }
                onStopEditLabel();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  onStopEditLabel();
                }
              }}
              className="h-6 w-32 rounded-md bg-[var(--xs-kbd-bg)] px-1.5 text-[12px] font-medium text-[var(--xs-text)] outline-none ring-1 ring-[#3B82F6]"
            />
          ) : (
            <button
              type="button"
              onDoubleClick={(e) => {
                e.stopPropagation();
                onStartEditLabel(variant.id);
              }}
              title="Double-click to rename"
              className={`truncate text-left text-[12px] font-medium transition-opacity duration-150 ${
                showToolbar
                  ? 'text-[var(--xs-text-sub)] opacity-100'
                  : 'text-[var(--xs-text-muted)] opacity-0 group-hover:text-[var(--xs-text-sub)] group-hover:opacity-100'
              }`}
            >
              {variant.label}
            </button>
          )}
        </div>

        {/* Right: Single unified floating pill (hidden at rest, revealed on hover/select) */}
        <div
          className={`xs-popover inline-flex h-7 shrink-0 items-center rounded-lg backdrop-blur-md transition-opacity duration-150 ${
            showToolbar
              ? 'pointer-events-auto opacity-100'
              : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Edit (opens unified Media | Adjust popover) */}
          <button
            ref={editBtnRef}
            type="button"
            onClick={() => {
              setMoreOpen(false);
              onToggleEditPopover(isEditOpen ? null : variant.id);
            }}
            title="Edit media & framing"
            aria-label="Edit variant"
            className={`relative inline-flex h-7 items-center justify-center gap-1.5 rounded-l-[7px] transition-colors ${
              showEditLabel ? 'px-2.5' : 'w-7'
            } ${
              isEditOpen
                ? 'bg-[var(--xs-active-strong)] text-[var(--xs-text)]'
                : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            {showEditLabel && (
              <span className="text-[11px] font-medium leading-none">Edit</span>
            )}
            {hasCustomEdits && (
              <span
                className={`h-1.5 w-1.5 rounded-full bg-[#3B82F6] ${
                  showEditLabel ? '' : 'absolute right-1 top-1'
                }`}
                aria-hidden="true"
              />
            )}
          </button>

          <span className="h-3.5 w-px bg-[var(--xs-border)]" aria-hidden="true" />

          {/* Triage: Shortlist · Eliminate · Apply to Studio */}
          <button
            type="button"
            onClick={() =>
              onUpdateVariant(
                variant.id,
                { status: isShortlist ? 'active' : 'shortlist' },
                true
              )
            }
            title={isShortlist ? 'Remove shortlist' : 'Shortlist'}
            aria-label="Shortlist"
            className={`inline-flex h-7 w-7 items-center justify-center transition-colors ${
              isShortlist
                ? 'bg-amber-500/15 text-[var(--xs-warn-text)]'
                : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-warn-text)]'
            }`}
          >
            <Star
              className="h-3.5 w-3.5"
              strokeWidth={1.5}
              fill={isShortlist ? 'currentColor' : 'none'}
            />
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateVariant(
                variant.id,
                { status: isEliminated ? 'active' : 'eliminated' },
                true
              )
            }
            title={isEliminated ? 'Restore' : 'Eliminate'}
            aria-label={isEliminated ? 'Restore' : 'Eliminate'}
            className={`inline-flex h-7 w-7 items-center justify-center transition-colors ${
              isEliminated
                ? 'bg-[var(--xs-danger-bg)] text-[var(--xs-danger-text)]'
                : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-danger-text)]'
            }`}
          >
            <XIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => onApplyVariantToStudio(variant.id)}
            title="Apply to Studio"
            aria-label="Apply to Studio"
            className="inline-flex h-7 w-7 items-center justify-center text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <span className="h-3.5 w-px bg-[var(--xs-border)]" aria-hidden="true" />

          {/* Overflow menu */}
          <button
            ref={moreBtnRef}
            type="button"
            onClick={() => {
              if (isEditOpen) onToggleEditPopover(null);
              setMoreOpen((v) => !v);
            }}
            title="More actions"
            aria-label="More actions"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-r-[7px] transition-colors ${
              moreOpen
                ? 'bg-[var(--xs-active-strong)] text-[var(--xs-text)]'
                : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
            }`}
          >
            <MoreHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Portaled Overflow Menu */}
      <AnchoredPortalMenu
        open={moreOpen}
        anchorRef={moreBtnRef}
        onClose={() => setMoreOpen(false)}
        align="end"
        side="bottom"
        offset={6}
        zIndexClass="z-[120]"
        ariaLabel={`${tag} actions`}
        className="xs-popover w-[208px] rounded-xl p-1.5 backdrop-blur-xl"
      >
        <button
          type="button"
          onClick={() => {
            setMoreOpen(false);
            onUpdateVariant(
              variant.id,
              { status: isWinner ? 'active' : 'winner' },
              true
            );
          }}
          className={`flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium transition-colors hover:bg-[var(--xs-hover)] ${
            isWinner ? 'text-[var(--xs-success-text)]' : 'text-[var(--xs-text-body)]'
          }`}
        >
          <Trophy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>{isWinner ? 'Unmark Winner' : 'Mark Winner'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMoreOpen(false);
            onStartEditLabel(variant.id);
          }}
          className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)]"
        >
          <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
          <span>Rename</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMoreOpen(false);
            onDuplicateVariant(variant.id);
          }}
          className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)]"
        >
          <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
          <span>Duplicate</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMoreOpen(false);
            onExportSingleVariant(variant);
          }}
          className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)]"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
          <span>Export PNG</span>
        </button>

        <div className="my-1.5 h-px bg-[var(--xs-border)]" />

        {/* Per-variant X Theme Override Selector */}
        <div className="px-2 pb-1.5 pt-0.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--xs-text-muted)]">
            <Palette className="h-3 w-3" strokeWidth={1.5} />
            <span>X theme</span>
          </div>
          <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-[var(--xs-surface-track)] p-0.5">
            {THEME_OPTIONS.map((opt) => {
              const active = variant.overrides.themeOverride === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  title={opt.title}
                  aria-pressed={active}
                  onClick={() =>
                    onUpdateVariant(
                      variant.id,
                      { overrides: { themeOverride: opt.value } },
                      true
                    )
                  }
                  className={`h-6 rounded-[5px] text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--xs-active-strong)] text-[var(--xs-text)] ring-1 ring-[var(--xs-border-strong)]'
                      : 'text-[var(--xs-text-muted)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text-sub)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Format Selector (Feed mode only) */}
        {surfaceMode === 'feed-post' && (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <span className="text-[11px] font-medium text-[var(--xs-text-muted)]">Format</span>
            <select
              value={variant.formatType ?? 'single-media'}
              onChange={(e) => {
                onUpdateVariant(
                  variant.id,
                  { formatType: e.target.value as ComparePostFormat },
                  true
                );
                setMoreOpen(false);
              }}
              aria-label="Variant post format"
              className="h-7 rounded-md border border-[var(--xs-border)] bg-[var(--xs-surface-alt)] px-2 text-[11px] font-medium text-[var(--xs-text)] outline-none hover:bg-[var(--xs-hover-solid)]"
            >
              {FORMAT_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-[var(--xs-surface-card)] text-[var(--xs-text)]"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="my-1.5 h-px bg-[var(--xs-border)]" />

        <button
          type="button"
          disabled={!hasAnyOverride}
          onClick={() => {
            setMoreOpen(false);
            if (onResetVariantOverrides) {
              onResetVariantOverrides(variant.id);
            } else {
              onUpdateVariant(
                variant.id,
                {
                  overrides: {
                    themeOverride: undefined,
                    avatarUrl: undefined,
                    bannerUrl: undefined,
                    postMediaUrls: undefined,
                    articleCoverUrl: undefined,
                    linkImageUrl: undefined,
                    avatarTransform: undefined,
                    bannerTransform: undefined,
                    postMediaTransforms: undefined,
                    articleCoverTransform: undefined,
                    linkImageTransform: undefined,
                    displayName: undefined,
                    handle: undefined,
                    bio: undefined,
                    badgeType: undefined,
                    postText: undefined,
                    articleTitle: undefined,
                    linkTitle: undefined,
                    linkDomain: undefined,
                  },
                },
                true
              );
            }
          }}
          className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-sub)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-35"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
          <span>Reset to Studio</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMoreOpen(false);
            onDeleteVariant(variant.id);
          }}
          className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-danger-text)] transition-colors hover:bg-[var(--xs-danger-bg)]"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>Delete</span>
        </button>
      </AnchoredPortalMenu>

      {/* Unified Portaled Edit Popover (Media | Adjust) */}
      <CompareVariantEditPopover
        open={isEditOpen}
        anchorRef={editBtnRef}
        variant={variant}
        variantIndex={variantIndex}
        surfaceMode={surfaceMode}
        media={media}
        postState={postState}
        activeSlideIndex={slideIdx}
        onActiveSlideChange={setSlideIdx}
        onUploadSlot={onUploadVariantMedia}
        onApplyImages={onApplyImagesToVariant}
        onClearSlot={onClearVariantMediaSlot}
        onResetSlot={onResetVariantMediaSlot}
        onUpdateSlides={onUpdateVariantSlides}
        onTransformStart={onVariantTransformStart}
        onTransformEnd={onVariantTransformEnd}
        onUpdateTransform={onUpdateVariantTransform}
        onResetTransform={onResetVariantTransform}
        onApplyToStudio={onApplyVariantToStudio}
        onNotify={onNotify}
        onClose={() => onToggleEditPopover(null)}
      />

      {/* Hidden file input for per-variant slot upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
        className="hidden"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const f = e.target.files?.[0];
          if (f) {
            onUploadVariantMedia(variant.id, pendingUploadSlotRef.current, f);
          }
          e.target.value = '';
        }}
      />

      {/* Surface container: overflow-hidden lives strictly on inner .export-surface so sibling selection ring never clips */}
      <div className="relative rounded-[14px]">
        {/* Pure X Export Surface — zero editor chrome inside */}
        <div
          ref={(el) => {
            exportSurfaceRefs.current[variant.id] = el;
          }}
          className="export-surface overflow-hidden rounded-[14px]"
        >
          {surfaceMode === 'feed-post' && (
            <VariantFeedPostSurface
              variant={variant}
              ctx={ctx}
              postState={postState}
              slideIdx={slideIdx}
              onSlideIdxChange={setSlideIdx}
              onUploadAvatar={() => triggerUpload('avatar')}
              onUploadSlot={triggerUpload}
            />
          )}
          {surfaceMode === 'desktop-profile' && (
            <DesktopProfileScreen
              media={ctx.media}
              identity={ctx.identity}
              content={ctx.content}
              theme={ctx.theme}
              showSafeZones={showSafeZones}
              onUploadPfp={(f) => onUploadVariantMedia(variant.id, 'avatar', f)}
              onUploadBanner={(f) => onUploadVariantMedia(variant.id, 'banner', f)}
            />
          )}
          {surfaceMode === 'mobile-profile' && (
            <MobileProfileScreen
              media={ctx.media}
              identity={ctx.identity}
              content={ctx.content}
              theme={ctx.theme}
              showSafeZones={showSafeZones}
              onUploadPfp={(f) => onUploadVariantMedia(variant.id, 'avatar', f)}
              onUploadBanner={(f) => onUploadVariantMedia(variant.id, 'banner', f)}
            />
          )}
          {surfaceMode === 'hover-card' && (
            <div className="flex justify-center bg-transparent">
              <HoverCardScreen
                media={ctx.media}
                identity={ctx.identity}
                content={ctx.content}
                theme={ctx.theme}
                showSafeZones={showSafeZones}
                onUploadPfp={(f) => onUploadVariantMedia(variant.id, 'avatar', f)}
              />
            </div>
          )}
          {surfaceMode === 'pfp-matrix' && (
            <VariantPfpMatrixSurface
              ctx={ctx}
              diag={diag}
              onUploadAvatar={() => triggerUpload('avatar')}
            />
          )}
          {surfaceMode === 'banner-strip' && (
            <VariantBannerStripSurface
              ctx={ctx}
              showSafeZones={showSafeZones}
              onUploadBanner={() => triggerUpload('banner')}
            />
          )}
        </div>

        {/* Crisp non-export sibling edge so white X cards pop cleanly in Light Mode */}
        <div
          data-export-ignore="true"
          className="pointer-events-none absolute inset-0 z-[5] rounded-[14px]"
          style={{ boxShadow: 'var(--xs-frame-edge)' }}
        />

        {/* Per-card Drag & Drop overlay (never captured in exports) */}
        {isDragOver && (
          <div
            data-export-ignore="true"
            className="pointer-events-none absolute -inset-[3px] z-10 flex items-center justify-center rounded-[17px] bg-[#3B82F6]/12 ring-[1.5px] ring-[#3B82F6]"
          >
            <span className="xs-popover rounded-lg border-[#3B82F6]/45 px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--xs-text)] backdrop-blur-md">
              Replace {tag}
            </span>
          </div>
        )}

        {/* Concentric non-clipped sibling selection / status ring (14px inner + 3px offset = 17px outer) */}
        {!isDragOver && (isSelected || isWinner || isShortlist) && (
          <div
            data-export-ignore="true"
            className={`pointer-events-none absolute -inset-[3px] z-10 rounded-[17px] transition-shadow duration-150 ${
              isSelected
                ? 'ring-[1.5px] ring-[#3B82F6] shadow-[0_0_0_4px_rgba(59,130,246,0.12)]'
                : isWinner
                ? 'ring-[1.5px] ring-emerald-500/75'
                : 'ring-1 ring-amber-400/55'
            }`}
          />
        )}
      </div>
    </div>
  );
});

export function CompareBoardSection({
  bounds,
  compareState,
  globalTheme,
  showSafeZones,
  media,
  identity,
  content,
  postState,
  selectedVariantIds,
  exportSurfaceRefs,
  onSelectVariant,
  onUpdateConfig,
  onAddVariant,
  onAddCompareFiles,
  onSpawnThemeMatrix,
  onSpawnFormatMatrix,
  onOpenBulkCopy,
  onUpdateVariant,
  onDuplicateVariant,
  onDeleteVariant,
  onUploadVariantMedia,
  onApplyImagesToVariant,
  onClearVariantMediaSlot,
  onResetVariantMediaSlot,
  onUpdateVariantSlides,
  onVariantTransformStart,
  onVariantTransformEnd,
  onUpdateVariantTransform,
  onResetVariantTransform,
  onResetVariantOverrides,
  onApplyVariantToStudio,
  onNotify,
  onPasteToCompare,
  onExportSingleVariant,
  onExportVariantsRow,
  onSaveVariantsToDrive,
  overlayDismissTick,
}: CompareBoardSectionProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [openEditVariantId, setOpenEditVariantId] = useState<string | null>(null);

  useEffect(() => {
    if (overlayDismissTick) {
      setAddOpen(false);
      setExportOpen(false);
      setEditingLabelId(null);
      setOpenEditVariantId(null);
    }
  }, [overlayDismissTick]);
  const [contrastCache, setContrastCache] = useState<Record<string, EdgeDiagnostics>>({});
  const inFlightContrastRef = useRef<Set<string>>(new Set());
  const addBtnRef = useRef<HTMLButtonElement | null>(null);
  const exportBtnRef = useRef<HTMLButtonElement | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleVariants = useMemo(
    () => getVisibleCompareVariants(compareState),
    [compareState]
  );

  const shortlistVariants = useMemo(
    () => compareState.variants.filter((v) => v.status === 'shortlist' || v.status === 'winner'),
    [compareState.variants]
  );

  const winnerVariants = useMemo(
    () => compareState.variants.filter((v) => v.status === 'winner'),
    [compareState.variants]
  );

  const cardWidth = getCompareCardWidth(compareState.surfaceMode);
  const cols = Math.max(2, Math.min(6, compareState.columns || 3));

  // Cached live avatar edge contrast analysis for pfp-matrix mode (reflects per-variant zoom/pan crop)
  useEffect(() => {
    if (compareState.surfaceMode !== 'pfp-matrix') return;
    let active = true;
    const timer = window.setTimeout(() => {
      for (const v of visibleVariants) {
        const avatarUrl =
          v.overrides.avatarUrl !== undefined ? v.overrides.avatarUrl : media.pfpUrl;
        if (!avatarUrl) continue;
        const t = resolveVariantMediaTransform(v.overrides, 'avatar', media);
        const key = `${avatarUrl}|${t.zoom.toFixed(2)}|${t.panX}|${t.panY}`;
        if (contrastCache[key] || inFlightContrastRef.current.has(key)) {
          continue;
        }
        inFlightContrastRef.current.add(key);
        void analyzeAvatarEdgeContrast(avatarUrl, t).then((diag) => {
          inFlightContrastRef.current.delete(key);
          if (!active) return;
          setContrastCache((prev) => (prev[key] ? prev : { ...prev, [key]: diag }));
        });
      }
    }, 100);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [compareState.surfaceMode, contrastCache, media, visibleVariants]);

  const handleStopEditLabel = useCallback(() => setEditingLabelId(null), []);
  const handleToggleEditPopover = useCallback((variantId: string | null) => {
    setOpenEditVariantId(variantId);
  }, []);

  return (
    <div
      data-canvas-bg="true"
      className="absolute rounded-[22px] border border-[var(--xs-border-subtle)] bg-[var(--xs-surface-subtle)]"
      style={{
        left: bounds.x,
        top: bounds.y,
        width: bounds.w,
        minHeight: bounds.h,
        padding: COMPARE_SECTION_PADDING,
      }}
    >
      {/* Floating Section Pill Label */}
      <div
        data-export-ignore="true"
        className="pointer-events-none absolute -top-9 left-0 flex items-center gap-2"
      >
        <span className="xs-hud inline-flex h-6 items-center gap-2 rounded-full px-2.5 text-[12px] font-medium text-[var(--xs-text-body)] backdrop-blur-md">
          <span>Compare Board</span>
          <span className="font-mono text-[11px] tabular-nums text-[var(--xs-text-muted)]">
            {compareState.variants.length}
          </span>
        </span>
      </div>

      {/* Slim Single-Row Compare Board Control Bar (zero boxes-inside-boxes) */}
      <div
        data-export-ignore="true"
        data-canvas-hud="true"
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="xs-scroll xs-hud mb-6 flex h-11 flex-nowrap items-center gap-1.5 overflow-x-auto rounded-xl px-2 backdrop-blur-md"
      >
        {/* Surface Switcher */}
        <div className="flex shrink-0 items-center gap-0.5">
          {SURFACE_OPTIONS.map((opt) => {
            const active = compareState.surfaceMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateConfig({ surfaceMode: opt.value })}
                className={`h-7 whitespace-nowrap rounded-[7px] px-2.5 text-[12px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                    : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="mx-1 h-5 w-px shrink-0 bg-[var(--xs-border)]" aria-hidden="true" />

        {/* Column Count */}
        <div className="flex shrink-0 items-center gap-0.5 font-mono text-[11px] tabular-nums">
          {[2, 3, 4, 5, 6].map((c) => {
            const active = cols === c;
            return (
              <button
                key={c}
                type="button"
                title={`${c} columns`}
                aria-label={`${c} columns`}
                onClick={() => onUpdateConfig({ columns: c })}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                    : 'text-[var(--xs-text-muted)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>

        <span className="mx-1 h-5 w-px shrink-0 bg-[var(--xs-border)]" aria-hidden="true" />

        {/* Filter Tabs + Hide Out Eye Toggle */}
        <div className="flex shrink-0 items-center gap-0.5">
          {(
            [
              { value: 'all', label: 'All' },
              { value: 'shortlist', label: 'Shortlist' },
              { value: 'winner', label: 'Winners' },
            ] as const
          ).map((opt) => {
            const active = compareState.statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateConfig({ statusFilter: opt.value })}
                className={`h-7 whitespace-nowrap rounded-[7px] px-2.5 text-[12px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                    : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onUpdateConfig({ hideEliminated: !compareState.hideEliminated })}
            title={compareState.hideEliminated ? 'Show eliminated' : 'Hide eliminated'}
            aria-label={compareState.hideEliminated ? 'Show eliminated' : 'Hide eliminated'}
            className={`ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors ${
              compareState.hideEliminated
                ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                : 'text-[var(--xs-text-muted)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
            }`}
          >
            {compareState.hideEliminated ? (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
          </button>
        </div>

        {/* Right Actions: + Add Dropdown + Export */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-2">
          <button
            ref={addBtnRef}
            type="button"
            onClick={() => {
              setExportOpen(false);
              setAddOpen((v) => !v);
            }}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--xs-hover)] px-2.5 text-[12px] font-medium text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-active)]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Add</span>
            <ChevronDown className="h-3 w-3 opacity-60" strokeWidth={1.75} />
          </button>

          <AnchoredPortalMenu
            open={addOpen}
            anchorRef={addBtnRef}
            onClose={() => setAddOpen(false)}
            align="end"
            side="bottom"
            offset={8}
            zIndexClass="z-[115]"
            ariaLabel="Add compare variants"
            className="xs-popover w-[216px] rounded-xl p-1.5 backdrop-blur-xl"
          >
            <button
              type="button"
              onClick={() => {
                setAddOpen(false);
                onAddVariant();
              }}
              className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
              <span>Blank variant</span>
            </button>

            {onAddCompareFiles && (
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  batchFileInputRef.current?.click();
                }}
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)]"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span>Upload images</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setAddOpen(false);
                onPasteToCompare();
              }}
              className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)]"
            >
              <Clipboard className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
              <span>Paste clipboard</span>
            </button>

            {(onSpawnThemeMatrix || onSpawnFormatMatrix || onOpenBulkCopy) && (
              <div className="my-1.5 h-px bg-[var(--xs-border)]" />
            )}

            {onSpawnThemeMatrix && (
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onSpawnThemeMatrix();
                }}
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)]"
              >
                <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span>Theme matrix</span>
              </button>
            )}

            {onSpawnFormatMatrix && (
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onSpawnFormatMatrix();
                }}
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)]"
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span>All formats</span>
              </button>
            )}

            {onOpenBulkCopy && (
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  onOpenBulkCopy();
                }}
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)]"
              >
                <Type className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span>Split bulk copy…</span>
              </button>
            )}
          </AnchoredPortalMenu>

          {onAddCompareFiles && (
            <input
              ref={batchFileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) onAddCompareFiles(e.target.files);
                e.target.value = '';
              }}
            />
          )}

          <button
            ref={exportBtnRef}
            type="button"
            onClick={() => {
              setAddOpen(false);
              setExportOpen((v) => !v);
            }}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--xs-cta-bg)] px-3 text-[12px] font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)]"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Export</span>
            <ChevronDown className="h-3 w-3 opacity-70" strokeWidth={1.75} />
          </button>

          <AnchoredPortalMenu
            open={exportOpen}
            anchorRef={exportBtnRef}
            onClose={() => setExportOpen(false)}
            align="end"
            side="bottom"
            offset={8}
            zIndexClass="z-[115]"
            ariaLabel="Compare export options"
            className="xs-popover w-[216px] rounded-xl p-1.5 backdrop-blur-xl"
          >
            <button
              type="button"
              disabled={visibleVariants.length === 0}
              onClick={() => {
                setExportOpen(false);
                onExportVariantsRow(visibleVariants, 'visible');
              }}
              className="flex h-8 w-full items-center justify-between rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-35"
            >
              <span>Visible row PNG</span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--xs-text-muted)]">
                {visibleVariants.length}
              </span>
            </button>
            <button
              type="button"
              disabled={shortlistVariants.length === 0}
              onClick={() => {
                setExportOpen(false);
                onExportVariantsRow(shortlistVariants, 'shortlist');
              }}
              className="flex h-8 w-full items-center justify-between rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-35"
            >
              <span>Shortlist row PNG</span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--xs-text-muted)]">
                {shortlistVariants.length}
              </span>
            </button>
            <button
              type="button"
              disabled={winnerVariants.length === 0}
              onClick={() => {
                setExportOpen(false);
                onExportVariantsRow(winnerVariants, 'winners');
              }}
              className="flex h-8 w-full items-center justify-between rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-success-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-35"
            >
              <span>Winners row PNG</span>
              <span className="font-mono text-[11px] tabular-nums">
                {winnerVariants.length}
              </span>
            </button>
            {GOOGLE_DRIVE_EXPORT_ENABLED && (
              <>
                <div className="my-1.5 h-px bg-[var(--xs-border)]" />
                <button
                  type="button"
                  disabled={
                    (winnerVariants.length > 0
                      ? winnerVariants
                      : shortlistVariants.length > 0
                      ? shortlistVariants
                      : visibleVariants
                    ).length === 0
                  }
                  onClick={() => {
                    setExportOpen(false);
                    const target =
                      winnerVariants.length > 0
                        ? { list: winnerVariants, label: 'winners' }
                        : shortlistVariants.length > 0
                        ? { list: shortlistVariants, label: 'shortlist' }
                        : { list: visibleVariants, label: 'compare' };
                    onSaveVariantsToDrive(target.list, target.label);
                  }}
                  className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-35"
                >
                  <HardDrive className="h-3.5 w-3.5 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                  <span>Save to Drive</span>
                </button>
              </>
            )}
          </AnchoredPortalMenu>
        </div>
      </div>

      {/* Empty Filter State */}
      {visibleVariants.length === 0 ? (
        <div
          data-export-ignore="true"
          className="flex h-[240px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--xs-border-dashed)] bg-[var(--xs-surface-sunken)]"
        >
          <span className="text-[13px] font-medium text-[var(--xs-text-muted)]">No matching variants</span>
          <button
            type="button"
            onClick={() => onUpdateConfig({ statusFilter: 'all', hideEliminated: false })}
            className="h-8 rounded-lg bg-[var(--xs-hover)] px-3 text-[12px] font-medium text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-active)]"
          >
            Show all
          </button>
        </div>
      ) : (
        <div
          className="grid items-start"
          style={{
            gridTemplateColumns: `repeat(${cols}, ${cardWidth}px)`,
            columnGap: COMPARE_GRID_GAP_X,
            rowGap: COMPARE_GRID_GAP_Y,
          }}
        >
          {visibleVariants.map((variant, idx) => {
            const avatarUrl =
              variant.overrides.avatarUrl !== undefined
                ? variant.overrides.avatarUrl
                : media.pfpUrl;
            const avT = resolveVariantMediaTransform(variant.overrides, 'avatar', media);
            const diagKey = avatarUrl
              ? `${avatarUrl}|${avT.zoom.toFixed(2)}|${avT.panX}|${avT.panY}`
              : '';
            return (
              <CompareVariantCard
                key={variant.id}
                variant={variant}
                variantIndex={idx}
                cardWidth={cardWidth}
                surfaceMode={compareState.surfaceMode}
                globalTheme={globalTheme}
                showSafeZones={showSafeZones}
                media={media}
                identity={identity}
                content={content}
                postState={postState}
                isSelected={selectedVariantIds.includes(variant.id)}
                isEditingLabel={editingLabelId === variant.id}
                isEditOpen={openEditVariantId === variant.id}
                diag={diagKey ? contrastCache[diagKey] : undefined}
                selectedVariantIds={selectedVariantIds}
                exportSurfaceRefs={exportSurfaceRefs}
                onStartEditLabel={setEditingLabelId}
                onStopEditLabel={handleStopEditLabel}
                onToggleEditPopover={handleToggleEditPopover}
                onSelectVariant={onSelectVariant}
                onUpdateVariant={onUpdateVariant}
                onDuplicateVariant={onDuplicateVariant}
                onDeleteVariant={onDeleteVariant}
                onUploadVariantMedia={onUploadVariantMedia}
                onApplyImagesToVariant={onApplyImagesToVariant}
                onClearVariantMediaSlot={onClearVariantMediaSlot}
                onResetVariantMediaSlot={onResetVariantMediaSlot}
                onUpdateVariantSlides={onUpdateVariantSlides}
                onVariantTransformStart={onVariantTransformStart}
                onVariantTransformEnd={onVariantTransformEnd}
                onUpdateVariantTransform={onUpdateVariantTransform}
                onResetVariantTransform={onResetVariantTransform}
                onResetVariantOverrides={onResetVariantOverrides}
                onApplyVariantToStudio={onApplyVariantToStudio}
                onExportSingleVariant={onExportSingleVariant}
                onNotify={onNotify}
                overlayDismissTick={overlayDismissTick}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
