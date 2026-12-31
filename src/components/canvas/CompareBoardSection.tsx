import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type MutableRefObject,
} from 'react';
import {
  AlertTriangle,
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
  ImagePlus,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Repeat2,
  Share,
  Star,
  Trash2,
  Trophy,
  X as XIcon,
} from 'lucide-react';
import type {
  CompareBoardState,
  ComparePostFormat,
  CompareSurfaceMode,
  CompareThemeOverride,
  CompareVariant,
  CompareVariantOverrides,
  CompareVariantStatus,
  MediaAssetState,
  PostStudioState,
  ProfileIdentity,
  SampleContent,
  XTheme,
} from '../../types';
import { mapCompareThemeToXTheme, X_PALETTES } from '../../types';
import { analyzeAvatarEdgeContrast, type EdgeDiagnostics } from '../../utils/contrastChecker';
import { GOOGLE_DRIVE_EXPORT_ENABLED } from '../../utils/googleDrive';
import {
  DesktopProfileScreen,
  HoverCardScreen,
  MobileProfileScreen,
  RichXText,
  VerifiedIcon,
  XAvatar,
} from '../xstage/XScreens';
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
    slot: 'avatar' | 'banner' | 'post',
    file: File
  ) => void;
  onPasteToCompare: () => void;
  onExportSingleVariant: (variant: CompareVariant) => void;
  onExportVariantsRow: (variants: CompareVariant[], label: string) => void;
  onSaveVariantsToDrive: (variants: CompareVariant[], label: string) => void;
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

const THEME_CYCLE: (CompareThemeOverride | undefined)[] = [
  undefined,
  'light',
  'dim',
  'lights-out',
];

function nextThemeOverride(current?: CompareThemeOverride): CompareThemeOverride | undefined {
  const idx = THEME_CYCLE.indexOf(current);
  return THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
}

function themePillLabel(override?: CompareThemeOverride): string {
  if (override === 'light') return 'L';
  if (override === 'dim') return 'D';
  if (override === 'lights-out') return 'B';
  return 'Sync';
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
  const resolvedMedia: MediaAssetState = {
    ...media,
    pfpUrl: o.avatarUrl ?? media.pfpUrl,
    pfpSample: o.avatarUrl ? 'custom' : media.pfpSample,
    bannerUrl: o.bannerUrl ?? media.bannerUrl,
    bannerIsCustom: o.bannerUrl ? true : media.bannerIsCustom,
    postImageUrl: o.postMediaUrls?.[0] ?? media.postImageUrl,
  };
  const resolvedIdentity: ProfileIdentity = {
    ...identity,
    displayName: o.displayName ?? identity.displayName,
    handle: o.handle ?? identity.handle,
    bio: o.bio ?? identity.bio,
    verified: o.badgeType ?? identity.verified,
  };
  const resolvedPostText = o.postText ?? (variant.formatType === 'long-post' ? postState.postText : content.tweetText);
  const resolvedContent: SampleContent = {
    ...content,
    tweetText: o.postText ?? content.tweetText,
  };
  const resolvedSlides =
    o.postMediaUrls && o.postMediaUrls.length > 0
      ? o.postMediaUrls
      : postState.carouselSlides.map((s) => s.url);

  const singleMediaUrl =
    o.postMediaUrls?.[0] ??
    postState.singleMedia.url ??
    media.postImageUrl ??
    postState.carouselSlides[0]?.url;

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
    articleCover: o.postMediaUrls?.[0] ?? postState.article.coverUrl,
    linkTitle: o.linkTitle ?? postState.linkCard.title,
    linkDomain: o.linkDomain ?? postState.linkCard.domain,
    linkImage: o.postMediaUrls?.[0] ?? postState.linkCard.imageUrl,
  };
}

function VariantFeedPostSurface({
  variant,
  ctx,
  postState,
  onUploadAvatar,
  onUploadMedia,
}: {
  variant: CompareVariant;
  ctx: ReturnType<typeof resolveVariantContext>;
  postState: PostStudioState;
  onUploadAvatar: () => void;
  onUploadMedia: () => void;
}) {
  const { theme, palette, media, identity, postText, slides, singleMediaUrl } = ctx;
  const format: ComparePostFormat = variant.formatType ?? 'single-media';
  const [slideIdx, setSlideIdx] = useState(0);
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
                onUploadMedia();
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
                  onUploadMedia();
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
                      setSlideIdx((p) => (p - 1 + slides.length) % slides.length);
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
                      setSlideIdx((p) => (p + 1) % slides.length);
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
                onUploadMedia();
              }}
              title="Click to replace cover"
              className="mt-2.5 block w-full overflow-hidden rounded-[16px] border text-left"
              style={{ borderColor: palette.border, backgroundColor: palette.bgSecondary }}
            >
              <div className="aspect-[16/9] w-full overflow-hidden">
                <img
                  src={ctx.articleCover}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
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
                onUploadMedia();
              }}
              title="Click to replace link image"
              className="mt-2.5 block w-full overflow-hidden rounded-[16px] border text-left"
              style={{ borderColor: palette.border }}
            >
              <div className="relative aspect-[1.91/1] w-full overflow-hidden">
                <img
                  src={ctx.linkImage}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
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
                <img
                  src={variant.overrides.postMediaUrls?.[0] ?? postState.quotePost.imageUrl ?? ''}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="mt-2 max-h-[200px] w-full rounded-[12px] object-cover"
                />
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
  const { palette, media, identity } = ctx;
  const sizes = [134, 64, 40, 32, 24];
  const isGold = identity.verified === 'gold';

  return (
    <div
      className="x-mockup-surface w-[340px] overflow-hidden border p-4"
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.text,
      }}
    >
      <div className="flex items-end justify-between gap-2">
        {sizes.map((sz) => (
          <button
            key={sz}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUploadAvatar();
            }}
            title="Click to replace avatar"
            className="flex flex-col items-center gap-1.5"
          >
            <XAvatar
              media={media}
              identity={identity}
              size={sz >= 134 ? 92 : sz}
            />
            <span
              className="text-[10px] font-medium tabular-nums"
              style={{ color: palette.muted }}
            >
              {sz}px
            </span>
          </button>
        ))}
      </div>

      {/* Surface swatches: Light / Dim / Dark */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {(
          [
            { key: 'light', label: 'Light', bg: '#FFFFFF', text: '#0F1419', border: '#EFF3F4' },
            { key: 'dim', label: 'Dim', bg: '#15202B', text: '#F7F9F9', border: '#38444D' },
            { key: 'dark', label: 'Dark', bg: '#000000', text: '#E7E9EA', border: '#2F3336' },
          ] as const
        ).map((s) => {
          const res = diag?.[s.key];
          const isLow = res?.status === 'low';
          return (
            <div
              key={s.key}
              className="flex flex-col items-center gap-1.5 rounded-[10px] border p-2.5"
              style={{ backgroundColor: s.bg, borderColor: s.border, color: s.text }}
            >
              <XAvatar
                media={media}
                identity={identity}
                size={36}
              />
              <span className="text-[11px] font-medium">{s.label}</span>
              <span
                className={`inline-flex items-center gap-0.5 text-[10px] tabular-nums ${
                  isLow ? 'text-amber-500' : 'text-emerald-500'
                }`}
              >
                {res ? (
                  <>
                    {isLow ? (
                      <AlertTriangle className="h-2.5 w-2.5" />
                    ) : (
                      <Check className="h-2.5 w-2.5" />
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
        <img
          src={media.bannerUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          style={{
            transform: `translate(${media.bannerPanX}%, ${media.bannerPanY}%) scale(${media.bannerZoom})`,
          }}
        />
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
            <img
              src={media.bannerUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              style={{
                transform: `translate(${media.bannerPanX}%, ${media.bannerPanY}%) scale(${Math.max(1.18, media.bannerZoom)})`,
              }}
            />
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
  onUpdateVariant,
  onDuplicateVariant,
  onDeleteVariant,
  onUploadVariantMedia,
  onPasteToCompare,
  onExportSingleVariant,
  onExportVariantsRow,
  onSaveVariantsToDrive,
}: CompareBoardSectionProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [contrastCache, setContrastCache] = useState<Record<string, EdgeDiagnostics>>({});
  const inFlightContrastRef = useRef<Set<string>>(new Set());
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const pendingUploadSlotRef = useRef<Record<string, 'avatar' | 'banner' | 'post'>>({});
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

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
  const cols = Math.max(2, Math.min(5, compareState.columns || 3));

  // Close Export dropdown on outside click
  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: PointerEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [exportOpen]);

  // Cached live avatar edge contrast analysis for pfp-matrix mode
  useEffect(() => {
    if (compareState.surfaceMode !== 'pfp-matrix') return;
    let active = true;
    for (const v of visibleVariants) {
      const avatarUrl = v.overrides.avatarUrl ?? media.pfpUrl;
      if (!avatarUrl || contrastCache[avatarUrl] || inFlightContrastRef.current.has(avatarUrl)) {
        continue;
      }
      inFlightContrastRef.current.add(avatarUrl);
      void analyzeAvatarEdgeContrast(avatarUrl).then((diag) => {
        inFlightContrastRef.current.delete(avatarUrl);
        if (!active) return;
        setContrastCache((prev) => (prev[avatarUrl] ? prev : { ...prev, [avatarUrl]: diag }));
      });
    }
    return () => {
      active = false;
    };
  }, [compareState.surfaceMode, contrastCache, media.pfpUrl, visibleVariants]);

  const triggerVariantUpload = (variantId: string, slot: 'avatar' | 'banner' | 'post') => {
    pendingUploadSlotRef.current[variantId] = slot;
    fileInputRefs.current[variantId]?.click();
  };

  return (
    <div
      data-canvas-bg="true"
      className="absolute rounded-[22px] border border-[#1C1C21] bg-[#0E0E11]"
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
        <span className="inline-flex h-6 items-center gap-2 rounded-full border border-[#222227] bg-[#111114]/90 px-2.5 text-[12px] font-medium text-[#E4E4E7] backdrop-blur-md">
          <span>Compare Board</span>
          <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
            {compareState.variants.length}
          </span>
        </span>
      </div>

      {/* Canvas-Anchored Toolbar */}
      <div
        data-export-ignore="true"
        data-canvas-hud="true"
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#222227] bg-[#111114]/90 px-2.5 py-2 backdrop-blur-md"
      >
        {/* Left: Surface Mode + Columns */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-[9px] border border-[#222227] bg-[#09090B] p-0.5">
            {SURFACE_OPTIONS.map((opt) => {
              const active = compareState.surfaceMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateConfig({ surfaceMode: opt.value })}
                  className={`h-7 rounded-[7px] px-2.5 text-[12px] font-medium transition-colors ${
                    active
                      ? 'bg-[#FAFAFA] text-[#09090B]'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center rounded-[9px] border border-[#222227] bg-[#09090B] p-0.5 font-mono text-[11px] tabular-nums">
            {[2, 3, 4, 5].map((c) => {
              const active = cols === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => onUpdateConfig({ columns: c })}
                  className={`h-7 w-7 rounded-[7px] font-medium transition-colors ${
                    active
                      ? 'bg-[#222227] text-[#FAFAFA]'
                      : 'text-[#71717A] hover:text-[#E4E4E7]'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Filters + Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center rounded-[9px] border border-[#222227] bg-[#09090B] p-0.5">
            {(
              [
                { value: 'all', label: 'All' },
                { value: 'shortlist', label: `Shortlist` },
                { value: 'winner', label: `Winners` },
              ] as const
            ).map((opt) => {
              const active = compareState.statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateConfig({ statusFilter: opt.value })}
                  className={`h-7 rounded-[7px] px-2.5 text-[12px] font-medium transition-colors ${
                    active
                      ? 'bg-[#222227] text-[#FAFAFA]'
                      : 'text-[#71717A] hover:text-[#E4E4E7]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onUpdateConfig({ hideEliminated: !compareState.hideEliminated })}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[9px] border px-2.5 text-[12px] font-medium transition-colors ${
              compareState.hideEliminated
                ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                : 'border-[#222227] bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            {compareState.hideEliminated ? (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span>Hide Out</span>
          </button>

          <button
            type="button"
            onClick={onPasteToCompare}
            className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-[#222227] bg-[#09090B] px-2.5 text-[12px] font-medium text-[#E4E4E7] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
          >
            <Clipboard className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Paste</span>
          </button>

          <button
            type="button"
            onClick={onAddVariant}
            className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-[#222227] bg-[#09090B] px-2.5 text-[12px] font-medium text-[#E4E4E7] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>Variant</span>
          </button>

          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-[#FAFAFA] px-3 text-[12px] font-medium text-[#09090B] transition-opacity hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>Export</span>
              <ChevronDown className="h-3 w-3" strokeWidth={1.8} />
            </button>

            {exportOpen && (
              <div className="absolute right-0 top-10 z-40 w-[212px] rounded-[12px] border border-[#222227] bg-[#111114]/95 p-1.5 shadow-2xl backdrop-blur-md">
                <button
                  type="button"
                  disabled={visibleVariants.length === 0}
                  onClick={() => {
                    setExportOpen(false);
                    onExportVariantsRow(visibleVariants, 'visible');
                  }}
                  className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 text-left text-[12px] font-medium text-[#E4E4E7] hover:bg-[#1C1C21] disabled:opacity-35"
                >
                  <span>Visible row PNG</span>
                  <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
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
                  className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 text-left text-[12px] font-medium text-[#E4E4E7] hover:bg-[#1C1C21] disabled:opacity-35"
                >
                  <span>Shortlist row PNG</span>
                  <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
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
                  className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 text-left text-[12px] font-medium text-emerald-400 hover:bg-[#1C1C21] disabled:opacity-35"
                >
                  <span>Winners row PNG</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {winnerVariants.length}
                  </span>
                </button>
                {GOOGLE_DRIVE_EXPORT_ENABLED && (
                  <>
                    <div className="my-1 h-px bg-[#1C1C21]" />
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
                      className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[12px] font-medium text-[#E4E4E7] hover:bg-[#1C1C21] disabled:opacity-35"
                    >
                      <HardDrive className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.6} />
                      <span>Save to Drive</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Empty Filter State */}
      {visibleVariants.length === 0 ? (
        <div
          data-export-ignore="true"
          className="flex h-[240px] flex-col items-center justify-center gap-3 rounded-[16px] border border-dashed border-[#242429] bg-[#0B0B0E]"
        >
          <span className="text-[13px] font-medium text-[#71717A]">No matching variants</span>
          <button
            type="button"
            onClick={() => onUpdateConfig({ statusFilter: 'all', hideEliminated: false })}
            className="h-8 rounded-[8px] border border-[#242429] bg-[#16161A] px-3 text-[12px] font-medium text-[#FAFAFA] hover:border-[#3F3F46]"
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
            const isSelected = selectedVariantIds.includes(variant.id);
            const isWinner = variant.status === 'winner';
            const isShortlist = variant.status === 'shortlist';
            const isEliminated = variant.status === 'eliminated';
            const ctx = resolveVariantContext(
              variant,
              globalTheme,
              media,
              identity,
              content,
              postState
            );
            const avatarUrl = variant.overrides.avatarUrl ?? media.pfpUrl;
            const diag = contrastCache[avatarUrl];

            return (
              <div
                key={variant.id}
                data-compare-variant={variant.id}
                className={`canvas-frame-shell group relative transition-opacity ${
                  isEliminated ? 'opacity-40 hover:opacity-80' : ''
                }`}
                style={{
                  width: cardWidth,
                  contentVisibility: 'auto',
                  containIntrinsicSize: 'auto 420px',
                }}
                onPointerDown={(e) => {
                  // Only stop canvas marquee drag when clicking on a card
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectVariant(variant.id, e.shiftKey);
                }}
              >
                {/* Variant Header Chrome (strictly excluded from PNG exports) */}
                <div
                  data-export-ignore="true"
                  className="mb-1.5 flex h-7 items-center justify-between gap-1.5 px-0.5"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-mono text-[11px] font-medium tabular-nums text-[#71717A]">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>

                    {editingLabelId === variant.id ? (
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
                          setEditingLabelId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.currentTarget.blur();
                          } else if (e.key === 'Escape') {
                            setEditingLabelId(null);
                          }
                        }}
                        className="h-5 w-28 rounded bg-[#1C1C21] px-1.5 text-[12px] font-medium text-[#FAFAFA] outline-none ring-1 ring-[#3B82F6]"
                      />
                    ) : (
                      <button
                        type="button"
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setEditingLabelId(variant.id);
                        }}
                        className="truncate text-left text-[12px] font-medium text-[#E4E4E7] hover:text-[#FAFAFA]"
                        title="Double-click to rename"
                      >
                        {variant.label}
                      </button>
                    )}

                    {/* Per-variant post format selector when in Feed mode */}
                    {compareState.surfaceMode === 'feed-post' && (
                      <select
                        value={variant.formatType ?? 'single-media'}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateVariant(
                            variant.id,
                            { formatType: e.target.value as ComparePostFormat },
                            true
                          )
                        }
                        aria-label="Variant post format"
                        className="h-5 rounded-[5px] border border-[#242429] bg-[#141418] px-1 text-[10px] font-medium text-[#A1A1AA] outline-none hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                      >
                        {FORMAT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value} className="bg-[#111114]">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}

                    {/* Theme override cycle */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateVariant(
                          variant.id,
                          {
                            overrides: {
                              themeOverride: nextThemeOverride(variant.overrides.themeOverride),
                            },
                          },
                          true
                        );
                      }}
                      title="Cycle variant theme (Sync / Light / Dim / Lights Out)"
                      className="inline-flex h-5 items-center rounded-[5px] border border-[#242429] bg-[#141418] px-1.5 font-mono text-[10px] font-medium text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                    >
                      {themePillLabel(variant.overrides.themeOverride)}
                    </button>
                  </div>

                  {/* Triage & quick actions */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateVariant(
                          variant.id,
                          { status: isShortlist ? 'active' : 'shortlist' },
                          true
                        );
                      }}
                      title="Shortlist"
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] transition-colors ${
                        isShortlist
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'text-[#71717A] hover:bg-[#1C1C21] hover:text-amber-300'
                      }`}
                    >
                      <Star className="h-3 w-3" strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateVariant(
                          variant.id,
                          { status: isWinner ? 'active' : 'winner' },
                          true
                        );
                      }}
                      title="Winner"
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] transition-colors ${
                        isWinner
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'text-[#71717A] hover:bg-[#1C1C21] hover:text-emerald-400'
                      }`}
                    >
                      <Trophy className="h-3 w-3" strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateVariant(
                          variant.id,
                          { status: isEliminated ? 'active' : 'eliminated' },
                          true
                        );
                      }}
                      title={isEliminated ? 'Restore' : 'Eliminate'}
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] transition-colors ${
                        isEliminated
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'text-[#71717A] hover:bg-[#1C1C21] hover:text-rose-400'
                      }`}
                    >
                      <XIcon className="h-3 w-3" strokeWidth={1.8} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerVariantUpload(
                          variant.id,
                          compareState.surfaceMode === 'banner-strip'
                            ? 'banner'
                            : compareState.surfaceMode === 'pfp-matrix'
                            ? 'avatar'
                            : 'post'
                        );
                      }}
                      title="Replace media"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#71717A] opacity-0 transition-opacity hover:bg-[#1C1C21] hover:text-[#FAFAFA] group-hover:opacity-100"
                    >
                      <ImagePlus className="h-3 w-3" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateVariant(variant.id);
                      }}
                      title="Duplicate"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#71717A] opacity-0 transition-opacity hover:bg-[#1C1C21] hover:text-[#FAFAFA] group-hover:opacity-100"
                    >
                      <Copy className="h-3 w-3" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onExportSingleVariant(variant);
                      }}
                      title="Export PNG"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#71717A] opacity-0 transition-opacity hover:bg-[#1C1C21] hover:text-[#FAFAFA] group-hover:opacity-100"
                    >
                      <Download className="h-3 w-3" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteVariant(variant.id);
                      }}
                      title="Delete"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#71717A] opacity-0 transition-opacity hover:bg-[#1C1C21] hover:text-rose-400 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3 w-3" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>

                {/* Hidden file input for per-variant slot upload */}
                <input
                  ref={(el) => {
                    fileInputRefs.current[variant.id] = el;
                  }}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
                  className="hidden"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const slot = pendingUploadSlotRef.current[variant.id] ?? 'post';
                      onUploadVariantMedia(variant.id, slot, f);
                    }
                    e.target.value = '';
                  }}
                />

                {/* Surface container with sibling ring overlay */}
                <div className="relative rounded-[14px]">
                  {/* Pure X Export Surface — zero editor chrome inside */}
                  <div
                    ref={(el) => {
                      exportSurfaceRefs.current[variant.id] = el;
                    }}
                    className="export-surface overflow-hidden rounded-[14px]"
                  >
                    {compareState.surfaceMode === 'feed-post' && (
                      <VariantFeedPostSurface
                        variant={variant}
                        ctx={ctx}
                        postState={postState}
                        onUploadAvatar={() => triggerVariantUpload(variant.id, 'avatar')}
                        onUploadMedia={() => triggerVariantUpload(variant.id, 'post')}
                      />
                    )}
                    {compareState.surfaceMode === 'desktop-profile' && (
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
                    {compareState.surfaceMode === 'mobile-profile' && (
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
                    {compareState.surfaceMode === 'hover-card' && (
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
                    {compareState.surfaceMode === 'pfp-matrix' && (
                      <VariantPfpMatrixSurface
                        ctx={ctx}
                        diag={diag}
                        onUploadAvatar={() => triggerVariantUpload(variant.id, 'avatar')}
                      />
                    )}
                    {compareState.surfaceMode === 'banner-strip' && (
                      <VariantBannerStripSurface
                        ctx={ctx}
                        showSafeZones={showSafeZones}
                        onUploadBanner={() => triggerVariantUpload(variant.id, 'banner')}
                      />
                    )}
                  </div>

                  {/* Sibling selection / status ring (never captured in exports) */}
                  {(isSelected || isWinner || isShortlist) && (
                    <div
                      data-export-ignore="true"
                      className={`pointer-events-none absolute -inset-[2px] rounded-[16px] ${
                        isSelected
                          ? 'ring-2 ring-[#3B82F6]'
                          : isWinner
                          ? 'ring-2 ring-emerald-500/80'
                          : 'ring-1 ring-amber-400/60'
                      }`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
