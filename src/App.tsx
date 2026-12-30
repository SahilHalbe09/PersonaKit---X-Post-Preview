/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ArticleData,
  AvatarSampleKey,
  CarouselSlide,
  DeviceFilter,
  LinkCardData,
  MediaAssetState,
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
  DEFAULT_POST_METRICS,
  DEFAULT_POST_TEXT_LONG,
  DEFAULT_PROFILE_IDENTITY,
  DEFAULT_SAMPLE_CONTENT,
  POST_FORMAT_STORAGE_KEY,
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
import { deleteIdbValue, loadIdbValue, saveIdbValue } from './utils/idbStorage';
import { Toast } from './components/ui/Controls';
import { InfiniteCanvasStudio } from './components/canvas/InfiniteCanvasStudio';
import { LandingPage } from './components/xstage/LandingPage';

const IDB_MEDIA_KEY = 'xstage_media_v1';
const IDB_POST_MEDIA_KEY = 'xstage_post_media_v1';

interface PersistedPostMedia {
  carouselSlides?: CarouselSlide[];
  singleMedia?: PostStudioState['singleMedia'];
  articleCover?: { url: string; name: string; width: number; height: number };
  linkImage?: { url: string; name: string };
  quoteImage?: { url: string | null; name: string | null };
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
  const defaultMedia = useMemo(() => createDefaultMedia(), []);

  const [route, setRoute] = useState<AppRoute>(initialRouteRef.current.route);
  const [studioMode, setStudioMode] = useState<StudioMode>(initialRouteRef.current.mode);
  const [theme, setTheme] = useState<XTheme>(initialRef.current.theme);
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>(initialRef.current.deviceFilter);
  const [viewFilter, setViewFilter] = useState<ViewFilter>(initialRef.current.viewFilter);
  const [showSafeZones, setShowSafeZones] = useState<boolean>(initialRef.current.showSafeZones);

  const [media, setMedia] = useState<MediaAssetState>(initialRef.current.media);
  const [identity, setIdentity] = useState<ProfileIdentity>(initialRef.current.identity);
  const [content, setContent] = useState<SampleContent>(initialRef.current.content);
  const [postState, setPostState] = useState<PostStudioState>(initialPostRef.current);

  const [diagnostics, setDiagnostics] = useState<EdgeDiagnostics>(INITIAL_DIAGNOSTICS);
  const [toast, setToast] = useState<string | null>(null);
  const [idbHydrated, setIdbHydrated] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const didEditMediaRef = useRef(false);
  const didEditPostMediaRef = useRef(false);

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

  // Hydrate full-resolution uploaded images from IndexedDB (bypasses ~5MB localStorage ceiling)
  useEffect(() => {
    let active = true;
    Promise.all([
      loadIdbValue<MediaAssetState>(IDB_MEDIA_KEY),
      loadIdbValue<PersistedPostMedia>(IDB_POST_MEDIA_KEY),
    ]).then(([savedMedia, savedPostMedia]) => {
      if (!active) return;
      if (savedMedia && !didEditMediaRef.current) {
        setMedia((prev) => ({
          ...prev,
          pfpUrl: savedMedia.pfpUrl || prev.pfpUrl,
          pfpName: savedMedia.pfpName || prev.pfpName,
          pfpSample: savedMedia.pfpSample ?? prev.pfpSample,
          pfpWidth: savedMedia.pfpWidth || prev.pfpWidth,
          pfpHeight: savedMedia.pfpHeight || prev.pfpHeight,
          pfpZoom: savedMedia.pfpZoom ?? prev.pfpZoom,
          pfpPanX: savedMedia.pfpPanX ?? prev.pfpPanX,
          pfpPanY: savedMedia.pfpPanY ?? prev.pfpPanY,
          bannerUrl: savedMedia.bannerUrl || prev.bannerUrl,
          bannerName: savedMedia.bannerName || prev.bannerName,
          bannerIsCustom: savedMedia.bannerIsCustom ?? prev.bannerIsCustom,
          bannerWidth: savedMedia.bannerWidth || prev.bannerWidth,
          bannerHeight: savedMedia.bannerHeight || prev.bannerHeight,
          bannerZoom: savedMedia.bannerZoom ?? prev.bannerZoom,
          bannerPanX: savedMedia.bannerPanX ?? prev.bannerPanX,
          bannerPanY: savedMedia.bannerPanY ?? prev.bannerPanY,
          postImageUrl: savedMedia.postImageUrl ?? prev.postImageUrl,
          postImageName: savedMedia.postImageName ?? prev.postImageName,
        }));
      }
      if (savedPostMedia && !didEditPostMediaRef.current) {
        setPostState((prev) => ({
          ...prev,
          carouselSlides:
            savedPostMedia.carouselSlides && savedPostMedia.carouselSlides.length >= 2
              ? savedPostMedia.carouselSlides
              : prev.carouselSlides,
          singleMedia: savedPostMedia.singleMedia ?? prev.singleMedia,
          article: savedPostMedia.articleCover
            ? {
                ...prev.article,
                coverUrl: savedPostMedia.articleCover.url,
                coverName: savedPostMedia.articleCover.name,
                coverWidth: savedPostMedia.articleCover.width,
                coverHeight: savedPostMedia.articleCover.height,
              }
            : prev.article,
          linkCard: savedPostMedia.linkImage
            ? {
                ...prev.linkCard,
                imageUrl: savedPostMedia.linkImage.url,
                imageName: savedPostMedia.linkImage.name,
              }
            : prev.linkCard,
          quotePost: savedPostMedia.quoteImage
            ? {
                ...prev.quotePost,
                imageUrl: savedPostMedia.quoteImage.url,
                imageName: savedPostMedia.quoteImage.name,
              }
            : prev.quotePost,
        }));
      }
      setIdbHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist full-resolution media assets in IndexedDB
  useEffect(() => {
    if (!idbHydrated) return;
    void saveIdbValue<MediaAssetState>(IDB_MEDIA_KEY, media);
  }, [idbHydrated, media]);

  useEffect(() => {
    if (!idbHydrated) return;
    void saveIdbValue<PersistedPostMedia>(IDB_POST_MEDIA_KEY, {
      carouselSlides: postState.carouselSlides,
      singleMedia: postState.singleMedia,
      articleCover: {
        url: postState.article.coverUrl,
        name: postState.article.coverName,
        width: postState.article.coverWidth,
        height: postState.article.coverHeight,
      },
      linkImage: {
        url: postState.linkCard.imageUrl,
        name: postState.linkCard.imageName,
      },
      quoteImage: {
        url: postState.quotePost.imageUrl,
        name: postState.quotePost.imageName,
      },
    });
  }, [
    idbHydrated,
    postState.carouselSlides,
    postState.singleMedia,
    postState.article.coverUrl,
    postState.article.coverName,
    postState.article.coverWidth,
    postState.article.coverHeight,
    postState.linkCard.imageUrl,
    postState.linkCard.imageName,
    postState.quotePost.imageUrl,
    postState.quotePost.imageName,
  ]);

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
      const { carouselSlides: _slides, singleMedia: _single, ...persistable } = postState;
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
      // Ignore quota errors for large custom images
    }
  }, [postState]);

  const updateMedia = useCallback((patch: Partial<MediaAssetState>) => {
    didEditMediaRef.current = true;
    setMedia((prev) => ({ ...prev, ...patch }));
  }, []);
  const updateIdentity = useCallback(
    (patch: Partial<ProfileIdentity>) => setIdentity((prev) => ({ ...prev, ...patch })),
    []
  );
  const updateContent = useCallback(
    (patch: Partial<SampleContent>) => setContent((prev) => ({ ...prev, ...patch })),
    []
  );
  const updatePostState = useCallback(
    (patch: Partial<PostStudioState>) => setPostState((prev) => ({ ...prev, ...patch })),
    []
  );
  const updateArticle = useCallback((patch: Partial<ArticleData>) => {
    if ('coverUrl' in patch) didEditPostMediaRef.current = true;
    setPostState((prev) => ({ ...prev, article: { ...prev.article, ...patch } }));
  }, []);
  const updateLinkCard = useCallback((patch: Partial<LinkCardData>) => {
    if ('imageUrl' in patch) didEditPostMediaRef.current = true;
    setPostState((prev) => ({ ...prev, linkCard: { ...prev.linkCard, ...patch } }));
  }, []);
  const updateQuotePost = useCallback((patch: Partial<QuotePostData>) => {
    if ('imageUrl' in patch) didEditPostMediaRef.current = true;
    setPostState((prev) => ({ ...prev, quotePost: { ...prev.quotePost, ...patch } }));
  }, []);
  const updatePostMetrics = useCallback(
    (patch: Partial<PostMetrics>) =>
      setPostState((prev) => ({ ...prev, metrics: { ...prev.metrics, ...patch } })),
    []
  );

  const handleAddCarouselFiles = useCallback(
    async (files: FileList | File[]) => {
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
        didEditPostMediaRef.current = true;
        setPostState((prev) => ({
          ...prev,
          carouselSlides: [...prev.carouselSlides, ...loaded],
          activeSlideIndex: prev.carouselSlides.length,
        }));
        notify(`Added ${loaded.length} slide${loaded.length > 1 ? 's' : ''} to carousel`);
      } catch {
        notify('Could not read one or more slide images');
      }
    },
    [notify, postState.carouselSlides.length]
  );

  const handleReplaceCarouselSlide = useCallback(
    async (index: number, file: File) => {
      try {
        const { url, width, height } = await readImageDimensions(file);
        didEditPostMediaRef.current = true;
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
    },
    [notify]
  );

  const handleDeleteCarouselSlide = useCallback(
    (index: number) => {
      didEditPostMediaRef.current = true;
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
    },
    [notify]
  );

  const handleReorderCarouselSlides = useCallback((fromIndex: number, toIndex: number) => {
    didEditPostMediaRef.current = true;
    setPostState((prev) => {
      const next = [...prev.carouselSlides];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);
      return { ...prev, carouselSlides: next, activeSlideIndex: toIndex };
    });
  }, []);

  const handleUploadSingleMedia = useCallback(
    async (file: File) => {
      try {
        const { url, width, height } = await readImageDimensions(file);
        didEditPostMediaRef.current = true;
        setPostState((prev) => ({
          ...prev,
          singleMedia: { ...prev.singleMedia, url, name: file.name, width, height },
        }));
        notify('Single media image updated');
      } catch {
        notify('Could not read media image');
      }
    },
    [notify]
  );

  const handleUploadArticleCover = useCallback(
    async (file: File) => {
      try {
        const { url, width, height } = await readImageDimensions(file);
        updateArticle({
          coverUrl: url,
          coverName: file.name,
          coverWidth: width,
          coverHeight: height,
        });
        notify('Article cover updated');
      } catch {
        notify('Could not read cover image');
      }
    },
    [notify, updateArticle]
  );

  const handleUploadLinkImage = useCallback(
    async (file: File) => {
      try {
        const { url } = await readImageDimensions(file);
        updateLinkCard({ imageUrl: url, imageName: file.name });
        notify('Link card image updated');
      } catch {
        notify('Could not read link card image');
      }
    },
    [notify, updateLinkCard]
  );

  const handleUploadQuoteImage = useCallback(
    async (file: File) => {
      try {
        const { url } = await readImageDimensions(file);
        updateQuotePost({ imageUrl: url, imageName: file.name });
        notify('Quote thumbnail updated');
      } catch {
        notify('Could not read quote thumbnail');
      }
    },
    [notify, updateQuotePost]
  );

  const handleUploadPfp = useCallback(
    async (file: File) => {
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
        notify('Avatar synced across canvas');
      } catch {
        notify('Could not read uploaded avatar image');
      }
    },
    [notify, updateMedia]
  );

  const handleUploadBanner = useCallback(
    async (file: File) => {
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
        notify('Banner updated live');
      } catch {
        notify('Could not read uploaded banner image');
      }
    },
    [notify, updateMedia]
  );

  const handleUploadPostImage = useCallback(
    async (file: File) => {
      try {
        const { url } = await readImageDimensions(file);
        updateMedia({ postImageUrl: url, postImageName: file.name });
        notify('Attached to feed post');
      } catch {
        notify('Could not read attachment image');
      }
    },
    [notify, updateMedia]
  );

  const handleSelectSampleAvatar = useCallback(
    (key: AvatarSampleKey) => {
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
    },
    [updateMedia]
  );

  const handleRevertPfp = useCallback(() => {
    handleSelectSampleAvatar('default');
    notify('Avatar reset');
  }, [handleSelectSampleAvatar, notify]);

  const handleRevertBanner = useCallback(() => {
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
    notify('Banner reset');
  }, [notify, updateMedia]);

  const handleRemovePostImage = useCallback(() => {
    updateMedia({ postImageUrl: null, postImageName: null });
    notify('Feed image removed');
  }, [notify, updateMedia]);

  const handleResetIdentity = useCallback(() => {
    setIdentity(DEFAULT_PROFILE_IDENTITY);
    notify('Profile identity reset');
  }, [notify]);

  const handleResetContent = useCallback(() => {
    setContent(DEFAULT_SAMPLE_CONTENT);
    notify('Sample content reset');
  }, [notify]);

  const handleResetAll = useCallback(() => {
    didEditMediaRef.current = true;
    didEditPostMediaRef.current = true;
    setTheme('dark');
    setDeviceFilter('all');
    setViewFilter('all');
    setShowSafeZones(false);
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
    void deleteIdbValue(IDB_MEDIA_KEY);
    void deleteIdbValue(IDB_POST_MEDIA_KEY);
    notify('All settings reset');
  }, [notify]);

  return (
    <>
      {route === 'landing' ? (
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
      ) : (
        <InfiniteCanvasStudio
          initialMode={studioMode}
          media={media}
          defaultMedia={defaultMedia}
          identity={identity}
          content={content}
          postState={postState}
          theme={theme}
          showSafeZones={showSafeZones}
          diagnostics={diagnostics}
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
        />
      )}
      <Toast message={toast} />
    </>
  );
}
