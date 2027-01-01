/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ArticleData,
  AvatarSampleKey,
  CarouselSlide,
  CompareBoardState,
  CompareMediaSlot,
  ComparePostFormat,
  CompareVariant,
  CompareVariantOverrides,
  CompareVariantStatus,
  DeviceFilter,
  LinkCardData,
  MediaAssetState,
  MediaTransform,
  PersistedXStageState,
  PostMetrics,
  PostStudioState,
  ProfileIdentity,
  QuotePostData,
  SampleContent,
  StudioMode,
  ViewFilter,
  XTheme,
} from './types';
import {
  cloneVariantOverrides,
  COMPARE_BOARD_STORAGE_KEY,
  DEFAULT_MEDIA_TRANSFORM,
  DEFAULT_POST_METRICS,
  DEFAULT_POST_TEXT_LONG,
  DEFAULT_PROFILE_IDENTITY,
  DEFAULT_SAMPLE_CONTENT,
  POST_FORMAT_STORAGE_KEY,
  resolveVariantMediaTransform,
  STORAGE_KEY,
} from './types';
import {
  createImageBlobFromFile,
  type ExtractedClipboardImage,
} from './utils/clipboardImages';
import {
  DEFAULT_BANNER_URL,
  SAMPLE_ARTICLE_COVER_URL,
  SAMPLE_AVATAR_LIGHT_RING_URL,
  SAMPLE_AVATARS,
  SAMPLE_CAROUSEL_SLIDES,
  SAMPLE_LINK_CARD_URL,
  SAMPLE_QUOTE_AVATAR_URL,
  SAMPLE_SINGLE_MEDIA_URL,
} from './utils/sampleAssets';
import { analyzeAvatarEdgeContrast, type EdgeDiagnostics } from './utils/contrastChecker';
import { deleteIdbValue, loadIdbValue, saveIdbValue } from './utils/idbStorage';
import {
  getDefaultFramePositions,
  type CanvasFrameId,
  type Point,
} from './components/canvas/canvasLayout';
import { Toast } from './components/ui/Controls';
import { InfiniteCanvasStudio } from './components/canvas/InfiniteCanvasStudio';
import { LandingPage } from './components/xstage/LandingPage';
import {
  useStudioHistory,
  type StudioDocument,
  type TrackedPostState,
} from './hooks/useStudioHistory';
import { useAppTheme } from './hooks/useAppTheme';

const IDB_MEDIA_KEY = 'xstage_media_v2';
const IDB_POST_MEDIA_KEY = 'xstage_post_media_v2';
const CANVAS_LAYOUT_STORAGE_KEY = 'xstage_canvas_layout_v1';

interface PersistedPostMedia {
  carouselSlides?: CarouselSlide[];
  singleMedia?: PostStudioState['singleMedia'];
  articleCover?: { url: string; name: string; width: number; height: number };
  linkImage?: { url: string; name: string };
  quoteImage?: { url: string | null; name: string | null };
}

interface PersistedCanvasLayout {
  framePositions?: Partial<Record<CanvasFrameId, Point>>;
  frameThemeOverrides?: Partial<Record<CanvasFrameId, XTheme>>;
}

interface ToastState {
  message: string;
  undoable?: boolean;
}

type AppRoute = 'landing' | 'studio';

function parseLocation(): { route: AppRoute; mode: StudioMode } {
  if (typeof window === 'undefined') {
    return { route: 'landing', mode: 'profile' };
  }
  const { pathname, search } = window.location;
  if (pathname === '/studio' || pathname.startsWith('/studio/')) {
    const modeParam = new URLSearchParams(search).get('mode');
    return {
      route: 'studio',
      mode: modeParam === 'posts' ? 'post-formats' : 'profile',
    };
  }
  return { route: 'landing', mode: 'profile' };
}

function createDefaultArticle(): ArticleData {
  return {
    coverUrl: SAMPLE_ARTICLE_COVER_URL,
    coverName: 'fieldwork-article-cover-16x9.png',
    coverWidth: 1600,
    coverHeight: 900,
    headline: 'Designing for the 2026 X Feed: Carousels, Safe Zones & Contrast',
    subtitle:
      'Field notes from auditing 40 product launches across Desktop Web and iOS 26 Liquid Glass.',
    body:
      'X no longer renders visual posts inside a single rigid box. Carousels peek the next slide on the right edge, mobile profiles crop header banners aggressively on the top and bottom, and iOS 26 floats a translucent pill bar right over scrolling feeds.\n\nTwo ratios stay completely intact almost everywhere: 1:1 (1080×1080) and 4:5 (1080×1350). Wide 16:9 exports still work for single posts and article covers, but inside the mobile carousel they lose roughly 17% along both horizontal margins.\n\nAvatar contrast fails just as quietly. A dark charcoal mark looks sharp inside Figma and on Light mode, then melts into pure #000000 inside Lights Out reply threads at 24px. Testing an off-white perimeter ring takes seconds before shipping.\n\nBefore hitting publish, scrub the Liquid Glass slider over your bottom slide captions and check both 3:1 header edges with Safe Zones toggled on.',
    readTime: '4 min read',
  };
}

function createDefaultLinkCard(): LinkCardData {
  return {
    enabled: true,
    imageUrl: SAMPLE_LINK_CARD_URL,
    imageName: 'fieldwork-link-og-191x1.png',
    domain: 'fieldwork.dev',
    title: '2026 Aspect Ratios & Safe Zones — Fieldwork Spec',
    showHeadlineStrip: false,
  };
}

function createDefaultQuotePost(): QuotePostData {
  return {
    enabled: true,
    authorName: 'Fieldwork Notes',
    authorHandle: 'fieldworkui',
    verified: 'gold',
    time: '6h',
    text: 'Quick reminder before shipping launch decks: 16:9 gets trimmed along both edges inside the iOS carousel. Export slides at 1:1 or 4:5 to keep margins intact.',
    avatarUrl: SAMPLE_QUOTE_AVATAR_URL,
    imageUrl: null,
    imageName: null,
  };
}

function createDefaultTrackedPostState(): TrackedPostState {
  return {
    format: 'carousel',
    postText: DEFAULT_POST_TEXT_LONG,
    postTime: '2h',
    lengthMode: 'long',
    showMoreExpanded: false,
    carouselSlides: SAMPLE_CAROUSEL_SLIDES.map((s) => ({ ...s })),
    carouselMode: 'carousel-2026',
    activeSlideIndex: 0,
    singleMedia: {
      kind: 'image',
      url: SAMPLE_SINGLE_MEDIA_URL,
      name: 'fieldwork-desk-4x5.png',
      width: 1080,
      height: 1350,
      duration: '0:42',
      muted: true,
    },
    article: createDefaultArticle(),
    articleReaderView: false,
    linkCard: createDefaultLinkCard(),
    quotePost: createDefaultQuotePost(),
    metrics: { ...DEFAULT_POST_METRICS },
    liquidGlassEnabled: true,
    liquidGlassMode: 'expanded',
  };
}

function loadInitialPostStudio(): TrackedPostState {
  const defaults = createDefaultTrackedPostState();
  try {
    const raw = localStorage.getItem(POST_FORMAT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PostStudioState>;
    return {
      ...defaults,
      format: parsed.format ?? defaults.format,
      postText: parsed.postText ?? defaults.postText,
      postTime: parsed.postTime ?? defaults.postTime,
      lengthMode: parsed.lengthMode ?? defaults.lengthMode,
      carouselMode: parsed.carouselMode ?? defaults.carouselMode,
      articleReaderView: parsed.articleReaderView ?? defaults.articleReaderView,
      liquidGlassEnabled: parsed.liquidGlassEnabled ?? defaults.liquidGlassEnabled,
      liquidGlassMode: parsed.liquidGlassMode ?? defaults.liquidGlassMode,
      metrics: { ...defaults.metrics, ...(parsed.metrics ?? {}) },
      article: {
        ...defaults.article,
        ...(parsed.article ?? {}),
        coverUrl:
          parsed.article?.coverUrl &&
          parsed.article.coverUrl.length < 700_000 &&
          parsed.article.coverName !== '2026-field-guide-cover.svg' &&
          !parsed.article.coverUrl.includes('FIELD%20GUIDE')
            ? parsed.article.coverUrl
            : defaults.article.coverUrl,
        coverName:
          parsed.article?.coverName === '2026-field-guide-cover.svg'
            ? defaults.article.coverName
            : (parsed.article?.coverName ?? defaults.article.coverName),
      },
      linkCard: {
        ...defaults.linkCard,
        ...(parsed.linkCard ?? {}),
        imageUrl:
          parsed.linkCard?.imageUrl &&
          parsed.linkCard.imageUrl.length < 700_000 &&
          parsed.linkCard.imageName !== 'xstage-2026-spec-card.svg' &&
          !parsed.linkCard.imageUrl.includes('XStage%202026%20Spec')
            ? parsed.linkCard.imageUrl
            : defaults.linkCard.imageUrl,
        imageName:
          parsed.linkCard?.imageName === 'xstage-2026-spec-card.svg'
            ? defaults.linkCard.imageName
            : (parsed.linkCard?.imageName ?? defaults.linkCard.imageName),
      },
      quotePost: {
        ...defaults.quotePost,
        ...(parsed.quotePost ?? {}),
        avatarUrl: defaults.quotePost.avatarUrl,
      },
    };
  } catch {
    return defaults;
  }
}

function createDefaultMedia(): MediaAssetState {
  return {
    pfpUrl: SAMPLE_AVATARS.default.url,
    pfpName: 'fieldwork-mark-800.png',
    pfpSample: 'default',
    pfpWidth: SAMPLE_AVATARS.default.width,
    pfpHeight: SAMPLE_AVATARS.default.height,
    pfpZoom: 1,
    pfpPanX: 0,
    pfpPanY: 0,

    bannerUrl: DEFAULT_BANNER_URL,
    bannerName: 'fieldwork-banner-1500x500.png',
    bannerIsCustom: false,
    bannerWidth: 1500,
    bannerHeight: 500,
    bannerZoom: 1,
    bannerPanX: 0,
    bannerPanY: 0,

    postImageUrl: null,
    postImageName: null,
  };
}

function loadCanvasLayout(): PersistedCanvasLayout {
  try {
    const raw = localStorage.getItem(CANVAS_LAYOUT_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as PersistedCanvasLayout;
  } catch {
    return {};
  }
}

function loadInitialState() {
  const defaults = {
    theme: 'dark' as XTheme,
    deviceFilter: 'all' as DeviceFilter,
    viewFilter: 'all' as ViewFilter,
    showSafeZones: false,
    identity: DEFAULT_PROFILE_IDENTITY,
    content: DEFAULT_SAMPLE_CONTENT,
    media: createDefaultMedia(),
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedXStageState>;

    const rawSample = parsed.pfpSample ?? 'default';
    const sampleKey: AvatarSampleKey | 'custom' =
      rawSample === 'light' || rawSample === 'dark' ? 'default' : rawSample;
    const media = createDefaultMedia();

    if (sampleKey === 'custom' && parsed.customPfpUrl) {
      media.pfpUrl = parsed.customPfpUrl;
      media.pfpSample = 'custom';
      media.pfpName = 'uploaded-avatar';
      media.pfpWidth = parsed.pfpWidth ?? 800;
      media.pfpHeight = parsed.pfpHeight ?? 800;
    } else if (sampleKey !== 'custom' && SAMPLE_AVATARS[sampleKey]) {
      media.pfpUrl = SAMPLE_AVATARS[sampleKey].url;
      media.pfpSample = sampleKey;
      media.pfpName = sampleKey === 'default' ? 'fieldwork-mark-800.png' : `fieldwork-${sampleKey}-800.png`;
      media.pfpWidth = SAMPLE_AVATARS[sampleKey].width;
      media.pfpHeight = SAMPLE_AVATARS[sampleKey].height;
    }

    if (parsed.customBannerUrl) {
      media.bannerUrl = parsed.customBannerUrl;
      media.bannerIsCustom = true;
      media.bannerName = 'uploaded-banner';
      media.bannerWidth = parsed.bannerWidth ?? 1500;
      media.bannerHeight = parsed.bannerHeight ?? 500;
    }

    media.pfpZoom = parsed.pfpZoom ?? 1;
    media.pfpPanX = parsed.pfpPanX ?? 0;
    media.pfpPanY = parsed.pfpPanY ?? 0;
    media.bannerZoom = parsed.bannerZoom ?? 1;
    media.bannerPanX = parsed.bannerPanX ?? 0;
    media.bannerPanY = parsed.bannerPanY ?? 0;

    return {
      theme: parsed.theme ?? defaults.theme,
      deviceFilter: parsed.deviceFilter ?? defaults.deviceFilter,
      viewFilter: parsed.viewFilter ?? defaults.viewFilter,
      showSafeZones: parsed.showSafeZones ?? defaults.showSafeZones,
      identity: { ...DEFAULT_PROFILE_IDENTITY, ...(parsed.identity ?? {}) },
      content: { ...DEFAULT_SAMPLE_CONTENT, ...(parsed.content ?? {}) },
      media,
    };
  } catch {
    return defaults;
  }
}

function makeVariantId(prefix = 'var'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createDefaultCompareState(): CompareBoardState {
  return {
    surfaceMode: 'feed-post',
    columns: 2,
    statusFilter: 'all',
    hideEliminated: false,
    variants: [
      {
        id: 'var-starter-dark-edge',
        label: 'Dark Edge · Lights Out',
        status: 'active',
        formatType: 'single-media',
        overrides: {
          themeOverride: 'lights-out',
          avatarUrl: SAMPLE_AVATARS.default.url,
          postMediaUrls: [SAMPLE_SINGLE_MEDIA_URL],
          postText:
            'Dark outer edge on pure black (#000000). Check how the mark melts into Lights Out at 24px and 40px.',
        },
      },
      {
        id: 'var-starter-light-ring',
        label: 'Light Ring · Lights Out',
        status: 'shortlist',
        formatType: 'single-media',
        overrides: {
          themeOverride: 'lights-out',
          avatarUrl: SAMPLE_AVATAR_LIGHT_RING_URL,
          postMediaUrls: [SAMPLE_SINGLE_MEDIA_URL],
          postText:
            'Light perimeter ring (#E8EBEF) holds a clean silhouette on Lights Out and Dim while keeping the mark centered.',
        },
      },
      {
        id: 'var-starter-hook-a',
        label: 'Hook A · Specific',
        status: 'active',
        formatType: 'text-only',
        overrides: {
          themeOverride: 'dim',
          postText:
            'Audited 40 launch decks on iOS 26. Most 16:9 carousel slides lost 17% on both sides before anyone swiped.',
        },
      },
      {
        id: 'var-starter-hook-b',
        label: 'Hook B · Generic',
        status: 'eliminated',
        formatType: 'text-only',
        overrides: {
          themeOverride: 'light',
          postText:
            'We put together a few quick design tips about social media images. Check out our website to learn more.',
        },
      },
    ],
  };
}

function stripBlobUrlsFromVariant(variant: CompareVariant): CompareVariant {
  const o = variant.overrides;
  const avatarWasBlob = Boolean(o.avatarUrl?.startsWith('blob:'));
  const bannerWasBlob = Boolean(o.bannerUrl?.startsWith('blob:'));
  const articleWasBlob = Boolean(o.articleCoverUrl?.startsWith('blob:'));
  const linkWasBlob = Boolean(o.linkImageUrl?.startsWith('blob:'));
  const hasPostBlob = Boolean(o.postMediaUrls?.some((u) => u.startsWith('blob:')));
  const cleanPostMedia = o.postMediaUrls?.filter((u) => !u.startsWith('blob:'));

  const overrides: CompareVariantOverrides = cloneVariantOverrides(o);
  if (avatarWasBlob) {
    delete overrides.avatarUrl;
    delete overrides.avatarTransform;
  }
  if (bannerWasBlob) {
    delete overrides.bannerUrl;
    delete overrides.bannerTransform;
  }
  if (articleWasBlob) {
    delete overrides.articleCoverUrl;
    delete overrides.articleCoverTransform;
  }
  if (linkWasBlob) {
    delete overrides.linkImageUrl;
    delete overrides.linkImageTransform;
  }
  if (hasPostBlob) {
    if (cleanPostMedia && cleanPostMedia.length > 0) {
      overrides.postMediaUrls = cleanPostMedia;
      delete overrides.postMediaTransforms;
    } else {
      delete overrides.postMediaUrls;
      delete overrides.postMediaTransforms;
    }
  }
  return { ...variant, overrides };
}

function loadInitialCompareState(): CompareBoardState {
  const defaults = createDefaultCompareState();
  try {
    const raw = localStorage.getItem(COMPARE_BOARD_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CompareBoardState>;
    const variants =
      Array.isArray(parsed.variants) && parsed.variants.length > 0
        ? parsed.variants.map(stripBlobUrlsFromVariant)
        : defaults.variants;
    return {
      surfaceMode: parsed.surfaceMode ?? defaults.surfaceMode,
      columns:
        typeof parsed.columns === 'number'
          ? Math.max(2, Math.min(5, parsed.columns))
          : defaults.columns,
      statusFilter: parsed.statusFilter ?? defaults.statusFilter,
      hideEliminated: Boolean(parsed.hideEliminated),
      variants,
    };
  } catch {
    return defaults;
  }
}

function createInitialDocument(
  initialState: ReturnType<typeof loadInitialState>,
  initialPost: TrackedPostState,
  initialCompare: CompareBoardState
): StudioDocument {
  const layout = loadCanvasLayout();
  return {
    media: initialState.media,
    identity: initialState.identity,
    content: initialState.content,
    postState: initialPost,
    framePositions: {
      ...getDefaultFramePositions(),
      ...(layout.framePositions ?? {}),
    },
    frameThemeOverrides: layout.frameThemeOverrides ?? {},
    compareMode: 'A',
    compareState: initialCompare,
  };
}

function createDefaultDocument(): StudioDocument {
  return {
    media: createDefaultMedia(),
    identity: DEFAULT_PROFILE_IDENTITY,
    content: DEFAULT_SAMPLE_CONTENT,
    postState: createDefaultTrackedPostState(),
    framePositions: getDefaultFramePositions(),
    frameThemeOverrides: {},
    compareMode: 'A',
    compareState: createDefaultCompareState(),
  };
}

function readImageDimensions(file: File): Promise<{ url: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const img = new Image();
      img.onload = () =>
        resolve({ url, width: img.naturalWidth || 800, height: img.naturalHeight || 800 });
      img.onerror = () => reject(new Error('Failed to parse image'));
      img.src = url;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function identityPatchLabel(patch: Partial<ProfileIdentity>): string {
  const keys = Object.keys(patch) as (keyof ProfileIdentity)[];
  if (keys.length === 1) {
    const map: Record<keyof ProfileIdentity, string> = {
      displayName: 'Edit Display Name',
      handle: 'Edit Handle',
      verified: 'Change Verification Badge',
      bio: 'Edit Bio',
      location: 'Edit Location',
      website: 'Edit Website',
      joinDate: 'Edit Joined Date',
      following: 'Edit Following Count',
      followers: 'Edit Followers Count',
    };
    return map[keys[0]] ?? 'Edit Profile';
  }
  return 'Edit Profile';
}

function contentPatchLabel(patch: Partial<SampleContent>): string {
  const keys = Object.keys(patch) as (keyof SampleContent)[];
  if (keys.length === 1) {
    const map: Record<keyof SampleContent, string> = {
      tweetText: 'Edit Feed Post',
      tweetTime: 'Edit Post Time',
      replyText: 'Edit Reply',
      dmMessage: 'Edit DM Message',
      dmReply: 'Edit DM Reply',
    };
    return map[keys[0]] ?? 'Edit Content';
  }
  return 'Edit Content';
}

function framePositionsEqual(
  a: Record<CanvasFrameId, Point>,
  b: Record<CanvasFrameId, Point>
): boolean {
  const keys = Object.keys(a) as CanvasFrameId[];
  for (const k of keys) {
    if (!b[k] || a[k].x !== b[k].x || a[k].y !== b[k].y) return false;
  }
  return true;
}

const INITIAL_DIAGNOSTICS: EdgeDiagnostics = {
  light: { ratio: 1.1, status: 'low', label: 'Analyzing' },
  dim: { ratio: 12, status: 'high', label: 'High Contrast' },
  dark: { ratio: 18, status: 'high', label: 'High Contrast' },
  edgeHex: '#CFD9DE',
  edgeLuminance: 0.72,
  analyzed: false,
};

export default function App() {
  const initialRouteRef = useRef(parseLocation());
  const initialRef = useRef(loadInitialState());
  const initialPostRef = useRef(loadInitialPostStudio());
  const initialCompareRef = useRef(loadInitialCompareState());
  const defaultMedia = useMemo(() => createDefaultMedia(), []);
  const initialDoc = useMemo(
    () =>
      createInitialDocument(
        initialRef.current,
        initialPostRef.current,
        initialCompareRef.current
      ),
    []
  );

  // Non-tracked UI / inspection / routing states (never pollute Undo stack)
  const [route, setRoute] = useState<AppRoute>(initialRouteRef.current.route);
  const [studioMode, setStudioMode] = useState<StudioMode>(initialRouteRef.current.mode);
  const [theme, setTheme] = useState<XTheme>(initialRef.current.theme);
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>(initialRef.current.deviceFilter);
  const [viewFilter, setViewFilter] = useState<ViewFilter>(initialRef.current.viewFilter);
  const [showSafeZones, setShowSafeZones] = useState<boolean>(initialRef.current.showSafeZones);
  const [mobileScrollOffset, setMobileScrollOffset] = useState<number>(0);
  const { appThemePref, resolvedAppTheme, setAppTheme, toggleAppTheme } = useAppTheme();

  // Unified Figma-grade Undo / Redo history (max depth 50, lifted above routing)
  const history = useStudioHistory(initialDoc);
  const {
    media,
    identity,
    content,
    postState: trackedPostState,
    framePositions,
    frameThemeOverrides,
    compareMode,
    compareState,
  } = history.present;

  const fullPostState: PostStudioState = useMemo(
    () => ({ ...trackedPostState, mobileScrollOffset }),
    [trackedPostState, mobileScrollOffset]
  );

  const [diagnostics, setDiagnostics] = useState<EdgeDiagnostics>(INITIAL_DIAGNOSTICS);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [idbHydrated, setIdbHydrated] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const didEditMediaRef = useRef(false);
  const didEditPostMediaRef = useRef(false);
  const mediaSliderActiveRef = useRef(false);
  const variantSliderActiveRef = useRef(false);

  const notify = useCallback((msg: string) => {
    setToast({ message: msg, undoable: false });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const notifyUndoable = useCallback((msg: string) => {
    setToast({ message: msg, undoable: true });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const handleUndo = useCallback(() => {
    const res = history.undo();
    if (!res) return false;
    dismissToast();
    return true;
  }, [dismissToast, history]);

  const handleRedo = useCallback(() => {
    const res = history.redo();
    if (!res) return false;
    dismissToast();
    return true;
  }, [dismissToast, history]);

  const navigate = useCallback((path: '/' | '/studio' | '/studio?mode=posts') => {
    if (window.location.pathname + window.location.search !== path) {
      window.history.pushState({}, '', path);
    }
    const next = parseLocation();
    setRoute(next.route);
    if (next.route === 'studio') {
      setStudioMode(next.mode);
    }
    window.scrollTo({ top: 0 });
  }, []);

  const handleStudioModeSync = useCallback((nextMode: StudioMode) => {
    setStudioMode(nextMode);
    const targetPath = nextMode === 'post-formats' ? '/studio?mode=posts' : '/studio';
    if (window.location.pathname + window.location.search !== targetPath) {
      window.history.replaceState({}, '', targetPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = parseLocation();
      setRoute(next.route);
      if (next.route === 'studio') {
        setStudioMode(next.mode);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Live offscreen HTML5 Canvas edge & contrast luminance checker (reflects transformed crop)
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      analyzeAvatarEdgeContrast(media.pfpUrl, {
        zoom: media.pfpZoom,
        panX: media.pfpPanX,
        panY: media.pfpPanY,
      }).then((res) => {
        if (active) setDiagnostics(res);
      });
    }, 80);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [media.pfpUrl, media.pfpZoom, media.pfpPanX, media.pfpPanY]);

  // Hydrate full-resolution uploaded images from IndexedDB silently (no Undo pollution)
  useEffect(() => {
    let active = true;
    Promise.all([
      loadIdbValue<MediaAssetState>(IDB_MEDIA_KEY),
      loadIdbValue<PersistedPostMedia>(IDB_POST_MEDIA_KEY),
    ]).then(([savedMedia, savedPostMedia]) => {
      if (!active) return;
      if ((savedMedia && !didEditMediaRef.current) || (savedPostMedia && !didEditPostMediaRef.current)) {
        history.replacePresent((prev) => ({
          ...prev,
          media:
            savedMedia && !didEditMediaRef.current
              ? {
                  ...prev.media,
                  pfpUrl: savedMedia.pfpUrl || prev.media.pfpUrl,
                  pfpName: savedMedia.pfpName || prev.media.pfpName,
                  pfpSample: savedMedia.pfpSample ?? prev.media.pfpSample,
                  pfpWidth: savedMedia.pfpWidth || prev.media.pfpWidth,
                  pfpHeight: savedMedia.pfpHeight || prev.media.pfpHeight,
                  pfpZoom: savedMedia.pfpZoom ?? prev.media.pfpZoom,
                  pfpPanX: savedMedia.pfpPanX ?? prev.media.pfpPanX,
                  pfpPanY: savedMedia.pfpPanY ?? prev.media.pfpPanY,
                  bannerUrl: savedMedia.bannerUrl || prev.media.bannerUrl,
                  bannerName: savedMedia.bannerName || prev.media.bannerName,
                  bannerIsCustom: savedMedia.bannerIsCustom ?? prev.media.bannerIsCustom,
                  bannerWidth: savedMedia.bannerWidth || prev.media.bannerWidth,
                  bannerHeight: savedMedia.bannerHeight || prev.media.bannerHeight,
                  bannerZoom: savedMedia.bannerZoom ?? prev.media.bannerZoom,
                  bannerPanX: savedMedia.bannerPanX ?? prev.media.bannerPanX,
                  bannerPanY: savedMedia.bannerPanY ?? prev.media.bannerPanY,
                  postImageUrl: savedMedia.postImageUrl ?? prev.media.postImageUrl,
                  postImageName: savedMedia.postImageName ?? prev.media.postImageName,
                }
              : prev.media,
          postState:
            savedPostMedia && !didEditPostMediaRef.current
              ? {
                  ...prev.postState,
                  carouselSlides:
                    savedPostMedia.carouselSlides && savedPostMedia.carouselSlides.length >= 2
                      ? savedPostMedia.carouselSlides
                      : prev.postState.carouselSlides,
                  singleMedia: savedPostMedia.singleMedia ?? prev.postState.singleMedia,
                  article: savedPostMedia.articleCover
                    ? {
                        ...prev.postState.article,
                        coverUrl: savedPostMedia.articleCover.url,
                        coverName: savedPostMedia.articleCover.name,
                        coverWidth: savedPostMedia.articleCover.width,
                        coverHeight: savedPostMedia.articleCover.height,
                      }
                    : prev.postState.article,
                  linkCard: savedPostMedia.linkImage
                    ? {
                        ...prev.postState.linkCard,
                        imageUrl: savedPostMedia.linkImage.url,
                        imageName: savedPostMedia.linkImage.name,
                      }
                    : prev.postState.linkCard,
                  quotePost: savedPostMedia.quoteImage
                    ? {
                        ...prev.postState.quotePost,
                        imageUrl: savedPostMedia.quoteImage.url,
                        imageName: savedPostMedia.quoteImage.name,
                      }
                    : prev.postState.quotePost,
                }
              : prev.postState,
        }));
      }
      setIdbHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [history.replacePresent]);

  // Persist full-resolution media assets in IndexedDB
  useEffect(() => {
    if (!idbHydrated) return;
    void saveIdbValue<MediaAssetState>(IDB_MEDIA_KEY, media);
  }, [idbHydrated, media]);

  useEffect(() => {
    if (!idbHydrated) return;
    void saveIdbValue<PersistedPostMedia>(IDB_POST_MEDIA_KEY, {
      carouselSlides: trackedPostState.carouselSlides,
      singleMedia: trackedPostState.singleMedia,
      articleCover: {
        url: trackedPostState.article.coverUrl,
        name: trackedPostState.article.coverName,
        width: trackedPostState.article.coverWidth,
        height: trackedPostState.article.coverHeight,
      },
      linkImage: {
        url: trackedPostState.linkCard.imageUrl,
        name: trackedPostState.linkCard.imageName,
      },
      quoteImage: {
        url: trackedPostState.quotePost.imageUrl,
        name: trackedPostState.quotePost.imageName,
      },
    });
  }, [
    idbHydrated,
    trackedPostState.carouselSlides,
    trackedPostState.singleMedia,
    trackedPostState.article.coverUrl,
    trackedPostState.article.coverName,
    trackedPostState.article.coverWidth,
    trackedPostState.article.coverHeight,
    trackedPostState.linkCard.imageUrl,
    trackedPostState.linkCard.imageName,
    trackedPostState.quotePost.imageUrl,
    trackedPostState.quotePost.imageName,
  ]);

  // Persist canvas frame layout & per-frame theme overrides in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        CANVAS_LAYOUT_STORAGE_KEY,
        JSON.stringify({ framePositions, frameThemeOverrides })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [framePositions, frameThemeOverrides]);

  // Persist Compare Board metadata (strip transient blob: URLs which live in session memory)
  useEffect(() => {
    try {
      const safe: CompareBoardState = {
        ...compareState,
        variants: compareState.variants.map(stripBlobUrlsFromVariant),
      };
      localStorage.setItem(COMPARE_BOARD_STORAGE_KEY, JSON.stringify(safe));
    } catch {
      // Ignore storage quota errors
    }
  }, [compareState]);

  // Persist text fields, preferences, and reasonably sized images to localStorage
  useEffect(() => {
    try {
      const payload: PersistedXStageState = {
        theme,
        deviceFilter,
        viewFilter,
        showSafeZones,
        identity,
        content,
        pfpSample: media.pfpSample,
        pfpZoom: media.pfpZoom,
        pfpPanX: media.pfpPanX,
        pfpPanY: media.pfpPanY,
        bannerZoom: media.bannerZoom,
        bannerPanX: media.bannerPanX,
        bannerPanY: media.bannerPanY,
        customPfpUrl:
          media.pfpSample === 'custom' && media.pfpUrl.length < 300_000
            ? media.pfpUrl
            : null,
        customBannerUrl:
          media.bannerIsCustom && media.bannerUrl.length < 300_000
            ? media.bannerUrl
            : null,
        pfpWidth: media.pfpWidth,
        pfpHeight: media.pfpHeight,
        bannerWidth: media.bannerWidth,
        bannerHeight: media.bannerHeight,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Gracefully skip oversized image storage quota errors
    }
  }, [theme, deviceFilter, viewFilter, showSafeZones, identity, content, media]);

  // Persist 2026 Post Format Studio text & preferences (full images live in IndexedDB)
  useEffect(() => {
    try {
      const { carouselSlides: _slides, singleMedia: _single, ...persistable } = trackedPostState;
      const safePersistable = {
        ...persistable,
        article: {
          ...persistable.article,
          coverUrl:
            persistable.article.coverUrl.length < 300_000 ? persistable.article.coverUrl : '',
        },
        linkCard: {
          ...persistable.linkCard,
          imageUrl:
            persistable.linkCard.imageUrl.length < 300_000 ? persistable.linkCard.imageUrl : '',
        },
        quotePost: {
          ...persistable.quotePost,
          imageUrl:
            persistable.quotePost.imageUrl && persistable.quotePost.imageUrl.length < 300_000
              ? persistable.quotePost.imageUrl
              : null,
        },
      };
      localStorage.setItem(POST_FORMAT_STORAGE_KEY, JSON.stringify(safePersistable));
    } catch {
      // Ignore quota errors
    }
  }, [trackedPostState]);

  // --- Tracked Studio Mutation Handlers ---

  const handleMediaSliderStart = useCallback(
    (label: string) => {
      mediaSliderActiveRef.current = true;
      history.beginTransaction(label);
    },
    [history.beginTransaction]
  );

  const handleMediaSliderEnd = useCallback(() => {
    if (!mediaSliderActiveRef.current) return;
    mediaSliderActiveRef.current = false;
    history.endTransaction((before, after) => {
      const bm = before.media;
      const am = after.media;
      return (
        bm.pfpZoom === am.pfpZoom &&
        bm.pfpPanX === am.pfpPanX &&
        bm.pfpPanY === am.pfpPanY &&
        bm.bannerZoom === am.bannerZoom &&
        bm.bannerPanX === am.bannerPanX &&
        bm.bannerPanY === am.bannerPanY
      );
    });
  }, [history.endTransaction]);

  const updateMedia = useCallback(
    (patch: Partial<MediaAssetState>) => {
      didEditMediaRef.current = true;
      if (mediaSliderActiveRef.current) {
        history.previewTransaction(
          (prev) => ({ ...prev, media: { ...prev.media, ...patch } }),
          'Adjust Image Framing'
        );
        return;
      }
      history.commit('Adjust Image Framing', (prev) => ({
        ...prev,
        media: { ...prev.media, ...patch },
      }));
    },
    [history.commit, history.previewTransaction]
  );

  const updateIdentity = useCallback(
    (patch: Partial<ProfileIdentity>) => {
      const isDiscrete = Object.keys(patch).length === 1 && 'verified' in patch;
      const label = identityPatchLabel(patch);
      if (isDiscrete) {
        history.commit(label, (prev) => ({
          ...prev,
          identity: { ...prev.identity, ...patch },
        }));
      } else {
        history.recordDebounced(label, (prev) => ({
          ...prev,
          identity: { ...prev.identity, ...patch },
        }));
      }
    },
    [history.commit, history.recordDebounced]
  );

  const updateContent = useCallback(
    (patch: Partial<SampleContent>) => {
      history.recordDebounced(contentPatchLabel(patch), (prev) => ({
        ...prev,
        content: { ...prev.content, ...patch },
      }));
    },
    [history.recordDebounced]
  );

  const updatePostState = useCallback(
    (patch: Partial<PostStudioState>) => {
      if ('mobileScrollOffset' in patch && typeof patch.mobileScrollOffset === 'number') {
        setMobileScrollOffset(patch.mobileScrollOffset);
      }
      const { mobileScrollOffset: _scroll, ...trackedPatch } = patch;
      if (Object.keys(trackedPatch).length === 0) return;

      const isTextEdit =
        Object.keys(trackedPatch).length === 1 &&
        ('postText' in trackedPatch || 'postTime' in trackedPatch);

      if (isTextEdit) {
        const label = 'postTime' in trackedPatch ? 'Edit Post Time' : 'Edit Post Copy';
        history.recordDebounced(label, (prev) => ({
          ...prev,
          postState: { ...prev.postState, ...trackedPatch },
        }));
        return;
      }

      let label = 'Update Post';
      if ('carouselMode' in trackedPatch) {
        label =
          trackedPatch.carouselMode === 'legacy-grid'
            ? 'Switch to Legacy Grid'
            : 'Switch to 2026 Carousel';
      } else if ('format' in trackedPatch) {
        label = 'Switch Post Format';
      } else if ('lengthMode' in trackedPatch) {
        label = 'Change Post Length';
      } else if ('liquidGlassEnabled' in trackedPatch || 'liquidGlassMode' in trackedPatch) {
        label = 'Update Liquid Glass Bar';
      } else if ('articleReaderView' in trackedPatch) {
        label = 'Toggle Article View';
      } else if ('activeSlideIndex' in trackedPatch) {
        // Pure slide browsing shouldn't pollute Undo history
        history.replacePresent((prev) => ({
          ...prev,
          postState: { ...prev.postState, ...trackedPatch },
        }));
        return;
      }

      history.commit(label, (prev) => ({
        ...prev,
        postState: { ...prev.postState, ...trackedPatch },
      }));
    },
    [history.commit, history.recordDebounced, history.replacePresent]
  );

  const updateArticle = useCallback(
    (patch: Partial<ArticleData>) => {
      if ('coverUrl' in patch) didEditPostMediaRef.current = true;
      history.recordDebounced('Edit Article', (prev) => ({
        ...prev,
        postState: {
          ...prev.postState,
          article: { ...prev.postState.article, ...patch },
        },
      }));
    },
    [history.recordDebounced]
  );

  const updateLinkCard = useCallback(
    (patch: Partial<LinkCardData>) => {
      if ('imageUrl' in patch) didEditPostMediaRef.current = true;
      const isToggle =
        Object.keys(patch).length === 1 &&
        ('enabled' in patch || 'showHeadlineStrip' in patch);
      if (isToggle) {
        history.commit('Toggle Link Card', (prev) => ({
          ...prev,
          postState: {
            ...prev.postState,
            linkCard: { ...prev.postState.linkCard, ...patch },
          },
        }));
      } else {
        history.recordDebounced('Edit Link Card', (prev) => ({
          ...prev,
          postState: {
            ...prev.postState,
            linkCard: { ...prev.postState.linkCard, ...patch },
          },
        }));
      }
    },
    [history.commit, history.recordDebounced]
  );

  const updateQuotePost = useCallback(
    (patch: Partial<QuotePostData>) => {
      if ('imageUrl' in patch) didEditPostMediaRef.current = true;
      const isToggle =
        Object.keys(patch).length === 1 &&
        ('enabled' in patch || 'verified' in patch);
      if (isToggle) {
        history.commit('Update Quote Post', (prev) => ({
          ...prev,
          postState: {
            ...prev.postState,
            quotePost: { ...prev.postState.quotePost, ...patch },
          },
        }));
      } else {
        history.recordDebounced('Edit Quote Post', (prev) => ({
          ...prev,
          postState: {
            ...prev.postState,
            quotePost: { ...prev.postState.quotePost, ...patch },
          },
        }));
      }
    },
    [history.commit, history.recordDebounced]
  );

  const updatePostMetrics = useCallback(
    (patch: Partial<PostMetrics>) => {
      history.recordDebounced('Edit Post Metrics', (prev) => ({
        ...prev,
        postState: {
          ...prev.postState,
          metrics: { ...prev.postState.metrics, ...patch },
        },
      }));
    },
    [history.recordDebounced]
  );

  // Frame layout & theme overrides (wired to canvas transactions & discrete commits)
  const handleFrameDragStart = useCallback(
    (label: string) => {
      history.beginTransaction(label);
    },
    [history.beginTransaction]
  );

  const handleFrameDragMove = useCallback(
    (updates: Partial<Record<CanvasFrameId, Point>>) => {
      history.previewTransaction((prev) => ({
        ...prev,
        framePositions: { ...prev.framePositions, ...updates },
      }));
    },
    [history.previewTransaction]
  );

  const handleFrameDragEnd = useCallback(() => {
    history.endTransaction((before, after) =>
      framePositionsEqual(before.framePositions, after.framePositions)
    );
  }, [history.endTransaction]);

  const handleSetFrameThemeOverride = useCallback(
    (frameIds: CanvasFrameId[], label: string, nextTheme: XTheme | undefined) => {
      if (frameIds.length === 0) return;
      history.commit(label, (prev) => {
        let changed = false;
        const nextOverrides = { ...prev.frameThemeOverrides };
        for (const id of frameIds) {
          if (nextOverrides[id] !== nextTheme) {
            nextOverrides[id] = nextTheme;
            changed = true;
          }
        }
        if (!changed) return prev;
        return {
          ...prev,
          frameThemeOverrides: nextOverrides,
        };
      });
    },
    [history.commit]
  );

  const handleCompareModeChange = useCallback(
    (mode: 'A' | 'B') => {
      history.commit(`Switch Variant ${mode}`, (prev) =>
        prev.compareMode === mode ? prev : { ...prev, compareMode: mode }
      );
    },
    [history.commit]
  );

  const handleTidyLayout = useCallback(() => {
    const defaults = getDefaultFramePositions();
    if (framePositionsEqual(framePositions, defaults)) {
      notify('Layout already tidy');
      return;
    }
    history.commit('Tidy Layout', (prev) => ({
      ...prev,
      framePositions: defaults,
    }));
    notifyUndoable('Layout tidied');
  }, [framePositions, history.commit, notify, notifyUndoable]);

  const handleAddCarouselFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (list.length === 0) return;
      const remaining = Math.max(0, 20 - trackedPostState.carouselSlides.length);
      if (remaining === 0) {
        notify('Maximum 20 carousel slides reached');
        return;
      }
      const chosen = list.slice(0, remaining);
      try {
        const loaded: CarouselSlide[] = await Promise.all(
          chosen.map(async (file, idx) => {
            const { url, width, height } = await readImageDimensions(file);
            return {
              id: `slide-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              url,
              name: file.name,
              width,
              height,
            };
          })
        );
        didEditPostMediaRef.current = true;
        history.commit(
          loaded.length > 1 ? `Add ${loaded.length} Carousel Slides` : 'Add Carousel Slide',
          (prev) => ({
            ...prev,
            postState: {
              ...prev.postState,
              carouselSlides: [...prev.postState.carouselSlides, ...loaded],
              activeSlideIndex: prev.postState.carouselSlides.length,
            },
          })
        );
        notify(`Added ${loaded.length} slide${loaded.length > 1 ? 's' : ''} to carousel`);
      } catch {
        notify('Could not read one or more slide images');
      }
    },
    [history.commit, notify, trackedPostState.carouselSlides.length]
  );

  const handleReplaceCarouselSlide = useCallback(
    async (index: number, file: File) => {
      try {
        const { url, width, height } = await readImageDimensions(file);
        didEditPostMediaRef.current = true;
        history.commit(`Replace Slide ${index + 1}`, (prev) => {
          const next = [...prev.postState.carouselSlides];
          if (!next[index]) return prev;
          next[index] = { ...next[index], url, name: file.name, width, height };
          return {
            ...prev,
            postState: { ...prev.postState, carouselSlides: next },
          };
        });
        notify(`Slide ${String(index + 1).padStart(2, '0')} replaced`);
      } catch {
        notify('Could not read replacement slide image');
      }
    },
    [history.commit, notify]
  );

  const handleDeleteCarouselSlide = useCallback(
    (index: number) => {
      didEditPostMediaRef.current = true;
      history.commit(`Delete Slide ${index + 1}`, (prev) => {
        if (prev.postState.carouselSlides.length <= 2) return prev;
        const next = prev.postState.carouselSlides.filter((_, idx) => idx !== index);
        return {
          ...prev,
          postState: {
            ...prev.postState,
            carouselSlides: next,
            activeSlideIndex: Math.min(prev.postState.activeSlideIndex, next.length - 1),
          },
        };
      });
      notifyUndoable('Slide removed');
    },
    [history.commit, notifyUndoable]
  );

  const handleReorderCarouselSlides = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      didEditPostMediaRef.current = true;
      history.commit('Reorder Carousel Slides', (prev) => {
        const next = [...prev.postState.carouselSlides];
        const [moved] = next.splice(fromIndex, 1);
        if (!moved) return prev;
        next.splice(toIndex, 0, moved);
        return {
          ...prev,
          postState: {
            ...prev.postState,
            carouselSlides: next,
            activeSlideIndex: toIndex,
          },
        };
      });
    },
    [history.commit]
  );

  const handleUploadSingleMedia = useCallback(
    async (file: File) => {
      try {
        const { url, width, height } = await readImageDimensions(file);
        didEditPostMediaRef.current = true;
        history.commit('Upload Post Media', (prev) => ({
          ...prev,
          postState: {
            ...prev.postState,
            singleMedia: { ...prev.postState.singleMedia, url, name: file.name, width, height },
          },
        }));
        notify('Single media image updated');
      } catch {
        notify('Could not read media image');
      }
    },
    [history.commit, notify]
  );

  const handleUploadArticleCover = useCallback(
    async (file: File) => {
      try {
        const { url, width, height } = await readImageDimensions(file);
        didEditPostMediaRef.current = true;
        history.commit('Upload Article Cover', (prev) => ({
          ...prev,
          postState: {
            ...prev.postState,
            article: {
              ...prev.postState.article,
              coverUrl: url,
              coverName: file.name,
              coverWidth: width,
              coverHeight: height,
            },
          },
        }));
        notify('Article cover updated');
      } catch {
        notify('Could not read cover image');
      }
    },
    [history.commit, notify]
  );

  const handleUploadLinkImage = useCallback(
    async (file: File) => {
      try {
        const { url } = await readImageDimensions(file);
        didEditPostMediaRef.current = true;
        history.commit('Upload Link Card Image', (prev) => ({
          ...prev,
          postState: {
            ...prev.postState,
            linkCard: {
              ...prev.postState.linkCard,
              imageUrl: url,
              imageName: file.name,
            },
          },
        }));
        notify('Link card image updated');
      } catch {
        notify('Could not read link card image');
      }
    },
    [history.commit, notify]
  );

  const handleUploadQuoteImage = useCallback(
    async (file: File) => {
      try {
        const { url } = await readImageDimensions(file);
        didEditPostMediaRef.current = true;
        history.commit('Upload Quote Thumbnail', (prev) => ({
          ...prev,
          postState: {
            ...prev.postState,
            quotePost: {
              ...prev.postState.quotePost,
              imageUrl: url,
              imageName: file.name,
            },
          },
        }));
        notify('Quote thumbnail updated');
      } catch {
        notify('Could not read quote thumbnail');
      }
    },
    [history.commit, notify]
  );

  const handleUploadPfp = useCallback(
    async (file: File) => {
      try {
        const { url, width, height } = await readImageDimensions(file);
        didEditMediaRef.current = true;
        history.commit('Upload Avatar', (prev) => ({
          ...prev,
          media: {
            ...prev.media,
            pfpUrl: url,
            pfpName: file.name,
            pfpSample: 'custom',
            pfpWidth: width,
            pfpHeight: height,
            pfpZoom: 1,
            pfpPanX: 0,
            pfpPanY: 0,
          },
        }));
        notify('Avatar synced across canvas');
      } catch {
        notify('Could not read uploaded avatar image');
      }
    },
    [history.commit, notify]
  );

  const handleUploadBanner = useCallback(
    async (file: File) => {
      try {
        const { url, width, height } = await readImageDimensions(file);
        didEditMediaRef.current = true;
        history.commit('Upload Banner', (prev) => ({
          ...prev,
          media: {
            ...prev.media,
            bannerUrl: url,
            bannerName: file.name,
            bannerIsCustom: true,
            bannerWidth: width,
            bannerHeight: height,
            bannerZoom: 1,
            bannerPanX: 0,
            bannerPanY: 0,
          },
        }));
        notify('Banner updated live');
      } catch {
        notify('Could not read uploaded banner image');
      }
    },
    [history.commit, notify]
  );

  const handleUploadPostImage = useCallback(
    async (file: File) => {
      try {
        const { url } = await readImageDimensions(file);
        didEditMediaRef.current = true;
        history.commit('Upload Feed Image', (prev) => ({
          ...prev,
          media: {
            ...prev.media,
            postImageUrl: url,
            postImageName: file.name,
          },
        }));
        notify('Attached to feed post');
      } catch {
        notify('Could not read attachment image');
      }
    },
    [history.commit, notify]
  );

  const handleSelectSampleAvatar = useCallback(
    (key: AvatarSampleKey) => {
      const sample = SAMPLE_AVATARS[key];
      didEditMediaRef.current = true;
      history.commit('Switch Sample Avatar', (prev) => ({
        ...prev,
        media: {
          ...prev.media,
          pfpUrl: sample.url,
          pfpName: `sample-${key}.svg`,
          pfpSample: key,
          pfpWidth: sample.width,
          pfpHeight: sample.height,
          pfpZoom: 1,
          pfpPanX: 0,
          pfpPanY: 0,
        },
      }));
    },
    [history.commit]
  );

  const handleRevertPfp = useCallback(() => {
    const sample = SAMPLE_AVATARS.default;
    didEditMediaRef.current = true;
    history.commit('Reset Avatar', (prev) => ({
      ...prev,
      media: {
        ...prev.media,
        pfpUrl: sample.url,
        pfpName: 'fieldwork-mark-800.png',
        pfpSample: 'default',
        pfpWidth: sample.width,
        pfpHeight: sample.height,
        pfpZoom: 1,
        pfpPanX: 0,
        pfpPanY: 0,
      },
    }));
    notifyUndoable('Avatar reset');
  }, [history.commit, notifyUndoable]);

  const handleRevertBanner = useCallback(() => {
    didEditMediaRef.current = true;
    history.commit('Reset Banner', (prev) => ({
      ...prev,
      media: {
        ...prev.media,
        bannerUrl: DEFAULT_BANNER_URL,
        bannerName: 'fieldwork-banner-1500x500.png',
        bannerIsCustom: false,
        bannerWidth: 1500,
        bannerHeight: 500,
        bannerZoom: 1,
        bannerPanX: 0,
        bannerPanY: 0,
      },
    }));
    notifyUndoable('Banner reset');
  }, [history.commit, notifyUndoable]);

  const handleRemovePostImage = useCallback(() => {
    didEditMediaRef.current = true;
    history.commit('Remove Feed Image', (prev) => ({
      ...prev,
      media: {
        ...prev.media,
        postImageUrl: null,
        postImageName: null,
      },
    }));
    notifyUndoable('Feed image removed');
  }, [history.commit, notifyUndoable]);

  const handleResetIdentity = useCallback(() => {
    history.commit('Reset Profile Identity', (prev) => ({
      ...prev,
      identity: DEFAULT_PROFILE_IDENTITY,
    }));
    notifyUndoable('Profile identity reset');
  }, [history.commit, notifyUndoable]);

  const handleResetContent = useCallback(() => {
    history.commit('Reset Sample Content', (prev) => ({
      ...prev,
      content: DEFAULT_SAMPLE_CONTENT,
    }));
    notifyUndoable('Sample content reset');
  }, [history.commit, notifyUndoable]);

  // --- Compare Board Handlers (all undoable) ---

  const updateCompareConfig = useCallback(
    (patch: Partial<CompareBoardState>) => {
      const label =
        'surfaceMode' in patch
          ? 'Change Compare Surface'
          : 'columns' in patch
          ? 'Change Compare Columns'
          : 'statusFilter' in patch
          ? 'Filter Compare Variants'
          : 'hideEliminated' in patch
          ? 'Toggle Eliminated Variants'
          : 'Update Compare Board';
      history.commit(label, (prev) => ({
        ...prev,
        compareState: { ...prev.compareState, ...patch },
      }));
    },
    [history.commit]
  );

  const addCompareVariant = useCallback(() => {
    history.commit('Add Compare Variant', (prev) => {
      const nextNum = prev.compareState.variants.length + 1;
      const newVar: CompareVariant = {
        id: makeVariantId(),
        label: `Variant ${String(nextNum).padStart(2, '0')}`,
        status: 'active',
        formatType: 'single-media',
        overrides: {},
      };
      return {
        ...prev,
        compareState: {
          ...prev.compareState,
          variants: [...prev.compareState.variants, newVar],
        },
      };
    });
    notify('Variant added');
  }, [history.commit, notify]);

  const updateCompareVariant = useCallback(
    (
      variantId: string,
      patch: {
        label?: string;
        status?: CompareVariantStatus;
        formatType?: ComparePostFormat;
        overrides?: Partial<CompareVariantOverrides>;
      },
      discrete = true
    ) => {
      const updater = (prev: StudioDocument): StudioDocument => ({
        ...prev,
        compareState: {
          ...prev.compareState,
          variants: prev.compareState.variants.map((v) =>
            v.id !== variantId
              ? v
              : {
                  ...v,
                  ...(patch.label !== undefined ? { label: patch.label } : {}),
                  ...(patch.status !== undefined ? { status: patch.status } : {}),
                  ...(patch.formatType !== undefined ? { formatType: patch.formatType } : {}),
                  ...(patch.overrides
                    ? {
                        overrides: {
                          ...v.overrides,
                          ...patch.overrides,
                          ...(patch.overrides.postMediaUrls !== undefined
                            ? { postMediaUrls: [...patch.overrides.postMediaUrls] }
                            : {}),
                        },
                      }
                    : {}),
                }
          ),
        },
      });
      const label = patch.status
        ? `Mark Variant ${patch.status}`
        : patch.formatType
        ? 'Change Variant Format'
        : patch.label
        ? 'Rename Variant'
        : patch.overrides && 'themeOverride' in patch.overrides
        ? 'Change Variant Theme'
        : 'Update Variant';
      if (discrete) {
        history.commit(label, updater);
      } else {
        history.recordDebounced(label, updater);
      }
    },
    [history.commit, history.recordDebounced]
  );

  const duplicateCompareVariant = useCallback(
    (variantId: string) => {
      history.commit('Duplicate Variant', (prev) => {
        const idx = prev.compareState.variants.findIndex((v) => v.id === variantId);
        if (idx === -1) return prev;
        const src = prev.compareState.variants[idx];
        const copy: CompareVariant = {
          ...src,
          id: makeVariantId(),
          label: `${src.label} Copy`,
          status: 'active',
          overrides: cloneVariantOverrides(src.overrides),
        };
        const next = [...prev.compareState.variants];
        next.splice(idx + 1, 0, copy);
        return {
          ...prev,
          compareState: { ...prev.compareState, variants: next },
        };
      });
    },
    [history.commit]
  );

  const deleteCompareVariant = useCallback(
    (variantId: string) => {
      history.commit('Delete Variant', (prev) => ({
        ...prev,
        compareState: {
          ...prev.compareState,
          variants: prev.compareState.variants.filter((v) => v.id !== variantId),
        },
      }));
      notifyUndoable('Variant removed');
    },
    [history.commit, notifyUndoable]
  );

  const clearEliminatedVariants = useCallback(() => {
    history.commit('Clear Eliminated Variants', (prev) => ({
      ...prev,
      compareState: {
        ...prev.compareState,
        variants: prev.compareState.variants.filter((v) => v.status !== 'eliminated'),
      },
    }));
    notifyUndoable('Cleared eliminated variants');
  }, [history.commit, notifyUndoable]);

  const resetCompareBoard = useCallback(() => {
    history.commit('Reset Compare Board', (prev) => ({
      ...prev,
      compareState: createDefaultCompareState(),
    }));
    notifyUndoable('Compare board reset');
  }, [history.commit, notifyUndoable]);

  const spawnThemeMatrix = useCallback(() => {
    history.commit('Add Theme Matrix', (prev) => {
      const additions: CompareVariant[] = [
        {
          id: makeVariantId('tm'),
          label: 'Light',
          status: 'active',
          formatType: 'single-media',
          overrides: { themeOverride: 'light' },
        },
        {
          id: makeVariantId('tm'),
          label: 'Dim',
          status: 'active',
          formatType: 'single-media',
          overrides: { themeOverride: 'dim' },
        },
        {
          id: makeVariantId('tm'),
          label: 'Lights Out',
          status: 'active',
          formatType: 'single-media',
          overrides: { themeOverride: 'lights-out' },
        },
      ];
      return {
        ...prev,
        compareState: {
          ...prev.compareState,
          variants: [...prev.compareState.variants, ...additions],
        },
      };
    });
    notify('Added Light, Dim & Lights Out');
  }, [history.commit, notify]);

  const spawnFormatMatrix = useCallback(() => {
    const formats: { fmt: ComparePostFormat; label: string }[] = [
      { fmt: 'single-media', label: 'Single' },
      { fmt: 'text-only', label: 'Text Only' },
      { fmt: 'long-post', label: 'Long Post' },
      { fmt: 'carousel', label: 'Carousel' },
      { fmt: 'article', label: 'Article' },
      { fmt: 'link-card', label: 'Link Card' },
      { fmt: 'quote-post', label: 'Quote' },
    ];
    history.commit('Add Format Matrix', (prev) => ({
      ...prev,
      compareState: {
        ...prev.compareState,
        surfaceMode: 'feed-post',
        variants: [
          ...prev.compareState.variants,
          ...formats.map((item) => ({
            id: makeVariantId('fm'),
            label: item.label,
            status: 'active' as const,
            formatType: item.fmt,
            overrides: {},
          })),
        ],
      },
    }));
    notify('Added 7 post format variants');
  }, [history.commit, notify]);

  const splitBulkCopyToVariants = useCallback(
    (slot: 'postText' | 'bio' | 'displayName', rawText: string) => {
      const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return;
      history.commit(`Add ${lines.length} Copy Variants`, (prev) => ({
        ...prev,
        compareState: {
          ...prev.compareState,
          surfaceMode:
            slot === 'postText'
              ? 'feed-post'
              : prev.compareState.surfaceMode === 'feed-post'
              ? 'desktop-profile'
              : prev.compareState.surfaceMode,
          variants: [
            ...prev.compareState.variants,
            ...lines.map((line, i) => ({
              id: makeVariantId('cp'),
              label: `Copy ${String(prev.compareState.variants.length + i + 1).padStart(2, '0')}`,
              status: 'active' as const,
              formatType: slot === 'postText' ? ('text-only' as const) : ('single-media' as const),
              overrides: { [slot]: line },
            })),
          ],
        },
      }));
      notify(`Created ${lines.length} variant${lines.length > 1 ? 's' : ''}`);
    },
    [history.commit, notify]
  );

  const createVariantsFromImages = useCallback(
    (images: ExtractedClipboardImage[]) => {
      if (images.length === 0) return;
      history.commit(
        images.length > 1 ? `Add ${images.length} Image Variants` : 'Add Image Variant',
        (prev) => {
          const mode = prev.compareState.surfaceMode;
          const startIdx = prev.compareState.variants.length;
          const created: CompareVariant[] = images.map((img, i) => {
            const overrides: CompareVariantOverrides =
              mode === 'pfp-matrix'
                ? { avatarUrl: img.url }
                : mode === 'banner-strip'
                ? { bannerUrl: img.url }
                : { postMediaUrls: [img.url] };
            return {
              id: makeVariantId('img'),
              label: `Paste ${String(startIdx + i + 1).padStart(2, '0')}`,
              status: 'active',
              formatType: mode === 'feed-post' ? 'single-media' : undefined,
              overrides,
            };
          });
          return {
            ...prev,
            compareState: {
              ...prev.compareState,
              variants: [...prev.compareState.variants, ...created],
            },
          };
        }
      );
      notify(
        images.length > 1
          ? `Added ${images.length} variants to Compare`
          : 'Added variant to Compare'
      );
    },
    [history.commit, notify]
  );

  const applyImagesToVariant = useCallback(
    (
      variantIdOrIds: string | string[],
      images: ExtractedClipboardImage[],
      explicitSlot?: CompareMediaSlot
    ) => {
      if (images.length === 0) return;
      const targetIds = Array.isArray(variantIdOrIds) ? variantIdOrIds : [variantIdOrIds];
      if (targetIds.length === 0) return;
      const idSet = new Set(targetIds);

      history.commit(
        targetIds.length > 1
          ? `Update ${targetIds.length} Variants Media`
          : 'Update Variant Media',
        (prev) => {
          const mode = prev.compareState.surfaceMode;
          return {
            ...prev,
            compareState: {
              ...prev.compareState,
              variants: prev.compareState.variants.map((v) => {
                if (!idSet.has(v.id)) return v;
                const slot: CompareMediaSlot =
                  explicitSlot ??
                  (mode === 'pfp-matrix' || mode === 'hover-card'
                    ? 'avatar'
                    : mode === 'banner-strip'
                    ? 'banner'
                    : mode === 'feed-post' && v.formatType === 'article'
                    ? 'articleCover'
                    : mode === 'feed-post' && v.formatType === 'link-card'
                    ? 'linkImage'
                    : 'post');
                if (slot === 'avatar') {
                  return {
                    ...v,
                    overrides: {
                      ...v.overrides,
                      avatarUrl: images[0].url,
                      avatarTransform: { ...DEFAULT_MEDIA_TRANSFORM },
                    },
                  };
                }
                if (slot === 'banner') {
                  return {
                    ...v,
                    overrides: {
                      ...v.overrides,
                      bannerUrl: images[0].url,
                      bannerTransform: { ...DEFAULT_MEDIA_TRANSFORM },
                    },
                  };
                }
                if (slot === 'articleCover') {
                  return {
                    ...v,
                    overrides: {
                      ...v.overrides,
                      articleCoverUrl: images[0].url,
                      articleCoverTransform: { ...DEFAULT_MEDIA_TRANSFORM },
                    },
                  };
                }
                if (slot === 'linkImage') {
                  return {
                    ...v,
                    overrides: {
                      ...v.overrides,
                      linkImageUrl: images[0].url,
                      linkImageTransform: { ...DEFAULT_MEDIA_TRANSFORM },
                    },
                  };
                }
                const nextOverrides: CompareVariantOverrides = {
                  ...v.overrides,
                  postMediaUrls: images.map((img) => img.url),
                };
                delete nextOverrides.postMediaTransforms;
                return { ...v, overrides: nextOverrides };
              }),
            },
          };
        }
      );
      notify(
        targetIds.length > 1
          ? `Updated ${targetIds.length} variants`
          : 'Variant media updated'
      );
    },
    [history.commit, notify]
  );

  const handleUploadVariantMedia = useCallback(
    async (
      variantId: string,
      slot: CompareMediaSlot,
      file: File,
      targetVariantIds?: string[]
    ) => {
      try {
        const img = await createImageBlobFromFile(file);
        const ids =
          targetVariantIds && targetVariantIds.length > 0 ? targetVariantIds : [variantId];
        const idSet = new Set(ids);
        history.commit(
          ids.length > 1 ? `Update ${ids.length} Variants Media` : 'Update Variant Media',
          (prev) => ({
            ...prev,
            compareState: {
              ...prev.compareState,
              variants: prev.compareState.variants.map((v) => {
                if (!idSet.has(v.id)) return v;
                if (slot === 'avatar') {
                  return {
                    ...v,
                    overrides: {
                      ...v.overrides,
                      avatarUrl: img.url,
                      avatarTransform: { ...DEFAULT_MEDIA_TRANSFORM },
                    },
                  };
                }
                if (slot === 'banner') {
                  return {
                    ...v,
                    overrides: {
                      ...v.overrides,
                      bannerUrl: img.url,
                      bannerTransform: { ...DEFAULT_MEDIA_TRANSFORM },
                    },
                  };
                }
                if (slot === 'articleCover') {
                  return {
                    ...v,
                    overrides: {
                      ...v.overrides,
                      articleCoverUrl: img.url,
                      articleCoverTransform: { ...DEFAULT_MEDIA_TRANSFORM },
                    },
                  };
                }
                if (slot === 'linkImage') {
                  return {
                    ...v,
                    overrides: {
                      ...v.overrides,
                      linkImageUrl: img.url,
                      linkImageTransform: { ...DEFAULT_MEDIA_TRANSFORM },
                    },
                  };
                }
                const nextOverrides: CompareVariantOverrides = {
                  ...v.overrides,
                  postMediaUrls: [img.url],
                };
                delete nextOverrides.postMediaTransforms;
                return { ...v, overrides: nextOverrides };
              }),
            },
          })
        );
        notify(ids.length > 1 ? `Updated ${ids.length} variants` : 'Variant updated');
      } catch {
        notify('Could not read variant image');
      }
    },
    [history.commit, notify]
  );

  const clearCompareVariantSlot = useCallback(
    (variantId: string, slot: CompareMediaSlot) => {
      history.commit('Clear Variant Media', (prev) => ({
        ...prev,
        compareState: {
          ...prev.compareState,
          variants: prev.compareState.variants.map((v) => {
            if (v.id !== variantId) return v;
            const nextOverrides: CompareVariantOverrides = { ...v.overrides };
            if (slot === 'avatar') {
              nextOverrides.avatarUrl = '';
              delete nextOverrides.avatarTransform;
            } else if (slot === 'banner') {
              nextOverrides.bannerUrl = '';
              delete nextOverrides.bannerTransform;
            } else if (slot === 'articleCover') {
              nextOverrides.articleCoverUrl = '';
              delete nextOverrides.articleCoverTransform;
            } else if (slot === 'linkImage') {
              nextOverrides.linkImageUrl = '';
              delete nextOverrides.linkImageTransform;
            } else {
              nextOverrides.postMediaUrls = [];
              delete nextOverrides.postMediaTransforms;
            }
            return { ...v, overrides: nextOverrides };
          }),
        },
      }));
    },
    [history.commit]
  );

  const resetCompareVariantSlot = useCallback(
    (variantIds: string[], slot: CompareMediaSlot) => {
      const idSet = new Set(variantIds);
      history.commit('Reset Variant Media', (prev) => ({
        ...prev,
        compareState: {
          ...prev.compareState,
          variants: prev.compareState.variants.map((v) => {
            if (!idSet.has(v.id)) return v;
            const nextOverrides: CompareVariantOverrides = { ...v.overrides };
            if (slot === 'avatar') {
              delete nextOverrides.avatarUrl;
              delete nextOverrides.avatarTransform;
            } else if (slot === 'banner') {
              delete nextOverrides.bannerUrl;
              delete nextOverrides.bannerTransform;
            } else if (slot === 'articleCover') {
              delete nextOverrides.articleCoverUrl;
              delete nextOverrides.articleCoverTransform;
            } else if (slot === 'linkImage') {
              delete nextOverrides.linkImageUrl;
              delete nextOverrides.linkImageTransform;
            } else {
              delete nextOverrides.postMediaUrls;
              delete nextOverrides.postMediaTransforms;
            }
            return { ...v, overrides: nextOverrides };
          }),
        },
      }));
      notify('Reset to inherited');
    },
    [history.commit, notify]
  );

  const updateCompareVariantSlides = useCallback(
    (
      variantId: string,
      nextSlides: string[],
      label: string,
      nextTransforms?: Record<number, MediaTransform> | null
    ) => {
      history.commit(label, (prev) => ({
        ...prev,
        compareState: {
          ...prev.compareState,
          variants: prev.compareState.variants.map((v) => {
            if (v.id !== variantId) return v;
            const nextOverrides: CompareVariantOverrides = {
              ...v.overrides,
              postMediaUrls: [...nextSlides],
            };
            if (nextTransforms === null) {
              delete nextOverrides.postMediaTransforms;
            } else if (nextTransforms !== undefined) {
              if (Object.keys(nextTransforms).length > 0) {
                nextOverrides.postMediaTransforms = nextTransforms;
              } else {
                delete nextOverrides.postMediaTransforms;
              }
            }
            return { ...v, overrides: nextOverrides };
          }),
        },
      }));
    },
    [history.commit]
  );

  // Coalesced per-variant & per-slide media transform handlers (strictly isolated)
  const handleVariantTransformStart = useCallback(
    (label: string) => {
      variantSliderActiveRef.current = true;
      history.beginTransaction(label);
    },
    [history.beginTransaction]
  );

  const handleVariantTransformEnd = useCallback(() => {
    if (!variantSliderActiveRef.current) return;
    variantSliderActiveRef.current = false;
    history.endTransaction((before, after) => before.compareState === after.compareState);
  }, [history.endTransaction]);

  const updateVariantTransform = useCallback(
    (
      variantIds: string[],
      slot: CompareMediaSlot,
      patch: Partial<MediaTransform>,
      slideIndex = 0,
      discrete = false
    ) => {
      if (variantIds.length === 0) return;
      const idSet = new Set(variantIds);
      const updater = (prev: StudioDocument): StudioDocument => {
        let anyChanged = false;
        const nextVariants = prev.compareState.variants.map((v) => {
          if (!idSet.has(v.id)) return v;
          const base = resolveVariantMediaTransform(v.overrides, slot, prev.media, slideIndex);
          const nextT: MediaTransform = {
            zoom: patch.zoom ?? base.zoom,
            panX: patch.panX ?? base.panX,
            panY: patch.panY ?? base.panY,
          };
          if (
            Math.abs(nextT.zoom - base.zoom) < 0.0001 &&
            nextT.panX === base.panX &&
            nextT.panY === base.panY &&
            (slot === 'avatar'
              ? Boolean(v.overrides.avatarTransform)
              : slot === 'banner'
              ? Boolean(v.overrides.bannerTransform)
              : slot === 'articleCover'
              ? Boolean(v.overrides.articleCoverTransform)
              : slot === 'linkImage'
              ? Boolean(v.overrides.linkImageTransform)
              : Boolean(v.overrides.postMediaTransforms?.[slideIndex]))
          ) {
            return v;
          }
          anyChanged = true;
          const nextOverrides: CompareVariantOverrides = { ...v.overrides };
          if (slot === 'avatar') nextOverrides.avatarTransform = nextT;
          else if (slot === 'banner') nextOverrides.bannerTransform = nextT;
          else if (slot === 'articleCover') nextOverrides.articleCoverTransform = nextT;
          else if (slot === 'linkImage') nextOverrides.linkImageTransform = nextT;
          else {
            nextOverrides.postMediaTransforms = {
              ...(v.overrides.postMediaTransforms ?? {}),
              [slideIndex]: nextT,
            };
          }
          return { ...v, overrides: nextOverrides };
        });
        if (!anyChanged) return prev;
        return {
          ...prev,
          compareState: { ...prev.compareState, variants: nextVariants },
        };
      };

      if (!discrete && variantSliderActiveRef.current) {
        history.previewTransaction(updater, 'Adjust Variant Image');
      } else {
        history.commit('Adjust Variant Image', updater);
      }
    },
    [history.commit, history.previewTransaction]
  );

  const resetVariantTransform = useCallback(
    (variantIds: string[], slot: CompareMediaSlot, slideIndex = 0) => {
      if (variantIds.length === 0) return;
      const idSet = new Set(variantIds);
      history.commit('Reset Variant Framing', (prev) => ({
        ...prev,
        compareState: {
          ...prev.compareState,
          variants: prev.compareState.variants.map((v) => {
            if (!idSet.has(v.id)) return v;
            const nextOverrides: CompareVariantOverrides = { ...v.overrides };
            if (slot === 'avatar') {
              nextOverrides.avatarTransform = { ...DEFAULT_MEDIA_TRANSFORM };
            } else if (slot === 'banner') {
              nextOverrides.bannerTransform = { ...DEFAULT_MEDIA_TRANSFORM };
            } else if (slot === 'articleCover') {
              nextOverrides.articleCoverTransform = { ...DEFAULT_MEDIA_TRANSFORM };
            } else if (slot === 'linkImage') {
              nextOverrides.linkImageTransform = { ...DEFAULT_MEDIA_TRANSFORM };
            } else {
              nextOverrides.postMediaTransforms = {
                ...(v.overrides.postMediaTransforms ?? {}),
                [slideIndex]: { ...DEFAULT_MEDIA_TRANSFORM },
              };
            }
            return { ...v, overrides: nextOverrides };
          }),
        },
      }));
    },
    [history.commit]
  );

  const applyVariantToStudio = useCallback(
    (variantId: string) => {
      const idx = compareState.variants.findIndex((v) => v.id === variantId);
      if (idx === -1) return;
      const tag = `#${String(idx + 1).padStart(2, '0')}`;
      didEditMediaRef.current = true;
      didEditPostMediaRef.current = true;

      history.commit(`Apply ${tag} to Studio`, (prev) => {
        const v = prev.compareState.variants.find((item) => item.id === variantId);
        if (!v) return prev;
        const o = v.overrides;

        const nextMedia: MediaAssetState = { ...prev.media };
        if (o.avatarUrl !== undefined) {
          nextMedia.pfpUrl = o.avatarUrl;
          nextMedia.pfpSample = 'custom';
          nextMedia.pfpName = `${v.label}-avatar`;
        }
        if (o.avatarUrl !== undefined || o.avatarTransform) {
          const avT = resolveVariantMediaTransform(o, 'avatar', prev.media);
          nextMedia.pfpZoom = avT.zoom;
          nextMedia.pfpPanX = avT.panX;
          nextMedia.pfpPanY = avT.panY;
        }

        if (o.bannerUrl !== undefined) {
          nextMedia.bannerUrl = o.bannerUrl;
          nextMedia.bannerIsCustom = true;
          nextMedia.bannerName = `${v.label}-banner`;
        }
        if (o.bannerUrl !== undefined || o.bannerTransform) {
          const bnT = resolveVariantMediaTransform(o, 'banner', prev.media);
          nextMedia.bannerZoom = bnT.zoom;
          nextMedia.bannerPanX = bnT.panX;
          nextMedia.bannerPanY = bnT.panY;
        }

        if (o.postMediaUrls !== undefined && v.formatType !== 'carousel') {
          nextMedia.postImageUrl = o.postMediaUrls[0] ?? null;
          nextMedia.postImageName = o.postMediaUrls[0] ? `${v.label}-post` : null;
        }

        const nextIdentity: ProfileIdentity = {
          ...prev.identity,
          ...(o.displayName !== undefined ? { displayName: o.displayName } : {}),
          ...(o.handle !== undefined ? { handle: o.handle } : {}),
          ...(o.bio !== undefined ? { bio: o.bio } : {}),
          ...(o.badgeType !== undefined ? { verified: o.badgeType } : {}),
        };

        const nextContent: SampleContent = {
          ...prev.content,
          ...(o.postText !== undefined ? { tweetText: o.postText } : {}),
        };

        let nextPost = prev.postState;
        if (
          o.postMediaUrls !== undefined ||
          o.articleCoverUrl !== undefined ||
          o.articleTitle !== undefined ||
          o.linkImageUrl !== undefined ||
          o.linkTitle !== undefined ||
          o.linkDomain !== undefined ||
          o.postText !== undefined
        ) {
          nextPost = {
            ...prev.postState,
            ...(o.postText !== undefined ? { postText: o.postText } : {}),
            ...(o.postMediaUrls !== undefined && v.formatType === 'carousel'
              ? {
                  carouselSlides: o.postMediaUrls.map((url, sIdx) => ({
                    id: `applied-${Date.now()}-${sIdx}`,
                    url,
                    name: `${v.label}-slide-${sIdx + 1}`,
                    width: 1080,
                    height: 1350,
                  })),
                  activeSlideIndex: 0,
                }
              : {}),
            ...(o.postMediaUrls !== undefined && v.formatType !== 'carousel' && o.postMediaUrls[0]
              ? {
                  singleMedia: {
                    ...prev.postState.singleMedia,
                    url: o.postMediaUrls[0],
                    name: `${v.label}-post`,
                  },
                }
              : {}),
            article: {
              ...prev.postState.article,
              ...(o.articleCoverUrl !== undefined ? { coverUrl: o.articleCoverUrl } : {}),
              ...(o.articleTitle !== undefined ? { headline: o.articleTitle } : {}),
            },
            linkCard: {
              ...prev.postState.linkCard,
              ...(o.linkImageUrl !== undefined ? { imageUrl: o.linkImageUrl } : {}),
              ...(o.linkTitle !== undefined ? { title: o.linkTitle } : {}),
              ...(o.linkDomain !== undefined ? { domain: o.linkDomain } : {}),
            },
          };
        }

        return {
          ...prev,
          media: nextMedia,
          identity: nextIdentity,
          content: nextContent,
          postState: nextPost,
        };
      });
      notifyUndoable(`Applied ${tag} to Studio`);
    },
    [compareState.variants, history.commit, notifyUndoable]
  );

  const handleAddCompareFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (list.length === 0) return;
      try {
        const loaded = await Promise.all(list.map((f) => createImageBlobFromFile(f)));
        createVariantsFromImages(loaded);
      } catch {
        notify('Could not read one or more images');
      }
    },
    [createVariantsFromImages, notify]
  );

  const moveCarouselSlidesToCompare = useCallback(
    (images: ExtractedClipboardImage[]) => {
      if (images.length === 0) return;
      // Undo the just-committed carousel slide paste so Move to Compare stays 1 clean undo step
      history.undo();
      createVariantsFromImages(images);
    },
    [createVariantsFromImages, history.undo]
  );

  // --- Direct URL-safe Clipboard Paste Handlers (keeps blob: URLs in Undo/Redo) ---

  const handlePasteAvatar = useCallback(
    (img: ExtractedClipboardImage) => {
      didEditMediaRef.current = true;
      history.commit('Paste Avatar', (prev) => ({
        ...prev,
        media: {
          ...prev.media,
          pfpUrl: img.url,
          pfpName: img.name,
          pfpSample: 'custom',
          pfpWidth: img.width,
          pfpHeight: img.height,
          pfpZoom: 1,
          pfpPanX: 0,
          pfpPanY: 0,
        },
      }));
    },
    [history.commit]
  );

  const handlePasteBanner = useCallback(
    (img: ExtractedClipboardImage) => {
      didEditMediaRef.current = true;
      history.commit('Paste Banner', (prev) => ({
        ...prev,
        media: {
          ...prev.media,
          bannerUrl: img.url,
          bannerName: img.name,
          bannerIsCustom: true,
          bannerWidth: img.width,
          bannerHeight: img.height,
          bannerZoom: 1,
          bannerPanX: 0,
          bannerPanY: 0,
        },
      }));
    },
    [history.commit]
  );

  const handlePastePostImage = useCallback(
    (img: ExtractedClipboardImage) => {
      didEditMediaRef.current = true;
      history.commit('Paste Feed Image', (prev) => ({
        ...prev,
        media: {
          ...prev.media,
          postImageUrl: img.url,
          postImageName: img.name,
        },
      }));
    },
    [history.commit]
  );

  const handlePasteCarouselImages = useCallback(
    (images: ExtractedClipboardImage[]) => {
      if (images.length === 0) return;
      didEditPostMediaRef.current = true;
      history.commit(
        images.length > 1 ? `Paste ${images.length} Carousel Slides` : 'Paste Carousel Slide',
        (prev) => {
          const remaining = Math.max(0, 20 - prev.postState.carouselSlides.length);
          const chosen = images.slice(0, Math.max(0, remaining));
          if (chosen.length === 0) return prev;
          const loaded: CarouselSlide[] = chosen.map((img, idx) => ({
            id: `slide-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            url: img.url,
            name: img.name,
            width: img.width,
            height: img.height,
          }));
          return {
            ...prev,
            postState: {
              ...prev.postState,
              carouselSlides: [...prev.postState.carouselSlides, ...loaded],
              activeSlideIndex: prev.postState.carouselSlides.length,
            },
          };
        }
      );
    },
    [history.commit]
  );

  const handleResetAll = useCallback(() => {
    didEditMediaRef.current = true;
    didEditPostMediaRef.current = true;
    setTheme('dark');
    setDeviceFilter('all');
    setViewFilter('all');
    setShowSafeZones(false);
    setMobileScrollOffset(0);
    // Keep pre-reset snapshot on the Undo stack so accidental resets are fully recoverable!
    history.commit('Reset Defaults', () => createDefaultDocument());
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(POST_FORMAT_STORAGE_KEY);
      localStorage.removeItem(CANVAS_LAYOUT_STORAGE_KEY);
      localStorage.removeItem(COMPARE_BOARD_STORAGE_KEY);
    } catch {
      // Ignore
    }
    void deleteIdbValue(IDB_MEDIA_KEY);
    void deleteIdbValue(IDB_POST_MEDIA_KEY);
    notifyUndoable('Reset to defaults');
  }, [history.commit, notifyUndoable]);

  return (
    <>
      {route === 'landing' ? (
        <LandingPage
          media={media}
          identity={identity}
          content={content}
          postState={fullPostState}
          initialTheme={theme}
          appThemePref={appThemePref}
          resolvedAppTheme={resolvedAppTheme}
          onSetAppTheme={setAppTheme}
          onToggleAppTheme={toggleAppTheme}
          onOpenStudio={() => navigate('/studio')}
          onOpenPosts={() => navigate('/studio?mode=posts')}
          onGoHome={() => navigate('/')}
        />
      ) : (
        <InfiniteCanvasStudio
          appThemePref={appThemePref}
          resolvedAppTheme={resolvedAppTheme}
          onSetAppTheme={setAppTheme}
          onToggleAppTheme={toggleAppTheme}
          initialMode={studioMode}
          media={media}
          defaultMedia={defaultMedia}
          identity={identity}
          content={content}
          postState={fullPostState}
          framePositions={framePositions}
          frameThemeOverrides={frameThemeOverrides}
          compareMode={compareMode}
          theme={theme}
          showSafeZones={showSafeZones}
          diagnostics={diagnostics}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          undoLabel={history.undoLabel}
          redoLabel={history.redoLabel}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onFlushPendingHistory={history.flushPending}
          onFrameDragStart={handleFrameDragStart}
          onFrameDragMove={handleFrameDragMove}
          onFrameDragEnd={handleFrameDragEnd}
          onSetFrameThemeOverride={handleSetFrameThemeOverride}
          onCompareModeChange={handleCompareModeChange}
          onTidyLayout={handleTidyLayout}
          onMediaSliderStart={handleMediaSliderStart}
          onMediaSliderEnd={handleMediaSliderEnd}
          onGoHome={() => navigate('/')}
          onThemeChange={setTheme}
          onToggleSafeZones={() => setShowSafeZones((s) => !s)}
          onModeUrlSync={handleStudioModeSync}
          onMediaChange={updateMedia}
          onIdentityChange={updateIdentity}
          onContentChange={updateContent}
          onPostChange={updatePostState}
          onArticleChange={updateArticle}
          onLinkCardChange={updateLinkCard}
          onQuotePostChange={updateQuotePost}
          onMetricsChange={updatePostMetrics}
          onUploadPfp={handleUploadPfp}
          onUploadBanner={handleUploadBanner}
          onUploadPostImage={handleUploadPostImage}
          onSelectSampleAvatar={handleSelectSampleAvatar}
          onRevertPfp={handleRevertPfp}
          onRevertBanner={handleRevertBanner}
          onRemovePostImage={handleRemovePostImage}
          onAddCarouselFiles={handleAddCarouselFiles}
          onReplaceCarouselSlide={handleReplaceCarouselSlide}
          onDeleteCarouselSlide={handleDeleteCarouselSlide}
          onReorderCarouselSlides={handleReorderCarouselSlides}
          onUploadSingleMedia={handleUploadSingleMedia}
          onUploadArticleCover={handleUploadArticleCover}
          onUploadLinkImage={handleUploadLinkImage}
          onUploadQuoteImage={handleUploadQuoteImage}
          onResetIdentity={handleResetIdentity}
          onResetContent={handleResetContent}
          onResetAll={handleResetAll}
          onNotify={notify}
          compareState={compareState}
          onUpdateCompareConfig={updateCompareConfig}
          onAddCompareVariant={addCompareVariant}
          onUpdateCompareVariant={updateCompareVariant}
          onDuplicateCompareVariant={duplicateCompareVariant}
          onDeleteCompareVariant={deleteCompareVariant}
          onClearEliminatedVariants={clearEliminatedVariants}
          onResetCompareBoard={resetCompareBoard}
          onSpawnThemeMatrix={spawnThemeMatrix}
          onSpawnFormatMatrix={spawnFormatMatrix}
          onSplitBulkCopyToVariants={splitBulkCopyToVariants}
          onUploadVariantMedia={handleUploadVariantMedia}
          onClearVariantMediaSlot={clearCompareVariantSlot}
          onResetVariantMediaSlot={resetCompareVariantSlot}
          onUpdateVariantSlides={updateCompareVariantSlides}
          onVariantTransformStart={handleVariantTransformStart}
          onVariantTransformEnd={handleVariantTransformEnd}
          onUpdateVariantTransform={updateVariantTransform}
          onResetVariantTransform={resetVariantTransform}
          onApplyVariantToStudio={applyVariantToStudio}
          onAddCompareFiles={handleAddCompareFiles}
          onCreateVariantsFromImages={createVariantsFromImages}
          onApplyImagesToVariant={applyImagesToVariant}
          onMoveCarouselSlidesToCompare={moveCarouselSlidesToCompare}
          onPasteAvatar={handlePasteAvatar}
          onPasteBanner={handlePasteBanner}
          onPastePostImage={handlePastePostImage}
          onPasteCarouselImages={handlePasteCarouselImages}
        />
      )}
      <Toast
        message={toast?.message ?? null}
        actionLabel={toast?.undoable ? 'Undo' : undefined}
        onAction={toast?.undoable ? handleUndo : undefined}
      />
    </>
  );
}
