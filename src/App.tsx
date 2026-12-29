/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Copy,
  Download,
  FolderDown,
  LayoutGrid,
  Maximize2,
  Monitor,
  Moon,
  PanelLeft,
  RotateCcw,
  Scan,
  Smartphone,
  Sun,
  Sunset,
  Upload,
  X,
} from 'lucide-react';
import type {
  ArticleData,
  AvatarSampleKey,
  CarouselSlide,
  DeviceFilter,
  InspectorTab,
  LinkCardData,
  MediaAssetState,
  PersistedXStageState,
  PostMetrics,
  PostStudioState,
  ProfileIdentity,
  QuotePostData,
  SampleContent,
  ScreenId,
  StudioMode,
  ViewFilter,
  XTheme,
} from './types';
import {
  DEFAULT_POST_METRICS,
  DEFAULT_POST_TEXT_LONG,
  DEFAULT_POST_TEXT_SHORT,
  DEFAULT_PROFILE_IDENTITY,
  DEFAULT_SAMPLE_CONTENT,
  POST_FORMAT_STORAGE_KEY,
  SCREEN_REGISTRY,
  STORAGE_KEY,
} from './types';
import {
  DEFAULT_BANNER_URL,
  SAMPLE_ARTICLE_COVER_URL,
  SAMPLE_AVATARS,
  SAMPLE_CAROUSEL_SLIDES,
  SAMPLE_LINK_CARD_URL,
  SAMPLE_QUOTE_AVATAR_URL,
  SAMPLE_SINGLE_MEDIA_URL,
} from './utils/sampleAssets';
import { analyzeAvatarEdgeContrast, type EdgeDiagnostics } from './utils/contrastChecker';
import {
  copyElementToClipboard,
  downloadDataUrl,
  exportElementToPng,
} from './utils/exportPng';
import { SegmentedControl, Toast } from './components/ui/Controls';
import { ScaledDesktopFrame } from './components/ui/ScaledDesktopFrame';
import { InspectorPanel } from './components/xstage/InspectorPanel';
import { PostInspectorPanel } from './components/xstage/PostInspectorPanel';
import { DesktopPostColumn, MobilePostFrame } from './components/xstage/PostFormatScreens';
import {
  PostFormatFocusModal,
  type PostFocusTarget,
} from './components/xstage/PostFormatFocusModal';
import { renderXScreen } from './components/xstage/XScreens';
import { FocusModal } from './components/xstage/FocusModal';
import { LandingPage } from './components/xstage/LandingPage';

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
    coverName: 'article-cover-placeholder.svg',
    coverWidth: 1600,
    coverHeight: 900,
    headline: 'Designing for the New X: Carousels, Articles & iOS Liquid Glass',
    subtitle:
      'Practical safe-zone specs, crop bounds, and hook truncation rules for creators shipping visual posts in 2026.',
    body:
      'X’s 2026 timeline behaves less like a fixed static grid and more like a responsive editorial surface. Multi-image posts now default to a swipeable carousel with a visible peek edge, and mobile overlays float directly over scrolling content.\n\nThe safest multi-platform sweet spot is still 1:1 (1080×1080) or 4:5 (1080×1350). Both stay completely uncropped inside the iOS carousel (4:5 to 20:17) as well as the Desktop Web frame (3:4 to 4:3).\n\nWhen testing your launch announcement, scrub the Mobile Liquid Glass scroll slider to verify that bottom captions and CTA buttons never sit behind the floating pill bar.',
    readTime: '4 min read',
  };
}

function createDefaultLinkCard(): LinkCardData {
  return {
    enabled: true,
    imageUrl: SAMPLE_LINK_CARD_URL,
    imageName: 'link-card-placeholder.svg',
    domain: 'mercerlabs.io',
    title: 'XStage 2026 Spec — Aspect Ratios & Safe Zones',
    showHeadlineStrip: false,
  };
}

function createDefaultQuotePost(): QuotePostData {
  return {
    enabled: true,
    authorName: 'XStage Spec',
    authorHandle: 'xstagespec',
    verified: 'gold',
    time: '6h',
    text: 'Quick reminder before shipping launch slides: 16:9 gets trimmed on both sides in the 2026 carousel. Export at 1:1 or 4:5 to keep margins intact.',
    avatarUrl: SAMPLE_QUOTE_AVATAR_URL,
    imageUrl: null,
    imageName: null,
  };
}

function createDefaultPostStudio(): PostStudioState {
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
      name: 'single-4x5-placeholder.svg',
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
    mobileScrollOffset: 0,
  };
}

function loadInitialPostStudio(): PostStudioState {
  const defaults = createDefaultPostStudio();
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
    pfpName: 'default-profile.svg',
    pfpSample: 'default',
    pfpWidth: SAMPLE_AVATARS.default.width,
    pfpHeight: SAMPLE_AVATARS.default.height,
    pfpZoom: 1,
    pfpPanX: 0,
    pfpPanY: 0,

    bannerUrl: DEFAULT_BANNER_URL,
    bannerName: 'default-banner.svg',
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
      media.pfpName = sampleKey === 'default' ? 'default-profile.svg' : `sample-${sampleKey}.svg`;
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

function cycleThemeOverride(current: XTheme | undefined, globalTheme: XTheme): XTheme | undefined {
  if (!current) {
    if (globalTheme === 'light') return 'dark';
    if (globalTheme === 'dim') return 'light';
    return 'light';
  }
  if (current === 'light') return 'dim';
  if (current === 'dim') return 'dark';
  return undefined;
}

function ThemeIcon({ theme }: { theme: XTheme }) {
  if (theme === 'light') return <Sun className="h-3.5 w-3.5" />;
  if (theme === 'dim') return <Sunset className="h-3.5 w-3.5" />;
  return <Moon className="h-3.5 w-3.5" />;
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

  const [route, setRoute] = useState<AppRoute>(initialRouteRef.current.route);
  const [studioMode, setStudioMode] = useState<StudioMode>(initialRouteRef.current.mode);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('media');
  const [theme, setTheme] = useState<XTheme>(initialRef.current.theme);
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>(initialRef.current.deviceFilter);
  const [viewFilter, setViewFilter] = useState<ViewFilter>(initialRef.current.viewFilter);
  const [showSafeZones, setShowSafeZones] = useState<boolean>(initialRef.current.showSafeZones);

  const [media, setMedia] = useState<MediaAssetState>(initialRef.current.media);
  const [identity, setIdentity] = useState<ProfileIdentity>(initialRef.current.identity);
  const [content, setContent] = useState<SampleContent>(initialRef.current.content);
  const [postState, setPostState] = useState<PostStudioState>(initialPostRef.current);

  const [cardThemeOverrides, setCardThemeOverrides] = useState<Partial<Record<ScreenId, XTheme>>>({});
  const [postCardThemeOverrides, setPostCardThemeOverrides] = useState<{
    desktop?: XTheme;
    mobile?: XTheme;
  }>({});
  const [focusedScreen, setFocusedScreen] = useState<ScreenId | null>(null);
  const [postFocusTarget, setPostFocusTarget] = useState<PostFocusTarget | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<EdgeDiagnostics>(INITIAL_DIAGNOSTICS);
  const [exportingBoard, setExportingBoard] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [windowDragOver, setWindowDragOver] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const postBoardRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Partial<Record<ScreenId, HTMLDivElement | null>>>({});
  const desktopPostCardRef = useRef<HTMLDivElement | null>(null);
  const mobilePostCardRef = useRef<HTMLDivElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const dragDepthRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const navigate = useCallback((path: '/' | '/studio' | '/studio?mode=posts') => {
    if (window.location.pathname + window.location.search !== path) {
      window.history.pushState({}, '', path);
    }
    const next = parseLocation();
    setRoute(next.route);
    if (next.route === 'studio') {
      setStudioMode(next.mode);
    }
    setExportMenuOpen(false);
    setMobileDrawerOpen(false);
    setWindowDragOver(false);
    window.scrollTo({ top: 0 });
  }, []);

  const handleStudioModeChange = useCallback((nextMode: StudioMode) => {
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
      setExportMenuOpen(false);
      setMobileDrawerOpen(false);
      setWindowDragOver(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Live offscreen HTML5 Canvas edge & contrast luminance checker
  useEffect(() => {
    let active = true;
    analyzeAvatarEdgeContrast(media.pfpUrl).then((res) => {
      if (active) setDiagnostics(res);
    });
    return () => {
      active = false;
    };
  }, [media.pfpUrl]);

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
          media.pfpSample === 'custom' && media.pfpUrl.length < 900_000
            ? media.pfpUrl
            : null,
        customBannerUrl:
          media.bannerIsCustom && media.bannerUrl.length < 900_000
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

  // Persist 2026 Post Format Studio text & preferences
  useEffect(() => {
    try {
      const { carouselSlides: _slides, singleMedia: _single, ...persistable } = postState;
      localStorage.setItem(POST_FORMAT_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore quota errors for large custom images
    }
  }, [postState]);

  const updateMedia = (patch: Partial<MediaAssetState>) =>
    setMedia((prev) => ({ ...prev, ...patch }));
  const updateIdentity = (patch: Partial<ProfileIdentity>) =>
    setIdentity((prev) => ({ ...prev, ...patch }));
  const updateContent = (patch: Partial<SampleContent>) =>
    setContent((prev) => ({ ...prev, ...patch }));
  const updatePostState = (patch: Partial<PostStudioState>) =>
    setPostState((prev) => ({ ...prev, ...patch }));
  const updateArticle = (patch: Partial<ArticleData>) =>
    setPostState((prev) => ({ ...prev, article: { ...prev.article, ...patch } }));
  const updateLinkCard = (patch: Partial<LinkCardData>) =>
    setPostState((prev) => ({ ...prev, linkCard: { ...prev.linkCard, ...patch } }));
  const updateQuotePost = (patch: Partial<QuotePostData>) =>
    setPostState((prev) => ({ ...prev, quotePost: { ...prev.quotePost, ...patch } }));
  const updatePostMetrics = (patch: Partial<PostMetrics>) =>
    setPostState((prev) => ({ ...prev, metrics: { ...prev.metrics, ...patch } }));

  const handleAddCarouselFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (list.length === 0) return;
    const remaining = Math.max(0, 20 - postState.carouselSlides.length);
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
      setPostState((prev) => ({
        ...prev,
        carouselSlides: [...prev.carouselSlides, ...loaded],
        activeSlideIndex: prev.carouselSlides.length,
      }));
      notify(`Added ${loaded.length} slide${loaded.length > 1 ? 's' : ''} to carousel`);
    } catch {
      notify('Could not read one or more slide images');
    }
  };

  const handleReplaceCarouselSlide = async (index: number, file: File) => {
    try {
      const { url, width, height } = await readImageDimensions(file);
      setPostState((prev) => {
        const next = [...prev.carouselSlides];
        if (!next[index]) return prev;
        next[index] = { ...next[index], url, name: file.name, width, height };
        return { ...prev, carouselSlides: next };
      });
      notify(`Slide ${String(index + 1).padStart(2, '0')} replaced`);
    } catch {
      notify('Could not read replacement slide image');
    }
  };

  const handleDeleteCarouselSlide = (index: number) => {
    setPostState((prev) => {
      if (prev.carouselSlides.length <= 2) return prev;
      const next = prev.carouselSlides.filter((_, idx) => idx !== index);
      return {
        ...prev,
        carouselSlides: next,
        activeSlideIndex: Math.min(prev.activeSlideIndex, next.length - 1),
      };
    });
    notify('Slide removed');
  };

  const handleReorderCarouselSlides = (fromIndex: number, toIndex: number) => {
    setPostState((prev) => {
      const next = [...prev.carouselSlides];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);
      return { ...prev, carouselSlides: next, activeSlideIndex: toIndex };
    });
  };

  const handleUploadSingleMedia = async (file: File) => {
    try {
      const { url, width, height } = await readImageDimensions(file);
      setPostState((prev) => ({
        ...prev,
        singleMedia: { ...prev.singleMedia, url, name: file.name, width, height },
      }));
      notify('Single media image updated');
    } catch {
      notify('Could not read media image');
    }
  };

  const handleUploadArticleCover = async (file: File) => {
    try {
      const { url, width, height } = await readImageDimensions(file);
      updateArticle({ coverUrl: url, coverName: file.name, coverWidth: width, coverHeight: height });
      notify('Article cover updated');
    } catch {
      notify('Could not read cover image');
    }
  };

  const handleUploadLinkImage = async (file: File) => {
    try {
      const { url } = await readImageDimensions(file);
      updateLinkCard({ imageUrl: url, imageName: file.name });
      notify('Link card image updated');
    } catch {
      notify('Could not read link card image');
    }
  };

  const handleUploadQuoteImage = async (file: File) => {
    try {
      const { url } = await readImageDimensions(file);
      updateQuotePost({ imageUrl: url, imageName: file.name });
      notify('Quote thumbnail updated');
    } catch {
      notify('Could not read quote thumbnail');
    }
  };

  const handleResetPostSection = (
    section: 'carousel' | 'single' | 'article' | 'link-quote' | 'copy'
  ) => {
    if (section === 'carousel') {
      updatePostState({
        carouselSlides: SAMPLE_CAROUSEL_SLIDES.map((s) => ({ ...s })),
        carouselMode: 'carousel-2026',
        activeSlideIndex: 0,
      });
      notify('Carousel slides reset');
    } else if (section === 'single') {
      updatePostState({
        singleMedia: createDefaultPostStudio().singleMedia,
        lengthMode: 'long',
        showMoreExpanded: false,
      });
      notify('Single media reset');
    } else if (section === 'article') {
      updatePostState({ article: createDefaultArticle(), articleReaderView: false });
      notify('Article reset');
    } else if (section === 'link-quote') {
      updatePostState({
        linkCard: createDefaultLinkCard(),
        quotePost: createDefaultQuotePost(),
      });
      notify('Link card & quote reset');
    } else if (section === 'copy') {
      updatePostState({
        postText:
          postState.lengthMode === 'standard'
            ? DEFAULT_POST_TEXT_SHORT
            : DEFAULT_POST_TEXT_LONG,
        postTime: '2h',
        metrics: { ...DEFAULT_POST_METRICS },
        showMoreExpanded: false,
      });
      notify('Post copy & metrics reset');
    }
  };

  const handleUploadPfp = async (file: File) => {
    try {
      const { url, width, height } = await readImageDimensions(file);
      updateMedia({
        pfpUrl: url,
        pfpName: file.name,
        pfpSample: 'custom',
        pfpWidth: width,
        pfpHeight: height,
        pfpZoom: 1,
        pfpPanX: 0,
        pfpPanY: 0,
      });
      notify('Image uploaded — synced across all 8 screens');
    } catch {
      notify('Could not read uploaded avatar image');
    }
  };

  const handleUploadBanner = async (file: File) => {
    try {
      const { url, width, height } = await readImageDimensions(file);
      updateMedia({
        bannerUrl: url,
        bannerName: file.name,
        bannerIsCustom: true,
        bannerWidth: width,
        bannerHeight: height,
        bannerZoom: 1,
        bannerPanX: 0,
        bannerPanY: 0,
      });
      notify('Image uploaded — banner updated live');
    } catch {
      notify('Could not read uploaded banner image');
    }
  };

  const handleUploadPostImage = async (file: File) => {
    try {
      const { url } = await readImageDimensions(file);
      updateMedia({ postImageUrl: url, postImageName: file.name });
      notify('Image uploaded — attached to Feed Post');
    } catch {
      notify('Could not read attachment image');
    }
  };

  const handleSelectSampleAvatar = (key: AvatarSampleKey) => {
    const sample = SAMPLE_AVATARS[key];
    updateMedia({
      pfpUrl: sample.url,
      pfpName: `sample-${key}.svg`,
      pfpSample: key,
      pfpWidth: sample.width,
      pfpHeight: sample.height,
      pfpZoom: 1,
      pfpPanX: 0,
      pfpPanY: 0,
    });
  };

  const handleRevertPfp = () => {
    handleSelectSampleAvatar('default');
    notify('Profile picture reset to default');
  };

  const handleRevertBanner = () => {
    updateMedia({
      bannerUrl: DEFAULT_BANNER_URL,
      bannerName: 'default-banner.svg',
      bannerIsCustom: false,
      bannerWidth: 1500,
      bannerHeight: 500,
      bannerZoom: 1,
      bannerPanX: 0,
      bannerPanY: 0,
    });
    notify('Banner reset to default');
  };

  const handleResetIdentity = () => {
    setIdentity(DEFAULT_PROFILE_IDENTITY);
    notify('Profile identity reset');
  };

  const handleResetContent = () => {
    setContent(DEFAULT_SAMPLE_CONTENT);
    notify('Sample content reset');
  };

  const handleResetAll = () => {
    setTheme('dark');
    setDeviceFilter('all');
    setViewFilter('all');
    setShowSafeZones(false);
    setCardThemeOverrides({});
    setPostCardThemeOverrides({});
    setMedia(createDefaultMedia());
    setIdentity(DEFAULT_PROFILE_IDENTITY);
    setContent(DEFAULT_SAMPLE_CONTENT);
    setPostState(createDefaultPostStudio());
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(POST_FORMAT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    notify('All settings reset to defaults');
  };

  const handleExportBoard = async () => {
    const targetEl = studioMode === 'profile' ? boardRef.current : postBoardRef.current;
    if (!targetEl || exportingBoard) return;
    setExportMenuOpen(false);
    setExportingBoard(true);
    try {
      const filename =
        studioMode === 'profile'
          ? `xstage-board-${theme}.png`
          : `xstage-${postState.format}-${theme}.png`;
      await exportElementToPng(targetEl, filename, '#09090B', 2);
      notify('Exported PNG');
    } catch {
      notify('Export failed');
    } finally {
      setExportingBoard(false);
    }
  };

  const handleCopyElement = async (el: HTMLElement | null) => {
    if (!el) return;
    try {
      const ok = await copyElementToClipboard(el, '#09090B', 2);
      notify(ok ? 'Copied image' : 'Copy not supported');
    } catch {
      notify('Copy failed');
    }
  };

  const handleCopyBoard = async () => {
    setExportMenuOpen(false);
    const targetEl = studioMode === 'profile' ? boardRef.current : postBoardRef.current;
    await handleCopyElement(targetEl);
  };

  const handleDownloadAssets = () => {
    setExportMenuOpen(false);
    if (studioMode === 'profile') {
      downloadDataUrl(media.pfpUrl, media.pfpName || 'avatar.png');
      window.setTimeout(() => {
        downloadDataUrl(media.bannerUrl, media.bannerName || 'banner.png');
      }, 150);
      notify('Downloaded assets');
      return;
    }

    if (postState.format === 'carousel') {
      postState.carouselSlides.slice(0, 6).forEach((s, i) => {
        window.setTimeout(() => downloadDataUrl(s.url, s.name || `slide-${i + 1}.png`), i * 120);
      });
      notify(`Downloaded ${Math.min(postState.carouselSlides.length, 6)} slides`);
    } else if (postState.format === 'single-media') {
      downloadDataUrl(postState.singleMedia.url, postState.singleMedia.name || 'media.png');
      notify('Downloaded media');
    } else if (postState.format === 'article') {
      downloadDataUrl(postState.article.coverUrl, postState.article.coverName || 'cover.png');
      notify('Downloaded cover');
    } else if (postState.linkCard.enabled) {
      downloadDataUrl(postState.linkCard.imageUrl, postState.linkCard.imageName || 'link-card.png');
      notify('Downloaded card image');
    }
  };

  // Close Export dropdown on outside click or Escape
  useEffect(() => {
    if (!exportMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [exportMenuOpen]);

  // Window-wide drag-and-drop image upload (active only inside /studio)
  useEffect(() => {
    if (route !== 'studio') return;
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setWindowDragOver(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setWindowDragOver(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setWindowDragOver(false);
      const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
        f.type.startsWith('image/')
      );
      if (files.length === 0) return;

      setInspectorTab('media');
      if (studioMode === 'profile') {
        handleUploadPfp(files[0]);
      } else if (postState.format === 'carousel') {
        handleAddCarouselFiles(files);
      } else if (postState.format === 'single-media') {
        handleUploadSingleMedia(files[0]);
      } else if (postState.format === 'article') {
        handleUploadArticleCover(files[0]);
      } else {
        handleUploadLinkImage(files[0]);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  });

  const handleDirectUploadPfp = async (file: File) => {
    setInspectorTab('media');
    await handleUploadPfp(file);
  };

  const handleDirectUploadBanner = async (file: File) => {
    setInspectorTab('media');
    await handleUploadBanner(file);
  };

  const visibleScreens = useMemo(() => {
    return SCREEN_REGISTRY.filter((screen) => {
      if (deviceFilter !== 'all' && screen.device !== 'both' && screen.device !== deviceFilter) {
        return false;
      }
      if (viewFilter !== 'all' && screen.category !== viewFilter) {
        return false;
      }
      return true;
    });
  }, [deviceFilter, viewFilter]);

  if (route === 'landing') {
    return (
      <>
        <LandingPage
          media={media}
          identity={identity}
          content={content}
          postState={postState}
          initialTheme={theme}
          onOpenStudio={() => navigate('/studio')}
          onOpenPosts={() => navigate('/studio?mode=posts')}
          onGoHome={() => navigate('/')}
        />
        <Toast message={toast} />
      </>
    );
  }

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-[#09090B] text-[#FAFAFA]">
      {/* Window-wide drop overlay */}
      {windowDragOver && (
        <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-[#09090B]/70 backdrop-blur-[2px] transition-opacity duration-150">
          <div className="flex flex-col items-center gap-2 rounded-[16px] border border-dashed border-[#FAFAFA]/50 bg-[#0C0C0E]/90 px-8 py-6">
            <Upload className="h-5 w-5 text-[#FAFAFA]" strokeWidth={1.5} />
            <span className="text-[13px] font-medium text-[#FAFAFA]">
              {studioMode === 'profile'
                ? 'Drop avatar'
                : postState.format === 'carousel'
                ? 'Drop slides'
                : postState.format === 'article'
                ? 'Drop cover'
                : 'Drop image'}
            </span>
          </div>
        </div>
      )}

      {/* A. QUIET TOP HEADER BAR (52px) */}
      <header className="z-40 flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[#1C1C20] bg-[#0C0C0E] px-3 sm:gap-3 sm:px-5">
        {/* Left: Drawer trigger + Wordmark + Mode toggle (lg+) */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((o) => !o)}
            aria-label="Open controls"
            title="Controls"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#1C1C20] bg-[#121215] text-[#A1A1AA] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA] lg:hidden"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            title="Back to home"
            aria-label="XStage home"
            className="flex items-center gap-2 rounded-[6px] transition-opacity duration-150 hover:opacity-80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#FAFAFA] text-[#09090B]">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
                <path
                  d="M4 4 L20 20 M20 4 L4 20"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="xs-ui-title whitespace-nowrap text-[#FAFAFA]">
              XStage
            </span>
          </button>

          <div className="hidden lg:block">
            <SegmentedControl<StudioMode>
              ariaLabel="Mode"
              size="xs"
              value={studioMode}
              onChange={handleStudioModeChange}
              options={[
                { value: 'profile', label: 'Identity' },
                { value: 'post-formats', label: 'Posts' },
              ]}
            />
          </div>
        </div>

        {/* Center (xl+): Theme + Device / Liquid Glass */}
        <div className="hidden items-center gap-2 xl:flex">
          <SegmentedControl<XTheme>
            ariaLabel="Theme"
            size="xs"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              { value: 'dim', label: 'Dim', icon: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} /> },
            ]}
          />

          <span className="h-4 w-px bg-[#1C1C20]" aria-hidden="true" />

          {studioMode === 'profile' ? (
            <SegmentedControl<DeviceFilter>
              ariaLabel="Device"
              size="xs"
              iconOnly
              value={deviceFilter}
              onChange={setDeviceFilter}
              options={[
                { value: 'all', label: 'All devices', icon: <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'desktop', label: 'Desktop', icon: <Monitor className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'mobile', label: 'Mobile', icon: <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              ]}
            />
          ) : (
            <button
              type="button"
              onClick={() =>
                updatePostState({ liquidGlassEnabled: !postState.liquidGlassEnabled })
              }
              title="Toggle iOS 26 Liquid Glass bar"
              className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[8px] border px-2.5 text-[11px] font-medium transition-colors duration-150 ${
                postState.liquidGlassEnabled
                  ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                  : 'border-[#1C1C20] bg-[#121215] text-[#71717A] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Liquid Glass</span>
            </button>
          )}
        </div>

        {/* Right: Safe zones + Export dropdown + Reset (sm+) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setShowSafeZones((s) => !s)}
            title="Toggle crop and obstruction guides"
            aria-label="Safe zones"
            className={`inline-flex h-8 w-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border text-[12px] font-medium transition-colors duration-150 sm:w-auto sm:px-2.5 ${
              showSafeZones
                ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                : 'border-[#1C1C20] bg-[#121215] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
            }`}
          >
            <Scan className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">Safe zones</span>
          </button>

          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((o) => !o)}
              disabled={exportingBoard}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[#FAFAFA] px-2.5 text-[12px] font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] disabled:opacity-60 sm:px-3"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{exportingBoard ? 'Exporting…' : 'Export'}</span>
              <ChevronDown className="h-3 w-3 opacity-60" strokeWidth={1.75} />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-48 overflow-hidden rounded-[10px] border border-[#222227] bg-[#121215] p-1 shadow-xl shadow-black/40 transition-all duration-150"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportBoard}
                  className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-left text-[12px] text-[#FAFAFA] transition-colors duration-150 hover:bg-[#1C1C20]"
                >
                  <Download className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span>Export board PNG</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleCopyBoard}
                  className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-left text-[12px] text-[#FAFAFA] transition-colors duration-150 hover:bg-[#1C1C20]"
                >
                  <Copy className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span>Copy image</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleDownloadAssets}
                  className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-left text-[12px] text-[#FAFAFA] transition-colors duration-150 hover:bg-[#1C1C20]"
                >
                  <FolderDown className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span>Download assets</span>
                </button>
                <div className="my-1 h-px bg-[#1C1C20] sm:hidden" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    handleResetAll();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-left text-[12px] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#1C1C20] hover:text-[#FAFAFA] sm:hidden"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Reset all</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleResetAll}
            title="Reset all"
            aria-label="Reset all"
            className="hidden h-8 w-8 items-center justify-center rounded-[8px] border border-[#1C1C20] bg-[#121215] text-[#71717A] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA] sm:inline-flex"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* Unified non-scrolling compact toolbar for viewports narrower than xl */}
      <div className="flex items-center justify-between gap-2 border-b border-[#1C1C20] bg-[#0C0C0E] px-3 py-2 sm:px-5 xl:hidden">
        <div className="shrink-0 lg:hidden">
          <SegmentedControl<StudioMode>
            size="xs"
            value={studioMode}
            onChange={handleStudioModeChange}
            options={[
              { value: 'profile', label: 'Identity' },
              { value: 'post-formats', label: 'Posts' },
            ]}
          />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Icon-only Theme switcher on mobile (<sm) for zero horizontal overflow */}
          <div className="sm:hidden">
            <SegmentedControl<XTheme>
              size="xs"
              iconOnly
              ariaLabel="Theme"
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'dim', label: 'Dim', icon: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              ]}
            />
          </div>
          <div className="hidden sm:block">
            <SegmentedControl<XTheme>
              size="xs"
              ariaLabel="Theme"
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'dim', label: 'Dim', icon: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              ]}
            />
          </div>

          {studioMode === 'profile' ? (
            <SegmentedControl<DeviceFilter>
              size="xs"
              iconOnly
              ariaLabel="Device"
              value={deviceFilter}
              onChange={setDeviceFilter}
              options={[
                { value: 'all', label: 'All devices', icon: <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'desktop', label: 'Desktop', icon: <Monitor className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'mobile', label: 'Mobile', icon: <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              ]}
            />
          ) : (
            <button
              type="button"
              onClick={() =>
                updatePostState({ liquidGlassEnabled: !postState.liquidGlassEnabled })
              }
              title="Toggle iOS 26 Liquid Glass bar"
              className={`inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border px-2 text-[11px] font-medium transition-colors duration-150 sm:gap-1.5 sm:px-2.5 ${
                postState.liquidGlassEnabled
                  ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
                  : 'border-[#1C1C20] bg-[#121215] text-[#71717A]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="sm:hidden">Glass</span>
              <span className="hidden sm:inline">Liquid Glass</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* B. LEFT INSPECTOR PANEL (Desktop static) */}
        <div className="hidden h-full lg:flex">
          {studioMode === 'profile' ? (
            <InspectorPanel
              media={media}
              identity={identity}
              content={content}
              diagnostics={diagnostics}
              activeTab={inspectorTab}
              onTabChange={setInspectorTab}
              onMediaChange={updateMedia}
              onIdentityChange={updateIdentity}
              onContentChange={updateContent}
              onUploadPfp={handleDirectUploadPfp}
              onUploadBanner={handleDirectUploadBanner}
              onUploadPostImage={handleUploadPostImage}
              onSelectSampleAvatar={handleSelectSampleAvatar}
              onRevertPfp={handleRevertPfp}
              onRevertBanner={handleRevertBanner}
              onRemovePostImage={() =>
                updateMedia({ postImageUrl: null, postImageName: null })
              }
              onResetIdentity={handleResetIdentity}
              onResetContent={handleResetContent}
            />
          ) : (
            <PostInspectorPanel
              state={postState}
              media={media}
              identity={identity}
              activeTab={inspectorTab}
              onTabChange={setInspectorTab}
              onChange={updatePostState}
              onIdentityChange={updateIdentity}
              onUploadPfp={handleDirectUploadPfp}
              onRevertPfp={handleRevertPfp}
              onSelectSampleAvatar={handleSelectSampleAvatar}
              onResetIdentity={handleResetIdentity}
              onArticleChange={updateArticle}
              onLinkCardChange={updateLinkCard}
              onQuotePostChange={updateQuotePost}
              onMetricsChange={updatePostMetrics}
              onAddCarouselFiles={handleAddCarouselFiles}
              onReplaceCarouselSlide={handleReplaceCarouselSlide}
              onDeleteCarouselSlide={handleDeleteCarouselSlide}
              onReorderCarouselSlides={handleReorderCarouselSlides}
              onUploadSingleMedia={handleUploadSingleMedia}
              onUploadArticleCover={handleUploadArticleCover}
              onUploadLinkImage={handleUploadLinkImage}
              onUploadQuoteImage={handleUploadQuoteImage}
              onResetSection={handleResetPostSection}
            />
          )}
        </div>

        {/* Mobile Drawer Inspector */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative z-10 flex h-full w-[300px] max-w-[88vw] flex-col border-r border-[#1C1C20] bg-[#0C0C0E]">
              <div className="flex items-center justify-between border-b border-[#1C1C20] px-4 py-3">
                <span className="text-[12px] font-medium text-[#FAFAFA]">
                  {studioMode === 'profile' ? 'Identity' : 'Posts'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close sidebar"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[#71717A] transition-colors hover:text-[#FAFAFA]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                {studioMode === 'profile' ? (
                  <InspectorPanel
                    media={media}
                    identity={identity}
                    content={content}
                    diagnostics={diagnostics}
                    activeTab={inspectorTab}
                    onTabChange={setInspectorTab}
                    onMediaChange={updateMedia}
                    onIdentityChange={updateIdentity}
                    onContentChange={updateContent}
                    onUploadPfp={handleDirectUploadPfp}
                    onUploadBanner={handleDirectUploadBanner}
                    onUploadPostImage={handleUploadPostImage}
                    onSelectSampleAvatar={handleSelectSampleAvatar}
                    onRevertPfp={handleRevertPfp}
                    onRevertBanner={handleRevertBanner}
                    onRemovePostImage={() =>
                      updateMedia({ postImageUrl: null, postImageName: null })
                    }
                    onResetIdentity={handleResetIdentity}
                    onResetContent={handleResetContent}
                  />
                ) : (
                  <PostInspectorPanel
                    state={postState}
                    media={media}
                    identity={identity}
                    activeTab={inspectorTab}
                    onTabChange={setInspectorTab}
                    onChange={updatePostState}
                    onIdentityChange={updateIdentity}
                    onUploadPfp={handleDirectUploadPfp}
                    onRevertPfp={handleRevertPfp}
                    onSelectSampleAvatar={handleSelectSampleAvatar}
                    onResetIdentity={handleResetIdentity}
                    onArticleChange={updateArticle}
                    onLinkCardChange={updateLinkCard}
                    onQuotePostChange={updateQuotePost}
                    onMetricsChange={updatePostMetrics}
                    onAddCarouselFiles={handleAddCarouselFiles}
                    onReplaceCarouselSlide={handleReplaceCarouselSlide}
                    onDeleteCarouselSlide={handleDeleteCarouselSlide}
                    onReorderCarouselSlides={handleReorderCarouselSlides}
                    onUploadSingleMedia={handleUploadSingleMedia}
                    onUploadArticleCover={handleUploadArticleCover}
                    onUploadLinkImage={handleUploadLinkImage}
                    onUploadQuoteImage={handleUploadQuoteImage}
                    onResetSection={handleResetPostSection}
                  />
                )}
              </div>
              <div className="flex shrink-0 items-center justify-between border-t border-[#1C1C20] bg-[#0C0C0E] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    handleResetAll();
                  }}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#71717A] transition-colors hover:text-[#FAFAFA]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Reset all</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="inline-flex h-7 items-center rounded-[7px] bg-[#FAFAFA] px-3.5 text-[12px] font-medium text-[#09090B] transition-colors hover:bg-[#E4E4E7]"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* C. GALLERY-QUIET PREVIEW STAGE */}
        <main className="xs-dot-grid xs-scroll min-w-0 flex-1 overflow-y-auto p-3 sm:p-8">
          {studioMode === 'profile' ? (
            <div className="mx-auto max-w-[1240px] space-y-4 sm:space-y-5">
              {/* Surface filter row: full-width equal segments on mobile, quiet tabs on sm+ */}
              <div className="flex items-center justify-between gap-2">
                <div className="grid w-full grid-cols-4 rounded-[10px] border border-[#1C1C20] bg-[#0C0C0E] p-0.5 sm:flex sm:w-auto sm:items-center sm:gap-1 sm:border-0 sm:bg-transparent sm:p-0">
                  {(
                    [
                      { value: 'all', label: 'All', mobileLabel: 'All' },
                      { value: 'profile', label: 'Profile', mobileLabel: 'Profile' },
                      { value: 'feed', label: 'Feed', mobileLabel: 'Feed' },
                      { value: 'micro', label: 'DMs & Micro', mobileLabel: 'Micro' },
                    ] as Array<{ value: ViewFilter; label: string; mobileLabel: string }>
                  ).map((opt) => {
                    const active = viewFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setViewFilter(opt.value)}
                        className={`rounded-[7px] px-2 py-1.5 text-center text-[12px] font-medium transition-colors duration-150 sm:px-2.5 sm:py-1 ${
                          active
                            ? 'bg-[#222227] text-[#FAFAFA] sm:bg-[#17171B]'
                            : 'text-[#71717A] hover:text-[#D4D4D8]'
                        }`}
                      >
                        <span className="sm:hidden">{opt.mobileLabel}</span>
                        <span className="hidden sm:inline">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                ref={boardRef}
                className="grid grid-cols-1 gap-4 sm:gap-7 md:grid-cols-2"
              >
                {visibleScreens.map((screen) => {
                  const overrideTheme = cardThemeOverrides[screen.id];
                  const activeTheme = overrideTheme ?? theme;
                  const isWide = Boolean(screen.wide);
                  const isDesktopProfile = screen.id === 'desktop-profile';

                  const rendered = renderXScreen(screen.id, {
                    media,
                    identity,
                    content,
                    theme: activeTheme,
                    showSafeZones,
                    onIdentityChange: updateIdentity,
                    onContentChange: updateContent,
                    onUploadPfp: handleDirectUploadPfp,
                    onUploadBanner: handleDirectUploadBanner,
                  });

                  return (
                    <section
                      key={screen.id}
                      className={`group flex flex-col overflow-hidden rounded-[16px] border border-[#1C1C20] bg-[#0C0C0E] transition-colors duration-150 hover:border-[#2C2C33] ${
                        isWide ? 'md:col-span-2' : ''
                      }`}
                    >
                      {/* Minimal 34px Card Header */}
                      <div
                        onDoubleClick={() => setFocusedScreen(screen.id)}
                        className="flex h-[34px] shrink-0 cursor-default items-center justify-between gap-2 border-b border-[#1C1C20] bg-[#0C0C0E] px-3.5"
                      >
                        <span className="truncate text-[12px] font-medium text-[#A1A1AA]">
                          {screen.title}
                        </span>

                        <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition-opacity duration-150 sm:opacity-35 sm:group-hover:opacity-100">
                          {screen.id !== 'stress-test' && (
                            <button
                              type="button"
                              onClick={() =>
                                setCardThemeOverrides((prev) => ({
                                  ...prev,
                                  [screen.id]: cycleThemeOverride(prev[screen.id], theme),
                                }))
                              }
                              title={
                                overrideTheme
                                  ? `Theme: ${overrideTheme} (click to cycle)`
                                  : 'Override card theme'
                              }
                              className={`inline-flex h-6 items-center gap-1 rounded-[6px] px-1.5 font-mono text-[10px] transition-colors duration-150 ${
                                overrideTheme
                                  ? 'bg-[#222227] text-[#FAFAFA]'
                                  : 'text-[#A1A1AA] hover:bg-[#17171B] hover:text-[#FAFAFA]'
                              }`}
                            >
                              <ThemeIcon theme={activeTheme} />
                              {overrideTheme && <span className="capitalize">{overrideTheme}</span>}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopyElement(cardRefs.current[screen.id] ?? null)}
                            title="Copy PNG"
                            aria-label={`Copy ${screen.title}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#17171B] hover:text-[#FAFAFA]"
                          >
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>

                          <button
                            type="button"
                            onClick={() => setFocusedScreen(screen.id)}
                            aria-label={`Maximize ${screen.title}`}
                            title="Maximize"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#17171B] hover:text-[#FAFAFA]"
                          >
                            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>

                      {/* Mockup Canvas Surface */}
                      <div
                        ref={(el) => {
                          cardRefs.current[screen.id] = el;
                        }}
                        className={`flex flex-1 items-center justify-center bg-[#09090B] ${
                          screen.id === 'mobile-profile'
                            ? 'p-3 sm:p-6'
                            : isDesktopProfile
                            ? 'p-2.5 sm:p-7'
                            : 'overflow-x-auto'
                        }`}
                      >
                        {isDesktopProfile ? (
                          <ScaledDesktopFrame targetWidth={600}>
                            {rendered}
                          </ScaledDesktopFrame>
                        ) : (
                          rendered
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          ) : (
            /* 2026 X Post Format Studio: Side-by-Side Desktop & Mobile iOS */
            <div className="mx-auto max-w-[1240px] space-y-4 sm:space-y-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-[#A1A1AA]">
                  {postState.format === 'carousel'
                    ? postState.carouselMode === 'carousel-2026'
                      ? 'Carousel'
                      : 'Legacy grid'
                    : postState.format === 'single-media'
                    ? 'Single media'
                    : postState.format === 'article'
                    ? postState.articleReaderView
                      ? 'Article reader'
                      : 'Article card'
                    : 'Link & quote'}
                </span>
                <button
                  type="button"
                  onClick={() => setPostFocusTarget('both')}
                  className="inline-flex h-7 items-center gap-1.5 rounded-[8px] border border-[#1C1C20] bg-[#0C0C0E] px-2.5 text-[11px] font-medium text-[#A1A1AA] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                >
                  <Maximize2 className="h-3 w-3" strokeWidth={1.5} />
                  <span>Focus</span>
                </button>
              </div>

              <div
                ref={postBoardRef}
                className="grid grid-cols-1 gap-4 sm:gap-7 xl:grid-cols-[minmax(0,1fr)_430px]"
              >
                {/* Desktop Timeline Column */}
                <section className="group flex flex-col overflow-hidden rounded-[16px] border border-[#1C1C20] bg-[#0C0C0E] transition-colors duration-150 hover:border-[#2C2C33]">
                  <div className="flex h-[34px] shrink-0 items-center justify-between gap-2 border-b border-[#1C1C20] bg-[#0C0C0E] px-3.5">
                    <span className="truncate text-[12px] font-medium text-[#A1A1AA]">
                      Desktop
                    </span>
                    <div className="flex items-center gap-0.5 opacity-70 transition-opacity duration-150 sm:opacity-35 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() =>
                          setPostCardThemeOverrides((prev) => ({
                            ...prev,
                            desktop: cycleThemeOverride(prev.desktop, theme),
                          }))
                        }
                        title="Override card theme"
                        className={`inline-flex h-6 items-center gap-1 rounded-[6px] px-1.5 font-mono text-[10px] transition-colors duration-150 ${
                          postCardThemeOverrides.desktop
                            ? 'bg-[#222227] text-[#FAFAFA]'
                            : 'text-[#A1A1AA] hover:bg-[#17171B] hover:text-[#FAFAFA]'
                        }`}
                      >
                        <ThemeIcon theme={postCardThemeOverrides.desktop ?? theme} />
                        {postCardThemeOverrides.desktop && (
                          <span className="capitalize">{postCardThemeOverrides.desktop}</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyElement(desktopPostCardRef.current)}
                        title="Copy PNG"
                        aria-label="Copy Desktop preview"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#17171B] hover:text-[#FAFAFA]"
                      >
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPostFocusTarget('desktop')}
                        aria-label="Maximize Desktop preview"
                        title="Maximize"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#17171B] hover:text-[#FAFAFA]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                  <div
                    ref={desktopPostCardRef}
                    className="flex flex-1 items-start justify-center bg-[#09090B] p-2.5 sm:p-7"
                  >
                    <ScaledDesktopFrame targetWidth={600}>
                      <DesktopPostColumn
                        media={media}
                        identity={identity}
                        postState={postState}
                        theme={postCardThemeOverrides.desktop ?? theme}
                        showSafeZones={showSafeZones}
                        onPostChange={updatePostState}
                        onIdentityChange={updateIdentity}
                        onArticleChange={updateArticle}
                        onLinkCardChange={updateLinkCard}
                        onQuotePostChange={updateQuotePost}
                        onMetricsChange={updatePostMetrics}
                        onUploadPfp={handleDirectUploadPfp}
                        onUploadSingleMedia={handleUploadSingleMedia}
                        onUploadArticleCover={handleUploadArticleCover}
                        onUploadLinkImage={handleUploadLinkImage}
                        onUploadQuoteImage={handleUploadQuoteImage}
                      />
                    </ScaledDesktopFrame>
                  </div>
                </section>

                {/* Mobile iOS 26 Frame */}
                <section className="group flex flex-col overflow-hidden rounded-[16px] border border-[#1C1C20] bg-[#0C0C0E] transition-colors duration-150 hover:border-[#2C2C33]">
                  <div className="flex h-[34px] shrink-0 items-center justify-between gap-2 border-b border-[#1C1C20] bg-[#0C0C0E] px-3.5">
                    <span className="truncate text-[12px] font-medium text-[#A1A1AA]">
                      Mobile iOS
                    </span>
                    <div className="flex items-center gap-0.5 opacity-70 transition-opacity duration-150 sm:opacity-35 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() =>
                          setPostCardThemeOverrides((prev) => ({
                            ...prev,
                            mobile: cycleThemeOverride(prev.mobile, theme),
                          }))
                        }
                        title="Override card theme"
                        className={`inline-flex h-6 items-center gap-1 rounded-[6px] px-1.5 font-mono text-[10px] transition-colors duration-150 ${
                          postCardThemeOverrides.mobile
                            ? 'bg-[#222227] text-[#FAFAFA]'
                            : 'text-[#A1A1AA] hover:bg-[#17171B] hover:text-[#FAFAFA]'
                        }`}
                      >
                        <ThemeIcon theme={postCardThemeOverrides.mobile ?? theme} />
                        {postCardThemeOverrides.mobile && (
                          <span className="capitalize">{postCardThemeOverrides.mobile}</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyElement(mobilePostCardRef.current)}
                        title="Copy PNG"
                        aria-label="Copy Mobile preview"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#17171B] hover:text-[#FAFAFA]"
                      >
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPostFocusTarget('mobile')}
                        aria-label="Maximize Mobile preview"
                        title="Maximize"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#17171B] hover:text-[#FAFAFA]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                  <div
                    ref={mobilePostCardRef}
                    className="flex flex-1 items-start justify-center bg-[#09090B] p-3 sm:p-6"
                  >
                    <MobilePostFrame
                      media={media}
                      identity={identity}
                      postState={postState}
                      theme={postCardThemeOverrides.mobile ?? theme}
                      showSafeZones={showSafeZones}
                      onPostChange={updatePostState}
                      onIdentityChange={updateIdentity}
                      onArticleChange={updateArticle}
                      onLinkCardChange={updateLinkCard}
                      onQuotePostChange={updateQuotePost}
                      onMetricsChange={updatePostMetrics}
                      onUploadPfp={handleDirectUploadPfp}
                      onUploadSingleMedia={handleUploadSingleMedia}
                      onUploadArticleCover={handleUploadArticleCover}
                      onUploadLinkImage={handleUploadLinkImage}
                      onUploadQuoteImage={handleUploadQuoteImage}
                    />
                  </div>
                </section>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Maximize / Focus Inspection Modal (Profile Mode) */}
      {focusedScreen && (
        <FocusModal
          screenId={focusedScreen}
          media={media}
          identity={identity}
          content={content}
          theme={cardThemeOverrides[focusedScreen] ?? theme}
          showSafeZones={showSafeZones}
          onThemeChange={(nextTheme) =>
            setCardThemeOverrides((prev) => ({ ...prev, [focusedScreen]: nextTheme }))
          }
          onToggleSafeZones={() => setShowSafeZones((s) => !s)}
          onNavigate={setFocusedScreen}
          onClose={() => setFocusedScreen(null)}
          onNotify={notify}
          onIdentityChange={updateIdentity}
          onContentChange={updateContent}
          onUploadPfp={handleUploadPfp}
          onUploadBanner={handleUploadBanner}
        />
      )}

      {/* Maximize / Focus Inspection Modal (2026 Post Formats Mode) */}
      {postFocusTarget && (
        <PostFormatFocusModal
          target={postFocusTarget}
          media={media}
          identity={identity}
          postState={postState}
          theme={
            postFocusTarget === 'desktop'
              ? postCardThemeOverrides.desktop ?? theme
              : postFocusTarget === 'mobile'
              ? postCardThemeOverrides.mobile ?? theme
              : theme
          }
          showSafeZones={showSafeZones}
          onTargetChange={setPostFocusTarget}
          onThemeChange={(nextTheme) => {
            if (postFocusTarget === 'desktop') {
              setPostCardThemeOverrides((prev) => ({ ...prev, desktop: nextTheme }));
            } else if (postFocusTarget === 'mobile') {
              setPostCardThemeOverrides((prev) => ({ ...prev, mobile: nextTheme }));
            } else {
              setTheme(nextTheme);
            }
          }}
          onToggleSafeZones={() => setShowSafeZones((s) => !s)}
          onPostChange={updatePostState}
          onIdentityChange={updateIdentity}
          onArticleChange={updateArticle}
          onLinkCardChange={updateLinkCard}
          onQuotePostChange={updateQuotePost}
          onMetricsChange={updatePostMetrics}
          onUploadPfp={handleUploadPfp}
          onUploadSingleMedia={handleUploadSingleMedia}
          onUploadArticleCover={handleUploadArticleCover}
          onUploadLinkImage={handleUploadLinkImage}
          onUploadQuoteImage={handleUploadQuoteImage}
          onClose={() => setPostFocusTarget(null)}
          onNotify={notify}
        />
      )}

      <Toast message={toast} />
    </div>
  );
}
