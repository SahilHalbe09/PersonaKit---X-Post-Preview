export type XTheme = 'light' | 'dim' | 'dark';
export type DeviceFilter = 'all' | 'desktop' | 'mobile';
export type ViewFilter = 'all' | 'profile' | 'feed' | 'micro';
export type VerifiedBadgeType = 'none' | 'blue' | 'gold' | 'grey';
export type AvatarSampleKey = 'default' | 'light' | 'dark' | 'photo';

export type ScreenId =
  | 'desktop-profile'
  | 'mobile-profile'
  | 'home-feed'
  | 'reply-thread'
  | 'direct-messages'
  | 'hover-card'
  | 'who-to-follow'
  | 'stress-test';

export interface MediaAssetState {
  // PFP
  pfpUrl: string;
  pfpName: string;
  pfpSample: AvatarSampleKey | 'custom';
  pfpWidth: number;
  pfpHeight: number;
  pfpZoom: number; // 1 to 2
  pfpPanX: number; // -50 to 50 %
  pfpPanY: number; // -50 to 50 %

  // Banner (3:1, 1500x500 recommended)
  bannerUrl: string;
  bannerName: string;
  bannerIsCustom: boolean;
  bannerWidth: number;
  bannerHeight: number;
  bannerZoom: number; // 1 to 2
  bannerPanX: number; // -50 to 50 %
  bannerPanY: number; // -50 to 50 %

  // Optional Feed Post Image
  postImageUrl: string | null;
  postImageName: string | null;
}

export interface ProfileIdentity {
  displayName: string;
  handle: string;
  verified: VerifiedBadgeType;
  bio: string;
  location: string;
  website: string;
  joinDate: string;
  following: string;
  followers: string;
}

export interface SampleContent {
  tweetText: string;
  tweetTime: string;
  replyText: string;
  dmMessage: string;
  dmReply: string;
}

export interface XPalette {
  bg: string;
  bgSecondary: string;
  border: string;
  text: string;
  muted: string;
  hover: string;
  buttonBg: string;
  buttonText: string;
  outlineBorder: string;
  bubbleIn: string;
  bubbleOut: string;
  shadow: string;
  xBlue: string;
  gold: string;
  grey: string;
}

export const X_PALETTES: Record<XTheme, XPalette> = {
  light: {
    bg: '#FFFFFF',
    bgSecondary: '#F7F9F9',
    border: '#EFF3F4',
    text: '#0F1419',
    muted: '#536471',
    hover: '#F7F9F9',
    buttonBg: '#0F1419',
    buttonText: '#FFFFFF',
    outlineBorder: '#CFD9DE',
    bubbleIn: '#EFF3F4',
    bubbleOut: '#1D9BF0',
    shadow: '0 8px 28px rgba(101, 119, 134, 0.2), 0 0 1px rgba(101, 119, 134, 0.25)',
    xBlue: '#1D9BF0',
    gold: '#E8B931',
    grey: '#829AAB',
  },
  dim: {
    bg: '#15202B',
    bgSecondary: '#1E2732',
    border: '#38444D',
    text: '#F7F9F9',
    muted: '#8B98A5',
    hover: '#1C2732',
    buttonBg: '#EFF3F4',
    buttonText: '#0F1419',
    outlineBorder: '#536471',
    bubbleIn: '#2F3336',
    bubbleOut: '#1D9BF0',
    shadow: '0 8px 28px rgba(0, 0, 0, 0.55), 0 0 1px rgba(136, 153, 166, 0.25)',
    xBlue: '#1D9BF0',
    gold: '#E8B931',
    grey: '#829AAB',
  },
  dark: {
    bg: '#000000',
    bgSecondary: '#16181C',
    border: '#2F3336',
    text: '#E7E9EA',
    muted: '#71767B',
    hover: '#080808',
    buttonBg: '#EFF3F4',
    buttonText: '#0F1419',
    outlineBorder: '#536471',
    bubbleIn: '#2F3336',
    bubbleOut: '#1D9BF0',
    shadow: '0 8px 28px rgba(255, 255, 255, 0.14), 0 0 1px rgba(255, 255, 255, 0.22)',
    xBlue: '#1D9BF0',
    gold: '#E8B931',
    grey: '#829AAB',
  },
};

export interface ScreenMeta {
  id: ScreenId;
  title: string;
  spec: string;
  device: 'desktop' | 'mobile' | 'both';
  category: 'profile' | 'feed' | 'micro';
  wide?: boolean;
}

export const SCREEN_REGISTRY: ScreenMeta[] = [
  {
    id: 'desktop-profile',
    title: 'Desktop Profile',
    spec: '134px · 3:1',
    device: 'desktop',
    category: 'profile',
    wide: true,
  },
  {
    id: 'mobile-profile',
    title: 'Mobile Profile',
    spec: '390px · iOS',
    device: 'mobile',
    category: 'profile',
  },
  {
    id: 'home-feed',
    title: 'Feed Post',
    spec: '40px',
    device: 'both',
    category: 'feed',
  },
  {
    id: 'reply-thread',
    title: 'Reply Thread',
    spec: '40px',
    device: 'both',
    category: 'feed',
  },
  {
    id: 'direct-messages',
    title: 'Direct Message',
    spec: '40 / 32px',
    device: 'both',
    category: 'micro',
  },
  {
    id: 'hover-card',
    title: 'Hover Card',
    spec: '64px',
    device: 'desktop',
    category: 'profile',
  },
  {
    id: 'who-to-follow',
    title: 'Follow & Repost',
    spec: '40 / 32px',
    device: 'desktop',
    category: 'micro',
  },
  {
    id: 'stress-test',
    title: 'Micro Scale',
    spec: '134 · 64 · 40 · 32 · 24px',
    device: 'both',
    category: 'micro',
    wide: true,
  },
];

export const DEFAULT_PROFILE_IDENTITY: ProfileIdentity = {
  displayName: 'Devon Park',
  handle: 'devonpark',
  verified: 'blue',
  bio: 'Designing dev tools & local-first interfaces at @fieldworkui. Notes on layout math, typography, and fast web apps → fieldwork.dev',
  location: 'Seattle, WA',
  website: 'fieldwork.dev',
  joinDate: 'Joined March 2019',
  following: '386',
  followers: '24.6K',
};

export const DEFAULT_SAMPLE_CONTENT: SampleContent = {
  tweetText:
    'Shipped a dark-mode mark last week and didn’t notice the outer edge vanished on Lights Out until a reply thread loaded.\n\nAlways check 24px and 32px across Light, Dim, and pure black before pushing assets live.',
  tweetTime: '2h',
  replyText:
    'Put the mark inside a 24px circle on pure black and check the mobile header crop. Fixes most launch mistakes in ten seconds.',
  dmMessage: 'Sent the revised 1500×500 header and 4:5 deck. Kept the wordmark centered for iOS.',
  dmReply: 'Just checked both frames — clean edge on mobile and desktop. Good to schedule.',
};

export const STORAGE_KEY = 'xstage_studio_v3';
export const POST_FORMAT_STORAGE_KEY = 'xstage_post_formats_v2';

export type StudioMode = 'profile' | 'post-formats';
export type InspectorTab = 'media' | 'profile' | 'copy';
export type PostFormatId = 'carousel' | 'single-media' | 'article' | 'link-quote';
export type CarouselMode = 'carousel-2026' | 'legacy-grid';
export type SingleMediaKind = 'image' | 'video';
export type PostLengthMode = 'standard' | 'long';
export type LiquidGlassMode = 'expanded' | 'compact';

export interface CarouselSlide {
  id: string;
  url: string;
  name: string;
  width: number;
  height: number;
}

export interface SingleMediaState {
  kind: SingleMediaKind;
  url: string;
  name: string;
  width: number;
  height: number;
  duration: string;
  muted: boolean;
}

export interface ArticleData {
  coverUrl: string;
  coverName: string;
  coverWidth: number;
  coverHeight: number;
  headline: string;
  subtitle: string;
  body: string;
  readTime: string;
}

export interface LinkCardData {
  enabled: boolean;
  imageUrl: string;
  imageName: string;
  domain: string;
  title: string;
  showHeadlineStrip: boolean;
}

export interface QuotePostData {
  enabled: boolean;
  authorName: string;
  authorHandle: string;
  verified: VerifiedBadgeType;
  time: string;
  text: string;
  avatarUrl: string;
  imageUrl: string | null;
  imageName: string | null;
}

export interface PostMetrics {
  replies: string;
  reposts: string;
  likes: string;
  views: string;
}

export interface PostStudioState {
  format: PostFormatId;
  postText: string;
  postTime: string;
  lengthMode: PostLengthMode;
  showMoreExpanded: boolean;
  carouselSlides: CarouselSlide[];
  carouselMode: CarouselMode;
  activeSlideIndex: number;
  singleMedia: SingleMediaState;
  article: ArticleData;
  articleReaderView: boolean;
  linkCard: LinkCardData;
  quotePost: QuotePostData;
  metrics: PostMetrics;
  liquidGlassEnabled: boolean;
  liquidGlassMode: LiquidGlassMode;
  mobileScrollOffset: number; // 0 to 100
}

export const DEFAULT_POST_TEXT_LONG =
  'Most launch graphics break on X for two boring reasons:\naspect ratios and translucent overlays.\n\nAudited 40 recent launches on Desktop and iOS 26.\nHere is what consistently gets clipped:\n\n• 16:9 carousel slides lose left/right margins on mobile\n• Bottom captions slip under the Liquid Glass pill bar\n• Dark avatars vanish against Lights Out at 24px\n\nFull crop guide → fieldwork.dev';

export const DEFAULT_POST_TEXT_SHORT =
  'Checking slide crops and edge contrast across Desktop and iOS before publishing.';

export const DEFAULT_POST_METRICS: PostMetrics = {
  replies: '38',
  reposts: '114',
  likes: '1.2K',
  views: '41.8K',
};

export interface PersistedXStageState {
  theme: XTheme;
  deviceFilter: DeviceFilter;
  viewFilter: ViewFilter;
  showSafeZones: boolean;
  identity: ProfileIdentity;
  content: SampleContent;
  pfpSample: AvatarSampleKey | 'custom';
  pfpZoom: number;
  pfpPanX: number;
  pfpPanY: number;
  bannerZoom: number;
  bannerPanX: number;
  bannerPanY: number;
  customPfpUrl?: string | null;
  customBannerUrl?: string | null;
  pfpWidth?: number;
  pfpHeight?: number;
  bannerWidth?: number;
  bannerHeight?: number;
}

export type CompareSurfaceMode =
  | 'feed-post'
  | 'desktop-profile'
  | 'mobile-profile'
  | 'hover-card'
  | 'pfp-matrix'
  | 'banner-strip';

export type ComparePostFormat =
  | 'single-media'
  | 'text-only'
  | 'long-post'
  | 'carousel'
  | 'article'
  | 'link-card'
  | 'quote-post';

export type CompareVariantStatus = 'active' | 'shortlist' | 'eliminated' | 'winner';

export type CompareThemeOverride = 'light' | 'dim' | 'lights-out';

export type CompareMediaSlot = 'avatar' | 'banner' | 'post' | 'articleCover' | 'linkImage';

export interface MediaTransform {
  zoom: number; // 1 to 2
  panX: number; // -45 to 45 % (avatar/post/article/link), -40 to 40 % (banner)
  panY: number; // -45 to 45 % (avatar/post/article/link), -40 to 40 % (banner)
}

export const DEFAULT_MEDIA_TRANSFORM: MediaTransform = {
  zoom: 1,
  panX: 0,
  panY: 0,
};

export interface CompareVariantOverrides {
  avatarUrl?: string;
  bannerUrl?: string;
  postMediaUrls?: string[];
  articleCoverUrl?: string;
  linkImageUrl?: string;
  avatarTransform?: MediaTransform;
  bannerTransform?: MediaTransform;
  postMediaTransforms?: Record<number, MediaTransform>;
  articleCoverTransform?: MediaTransform;
  linkImageTransform?: MediaTransform;
  displayName?: string;
  handle?: string;
  bio?: string;
  badgeType?: VerifiedBadgeType;
  postText?: string;
  articleTitle?: string;
  linkTitle?: string;
  linkDomain?: string;
  themeOverride?: CompareThemeOverride;
}

export interface CompareVariant {
  id: string;
  label: string;
  status: CompareVariantStatus;
  formatType?: ComparePostFormat;
  overrides: CompareVariantOverrides;
}

export interface CompareBoardState {
  surfaceMode: CompareSurfaceMode;
  columns: number;
  variants: CompareVariant[];
  statusFilter: 'all' | 'shortlist' | 'winner';
  hideEliminated: boolean;
}

export const COMPARE_BOARD_STORAGE_KEY = 'xstage_compare_board_v2';

export function mapCompareThemeToXTheme(
  override: CompareThemeOverride | undefined,
  globalTheme: XTheme
): XTheme {
  if (!override) return globalTheme;
  return override === 'lights-out' ? 'dark' : override;
}

export function isDefaultMediaTransform(t: MediaTransform | undefined): boolean {
  if (!t) return true;
  return Math.abs(t.zoom - 1) < 0.001 && t.panX === 0 && t.panY === 0;
}

export function cloneMediaTransform(t: MediaTransform | undefined): MediaTransform | undefined {
  if (!t) return undefined;
  return { zoom: t.zoom, panX: t.panX, panY: t.panY };
}

export function clonePostMediaTransforms(
  map: Record<number, MediaTransform> | undefined
): Record<number, MediaTransform> | undefined {
  if (!map) return undefined;
  const out: Record<number, MediaTransform> = {};
  for (const key of Object.keys(map)) {
    const idx = Number(key);
    const entry = map[idx];
    if (entry && Number.isFinite(idx)) {
      out[idx] = { zoom: entry.zoom, panX: entry.panX, panY: entry.panY };
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Resolves the effective MediaTransform for a Compare variant's slot (and optional slide index).
 * - If the variant has an explicit transform override, use it.
 * - If the variant uses its own custom image for that slot, start at neutral (100%, 0, 0).
 * - Otherwise inherit the global Studio transform (avatar/banner) or neutral defaults.
 */
export function resolveVariantMediaTransform(
  overrides: CompareVariantOverrides,
  slot: CompareMediaSlot,
  globalMedia: MediaAssetState,
  slideIndex = 0
): MediaTransform {
  if (slot === 'avatar') {
    if (overrides.avatarTransform) return overrides.avatarTransform;
    if (overrides.avatarUrl !== undefined) return DEFAULT_MEDIA_TRANSFORM;
    return {
      zoom: globalMedia.pfpZoom,
      panX: globalMedia.pfpPanX,
      panY: globalMedia.pfpPanY,
    };
  }
  if (slot === 'banner') {
    if (overrides.bannerTransform) return overrides.bannerTransform;
    if (overrides.bannerUrl !== undefined) return DEFAULT_MEDIA_TRANSFORM;
    return {
      zoom: globalMedia.bannerZoom,
      panX: globalMedia.bannerPanX,
      panY: globalMedia.bannerPanY,
    };
  }
  if (slot === 'articleCover') {
    return overrides.articleCoverTransform ?? DEFAULT_MEDIA_TRANSFORM;
  }
  if (slot === 'linkImage') {
    return overrides.linkImageTransform ?? DEFAULT_MEDIA_TRANSFORM;
  }
  return overrides.postMediaTransforms?.[slideIndex] ?? DEFAULT_MEDIA_TRANSFORM;
}

export function hasCustomTransformOverride(o: CompareVariantOverrides): boolean {
  if (o.avatarTransform && !isDefaultMediaTransform(o.avatarTransform)) return true;
  if (o.bannerTransform && !isDefaultMediaTransform(o.bannerTransform)) return true;
  if (o.articleCoverTransform && !isDefaultMediaTransform(o.articleCoverTransform)) return true;
  if (o.linkImageTransform && !isDefaultMediaTransform(o.linkImageTransform)) return true;
  if (o.postMediaTransforms) {
    return Object.values(o.postMediaTransforms).some((t) => !isDefaultMediaTransform(t));
  }
  return false;
}

export function remapPostMediaTransformsOnRemove(
  map: Record<number, MediaTransform> | undefined,
  removedIdx: number
): Record<number, MediaTransform> | undefined {
  if (!map) return undefined;
  const out: Record<number, MediaTransform> = {};
  for (const key of Object.keys(map)) {
    const idx = Number(key);
    const entry = map[idx];
    if (!entry || idx === removedIdx) continue;
    out[idx > removedIdx ? idx - 1 : idx] = { ...entry };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function remapPostMediaTransformsOnReorder(
  map: Record<number, MediaTransform> | undefined,
  fromIdx: number,
  toIdx: number,
  totalLength: number
): Record<number, MediaTransform> | undefined {
  if (!map || fromIdx === toIdx) return clonePostMediaTransforms(map);
  const order = Array.from({ length: totalLength }, (_, i) => i);
  const [moved] = order.splice(fromIdx, 1);
  if (moved === undefined) return clonePostMediaTransforms(map);
  order.splice(toIdx, 0, moved);
  const out: Record<number, MediaTransform> = {};
  order.forEach((oldIdx, newIdx) => {
    const entry = map[oldIdx];
    if (entry) {
      out[newIdx] = { ...entry };
    }
  });
  return Object.keys(out).length > 0 ? out : undefined;
}

export function cloneVariantOverrides(o: CompareVariantOverrides): CompareVariantOverrides {
  return {
    ...o,
    postMediaUrls: o.postMediaUrls ? [...o.postMediaUrls] : undefined,
    avatarTransform: cloneMediaTransform(o.avatarTransform),
    bannerTransform: cloneMediaTransform(o.bannerTransform),
    articleCoverTransform: cloneMediaTransform(o.articleCoverTransform),
    linkImageTransform: cloneMediaTransform(o.linkImageTransform),
    postMediaTransforms: clonePostMediaTransforms(o.postMediaTransforms),
  };
}
