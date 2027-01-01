import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileImage,
  Files,
  Hand,
  HelpCircle,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minus,
  Monitor,
  Moon,
  MousePointer2,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Rows3,
  Scan,
  Search,
  Sun,
  Sunset,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ArticleData,
  AvatarSampleKey,
  CompareBoardState,
  CompareMediaSlot,
  ComparePostFormat,
  CompareVariant,
  CompareVariantOverrides,
  CompareVariantStatus,
  LinkCardData,
  MediaAssetState,
  MediaTransform,
  PostFormatId,
  PostMetrics,
  PostStudioState,
  ProfileIdentity,
  QuotePostData,
  SampleContent,
  StudioMode,
  XTheme,
} from '../../types';
import { resolveVariantMediaTransform } from '../../types';
import {
  classifyAspectRoute,
  clipboardEventHasImage,
  extractImagesFromClipboardEvent,
  readImagesFromSystemClipboard,
  type ExtractedClipboardImage,
} from '../../utils/clipboardImages';
import type { EdgeDiagnostics } from '../../utils/contrastChecker';
import {
  buildExportSlug,
  captureMultipleFramesCombinedBlob,
  captureSeparateFrameBlobs,
  captureSingleFrameBlob,
  copyMultipleFramesToClipboard,
  copySingleFrameToClipboard,
  downloadDataUrl,
  exportMultipleFramesCombinedPng,
  exportSeparateFramesPng,
  exportSingleFramePng,
  renderCroppedAssetBlob,
  renderCroppedAssetPng,
  type ExportScale,
  type FrameExportItem,
  type MultiExportLayout,
} from '../../utils/exportPng';
import {
  disconnectDrive,
  DriveError,
  getActiveDriveClientId,
  GOOGLE_DRIVE_EXPORT_ENABLED,
  isDriveConnected,
  saveBlobsToGoogleDrive,
  setRuntimeDriveClientId,
  subscribeDriveState,
} from '../../utils/googleDrive';
import {
  CATEGORY_ORDER,
  formatBindingParts,
  getCommandDisplayParts,
  getCommandTooltip,
  loadRecentCommandIds,
  matchesBinding,
  recordRecentCommandId,
  type StudioCommand,
} from '../../utils/shortcuts';
import {
  dismissMediaHint,
  getTutorialStatus,
  hasUsedCustomMedia,
  hasUsedInlineEdit,
  isMediaHintDismissed,
  markCustomMediaUsed,
  markInlineEditUsed,
  resetAllOnboardingState,
  setTutorialStatus,
} from '../../utils/onboarding';
import { AnchoredPortalMenu } from '../ui/AnchoredPortalMenu';
import { ConfirmDialog, type ConfirmRequest } from '../ui/ConfirmDialog';
import { SegmentedControl } from '../ui/Controls';
import { DesktopPostColumn, MobilePostFrame } from '../xstage/PostFormatScreens';
import {
  DesktopProfileScreen,
  DirectMessagesScreen,
  HomeFeedScreen,
  HoverCardScreen,
  MobileProfileScreen,
  ReplyThreadScreen,
  StressTestScreen,
  WhoToFollowScreen,
} from '../xstage/XScreens';
import { CanvasDockPopovers, type DockPopoverId } from './CanvasDockPopovers';
import { CommandPalette } from './CommandPalette';
import { CompareBoardSection } from './CompareBoardSection';
import { InteractiveTutorial, STUDIO_TOUR_STEPS } from './InteractiveTutorial';
import {
  CANVAS_FRAME_HEADER_HEIGHT,
  CANVAS_FRAME_MAP,
  CANVAS_FRAMES,
  CANVAS_SECTIONS,
  clampZoom,
  computeCompareSectionBounds,
  computeFitCamera,
  getBoundsForFrames,
  getFrameRect,
  getVisibleCompareVariants,
  unionRects,
  type CanvasFrameId,
  type CanvasSectionId,
  type Point,
  type Rect,
} from './canvasLayout';
import type { AppThemePreference, ResolvedAppTheme } from '../../hooks/useAppTheme';
import { isMacPlatform } from '../../hooks/useStudioHistory';

type CanvasTool = 'select' | 'hand';
type CameraTab = 'all' | CanvasSectionId;

export interface SmartImportNotice {
  file: File;
  assigned: 'avatar' | 'banner' | 'carousel';
  message: string;
}

interface InfiniteCanvasStudioProps {
  initialMode: StudioMode;
  media: MediaAssetState;
  defaultMedia: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  postState: PostStudioState;
  framePositions: Record<CanvasFrameId, Point>;
  frameThemeOverrides: Partial<Record<CanvasFrameId, XTheme>>;
  compareMode: 'A' | 'B';
  theme: XTheme;
  appThemePref: AppThemePreference;
  resolvedAppTheme: ResolvedAppTheme;
  onSetAppTheme: (pref: AppThemePreference) => void;
  onToggleAppTheme: () => void;
  showSafeZones: boolean;
  diagnostics: EdgeDiagnostics;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  onUndo: () => boolean;
  onRedo: () => boolean;
  onFlushPendingHistory: () => void;
  onFrameDragStart: (label: string) => void;
  onFrameDragMove: (updates: Partial<Record<CanvasFrameId, Point>>) => void;
  onFrameDragEnd: () => void;
  onSetFrameThemeOverride: (
    frameIds: CanvasFrameId[],
    label: string,
    nextTheme: XTheme | undefined
  ) => void;
  onCompareModeChange: (mode: 'A' | 'B') => void;
  onTidyLayout: () => void;
  onMediaSliderStart: (label: string) => void;
  onMediaSliderEnd: () => void;
  onGoHome: () => void;
  onThemeChange: (theme: XTheme) => void;
  onToggleSafeZones: () => void;
  onModeUrlSync: (mode: StudioMode) => void;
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
  onSelectSampleAvatar: (key: AvatarSampleKey) => void;
  onRevertPfp: () => void;
  onRevertBanner: () => void;
  onRemovePostImage: () => void;
  onAddCarouselFiles: (files: FileList | File[]) => void;
  onReplaceCarouselSlide: (index: number, file: File) => void;
  onDeleteCarouselSlide: (index: number) => void;
  onReorderCarouselSlides: (fromIndex: number, toIndex: number) => void;
  onUploadSingleMedia: (file: File) => void;
  onUploadArticleCover: (file: File) => void;
  onUploadLinkImage: (file: File) => void;
  onUploadQuoteImage: (file: File) => void;
  onResetIdentity: () => void;
  onResetContent: () => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
  compareState: CompareBoardState;
  onUpdateCompareConfig: (patch: Partial<CompareBoardState>) => void;
  onAddCompareVariant: () => void;
  onUpdateCompareVariant: (
    variantId: string,
    patch: {
      label?: string;
      status?: CompareVariantStatus;
      formatType?: ComparePostFormat;
      overrides?: Partial<CompareVariantOverrides>;
    },
    discrete?: boolean
  ) => void;
  onDuplicateCompareVariant: (variantId: string) => void;
  onDeleteCompareVariant: (variantId: string) => void;
  onClearEliminatedVariants: () => void;
  onResetCompareBoard: () => void;
  onSpawnThemeMatrix: () => void;
  onSpawnFormatMatrix: () => void;
  onSplitBulkCopyToVariants: (slot: 'postText' | 'bio' | 'displayName', rawText: string) => void;
  onUploadVariantMedia: (
    variantId: string,
    slot: CompareMediaSlot,
    file: File,
    targetVariantIds?: string[]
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
  onApplyVariantToStudio: (variantId: string) => void;
  onAddCompareFiles: (files: FileList | File[]) => void;
  onCreateVariantsFromImages: (images: ExtractedClipboardImage[]) => void;
  onApplyImagesToVariant: (
    variantIdOrIds: string | string[],
    images: ExtractedClipboardImage[],
    explicitSlot?: CompareMediaSlot
  ) => void;
  onMoveCarouselSlidesToCompare: (images: ExtractedClipboardImage[]) => void;
  onPasteAvatar: (img: ExtractedClipboardImage) => void;
  onPasteBanner: (img: ExtractedClipboardImage) => void;
  onPastePostImage: (img: ExtractedClipboardImage) => void;
  onPasteCarouselImages: (images: ExtractedClipboardImage[]) => void;
}

// Shortcuts are driven solely by the unified `studioCommands` registry below.

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function readFileDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth || 1, height: img.naturalHeight || 1 };
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 1, height: 1 });
    };
    img.src = url;
  });
}

function ThemeMiniIcon({ theme }: { theme: XTheme }) {
  if (theme === 'light') return <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />;
  if (theme === 'dim') return <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} />;
  return <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />;
}

function GoogleDriveIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 87.3 78" className={className} aria-hidden="true">
      <path
        d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8H0c0 1.55.4 3.1 1.2 4.5l5.4 9.35z"
        fill="#0066DA"
      />
      <path
        d="M43.65 25L29.9 1.2c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44A9.06 9.06 0 0 0 0 53h27.5L43.65 25z"
        fill="#00AC47"
      />
      <path
        d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.5 7.9 12.3z"
        fill="#EA4335"
      />
      <path
        d="M43.65 25L57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2L43.65 25z"
        fill="#00832D"
      />
      <path
        d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2L59.8 53z"
        fill="#2684FC"
      />
      <path
        d="M73.4 26.5l-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25l16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5L73.4 26.5z"
        fill="#FFBA00"
      />
    </svg>
  );
}

type DriveToastState =
  | { kind: 'uploading'; message: string }
  | { kind: 'success'; message: string; link: string; isFolder: boolean }
  | { kind: 'error'; message: string; canRetry: boolean };

type DriveActionKind =
  | { type: 'single'; frameId: CanvasFrameId }
  | { type: 'multi-combined'; layout: MultiExportLayout }
  | { type: 'multi-separate' }
  | { type: 'section-board' }
  | { type: 'cropped-assets' }
  | { type: 'compare-variants'; variants: CompareVariant[]; label: string };

interface PasteRerouteToast {
  images: ExtractedClipboardImage[];
  assigned: 'avatar' | 'banner' | 'post' | 'carousel' | 'compare';
  message: string;
  isMultiCarousel?: boolean;
}

export function InfiniteCanvasStudio({
  initialMode,
  media,
  defaultMedia,
  identity,
  content,
  postState,
  framePositions,
  frameThemeOverrides,
  compareMode,
  theme,
  appThemePref,
  resolvedAppTheme,
  onSetAppTheme,
  onToggleAppTheme,
  showSafeZones,
  diagnostics,
  canUndo,
  canRedo,
  undoLabel,
  redoLabel,
  onUndo,
  onRedo,
  onFlushPendingHistory,
  onFrameDragStart,
  onFrameDragMove,
  onFrameDragEnd,
  onSetFrameThemeOverride,
  onCompareModeChange,
  onTidyLayout,
  onMediaSliderStart,
  onMediaSliderEnd,
  onGoHome,
  onThemeChange,
  onToggleSafeZones,
  onModeUrlSync,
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
  onSelectSampleAvatar,
  onRevertPfp,
  onRevertBanner,
  onRemovePostImage,
  onAddCarouselFiles,
  onReplaceCarouselSlide,
  onDeleteCarouselSlide,
  onReorderCarouselSlides,
  onUploadSingleMedia,
  onUploadArticleCover,
  onUploadLinkImage,
  onUploadQuoteImage,
  onResetIdentity,
  onResetContent,
  onResetAll,
  onNotify,
  compareState,
  onUpdateCompareConfig,
  onAddCompareVariant,
  onUpdateCompareVariant,
  onDuplicateCompareVariant,
  onDeleteCompareVariant,
  onClearEliminatedVariants,
  onResetCompareBoard,
  onSpawnThemeMatrix,
  onSpawnFormatMatrix,
  onSplitBulkCopyToVariants,
  onUploadVariantMedia,
  onClearVariantMediaSlot,
  onResetVariantMediaSlot,
  onUpdateVariantSlides,
  onVariantTransformStart,
  onVariantTransformEnd,
  onUpdateVariantTransform,
  onResetVariantTransform,
  onApplyVariantToStudio,
  onAddCompareFiles,
  onCreateVariantsFromImages,
  onApplyImagesToVariant,
  onMoveCarouselSlidesToCompare,
  onPasteAvatar,
  onPasteBanner,
  onPastePostImage,
  onPasteCarouselImages,
}: InfiniteCanvasStudioProps) {
  const isMac = useMemo(() => isMacPlatform(), []);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const exportSurfaceRefs = useRef<Partial<Record<CanvasFrameId, HTMLDivElement | null>>>({});
  const compareExportSurfaceRefs = useRef<Record<string, HTMLElement | null>>({});
  const exportBtnRef = useRef<HTMLDivElement | null>(null);
  const singleExportBtnRef = useRef<HTMLDivElement | null>(null);
  const multiExportBtnRef = useRef<HTMLDivElement | null>(null);
  const zoomBtnRef = useRef<HTMLButtonElement | null>(null);
  const appThemeBtnRef = useRef<HTMLButtonElement | null>(null);
  const shortcutsBtnRef = useRef<HTMLButtonElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const dragDepthRef = useRef(0);
  const animTimerRef = useRef<number | null>(null);

  // Camera state (never tracked in Undo history)
  const [camera, setCamera] = useState({ panX: 40, panY: 80, zoom: 0.65 });
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const [cameraAnimating, setCameraAnimating] = useState(false);

  // Frame height measurements & UI state
  const [measuredHeights, setMeasuredHeights] = useState<Partial<Record<CanvasFrameId, number>>>({});
  const [tidyAnimating, setTidyAnimating] = useState(false);

  // Interactive states (never tracked in Undo history)
  const [tool, setTool] = useState<CanvasTool>('select');
  const [spaceDown, setSpaceDown] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [selectedFrameIds, setSelectedFrameIds] = useState<CanvasFrameId[]>([]);
  const selectedFrameIdsRef = useRef<CanvasFrameId[]>(selectedFrameIds);
  selectedFrameIdsRef.current = selectedFrameIds;
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [activeCameraTab, setActiveCameraTab] = useState<CameraTab>(
    initialMode === 'post-formats' ? 'posts' : 'identity'
  );
  const [openPopover, setOpenPopover] = useState<DockPopoverId | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [singleExportMenuOpen, setSingleExportMenuOpen] = useState(false);
  const [multiExportMenuOpen, setMultiExportMenuOpen] = useState(false);
  const [exportScale, setExportScale] = useState<ExportScale>(3);
  const [exportTransparent, setExportTransparent] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [appThemeMenuOpen, setAppThemeMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [dragOverCanvas, setDragOverCanvas] = useState(false);
  const [smartImport, setSmartImport] = useState<SmartImportNotice | null>(null);
  const smartTimerRef = useRef<number | null>(null);
  const [pasteToast, setPasteToast] = useState<PasteRerouteToast | null>(null);
  const pasteToastTimerRef = useRef<number | null>(null);
  const pasteToastHoveredRef = useRef(false);
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([]);
  const selectedVariantIdsRef = useRef<string[]>(selectedVariantIds);
  selectedVariantIdsRef.current = selectedVariantIds;
  const activeCameraTabRef = useRef<CameraTab>(activeCameraTab);
  activeCameraTabRef.current = activeCameraTab;
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [recentCommandIds, setRecentCommandIds] = useState<string[]>(() => loadRecentCommandIds());
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmRequest | null>(null);
  const pendingConfirmRef = useRef<ConfirmRequest | null>(null);
  pendingConfirmRef.current = pendingConfirm;
  const confirmOpenRef = useRef(false);
  confirmOpenRef.current = pendingConfirm !== null;
  const [overlayDismissTick, setOverlayDismissTick] = useState(0);
  const [exporting, setExporting] = useState(false);

  // Interactive Tutorial & disappearing contextual micro-hints (isolated from Undo/Redo history)
  const [tourOpen, setTourOpen] = useState(false);
  const [tourMinimized, setTourMinimized] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [tourStepCompleted, setTourStepCompleted] = useState(false);
  const [mediaUsed, setMediaUsed] = useState(() => hasUsedCustomMedia());
  const [mediaHintDismissed, setMediaHintDismissed] = useState(() => isMediaHintDismissed());
  const [inlineEdited, setInlineEdited] = useState(() => hasUsedInlineEdit());
  const [mediaActionTick, setMediaActionTick] = useState(0);
  const [inlineEditTick, setInlineEditTick] = useState(0);
  const tourOpenRef = useRef(tourOpen);
  tourOpenRef.current = tourOpen;
  const tourMinimizedRef = useRef(tourMinimized);
  tourMinimizedRef.current = tourMinimized;
  const tourStepIndexRef = useRef(tourStepIndex);
  tourStepIndexRef.current = tourStepIndex;
  const tourBaselineRef = useRef({
    mediaTick: 0,
    inlineTick: 0,
    cameraTab: 'identity' as CameraTab,
    panX: 0,
    panY: 0,
    zoom: 1,
    theme: theme,
    safeZones: showSafeZones,
  });
  const mediaSnapRef = useRef<string>('');
  const mountTimeRef = useRef<number>(Date.now());
  const tourAutoAdvanceTimerRef = useRef<number | null>(null);
  const clearTourAutoAdvance = useCallback(() => {
    if (tourAutoAdvanceTimerRef.current !== null) {
      window.clearTimeout(tourAutoAdvanceTimerRef.current);
      tourAutoAdvanceTimerRef.current = null;
    }
  }, []);

  // First-visit interactive tour auto-launch (~400ms settle delay)
  useEffect(() => {
    if (getTutorialStatus() !== null) return;
    const t = window.setTimeout(() => {
      setTourStepIndex(0);
      setTourStepCompleted(false);
      setTourMinimized(false);
      setTourOpen(true);
    }, 420);
    return () => window.clearTimeout(t);
  }, []);

  // Listen for inline double-click edits across all X mockup frames
  useEffect(() => {
    const onInlineEdit = () => {
      markInlineEditUsed();
      setInlineEdited(true);
      setInlineEditTick((n) => n + 1);
    };
    window.addEventListener('xstage:inline-edit', onInlineEdit);
    return () => window.removeEventListener('xstage:inline-edit', onInlineEdit);
  }, []);

  // Detect any custom image upload or paste (global media, post formats, or Compare overrides)
  useEffect(() => {
    const snap = JSON.stringify({
      pfp: media.pfpUrl,
      banner: media.bannerUrl,
      post: media.postImageUrl,
      slides: postState.carouselSlides.map((s) => s.url),
      single: postState.singleMedia.url,
      article: postState.article.coverUrl,
      link: postState.linkCard.imageUrl,
      quote: postState.quotePost.imageUrl,
      compare: compareState.variants.map((v) => ({
        a: v.overrides.avatarUrl,
        b: v.overrides.bannerUrl,
        p: v.overrides.postMediaUrls,
        ac: v.overrides.articleCoverUrl,
        li: v.overrides.linkImageUrl,
      })),
    });
    if (!mediaSnapRef.current) {
      mediaSnapRef.current = snap;
      return;
    }
    if (snap !== mediaSnapRef.current) {
      mediaSnapRef.current = snap;
      // Ignore initial async IndexedDB/localStorage hydration during first settle window
      if (Date.now() - mountTimeRef.current < 900) return;
      markCustomMediaUsed();
      setMediaUsed(true);
      setMediaActionTick((n) => n + 1);
    }
  }, [
    compareState.variants,
    media.bannerUrl,
    media.pfpUrl,
    media.postImageUrl,
    postState.article.coverUrl,
    postState.carouselSlides,
    postState.linkCard.imageUrl,
    postState.quotePost.imageUrl,
    postState.singleMedia.url,
  ]);

  // Snapshot baseline when entering each tour step
  useEffect(() => {
    if (!tourOpen || tourMinimized) return;
    setTourStepCompleted(false);
    tourBaselineRef.current = {
      mediaTick: mediaActionTick,
      inlineTick: inlineEditTick,
      cameraTab: activeCameraTabRef.current,
      panX: cameraRef.current.panX,
      panY: cameraRef.current.panY,
      zoom: cameraRef.current.zoom,
      theme,
      safeZones: showSafeZones,
    };
    // Smoothly frame Identity / Profile when demonstrating themes & safe zones
    if (tourStepIndex === 2 && activeCameraTabRef.current !== 'identity') {
      const t = window.setTimeout(() => fitSection('identity', true), 60);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourOpen, tourMinimized, tourStepIndex]);

  // Clean up pending auto-advance timer
  useEffect(() => {
    return () => {
      if (tourAutoAdvanceTimerRef.current !== null) {
        window.clearTimeout(tourAutoAdvanceTimerRef.current);
      }
    };
  }, []);

  // Live interactive completion detection for the active tour step
  useEffect(() => {
    if (!tourOpen || tourMinimized || tourStepCompleted) return;
    const base = tourBaselineRef.current;
    let done = false;

    if (tourStepIndex === 0) {
      done = mediaActionTick > base.mediaTick;
    } else if (tourStepIndex === 1) {
      const moved =
        Math.hypot(camera.panX - base.panX, camera.panY - base.panY) > 36 ||
        Math.abs(camera.zoom - base.zoom) > 0.08;
      done = activeCameraTab !== base.cameraTab || moved;
    } else if (tourStepIndex === 2) {
      done =
        theme !== base.theme ||
        showSafeZones !== base.safeZones ||
        inlineEditTick > base.inlineTick;
    } else if (tourStepIndex === 3) {
      done =
        activeCameraTab === 'compare' ||
        openPopover === 'compare' ||
        selectedVariantIds.length > 0;
    } else if (tourStepIndex === 4) {
      done = commandPaletteOpen || exportMenuOpen;
    }

    if (!done) return;
    setTourStepCompleted(true);

    if (tourAutoAdvanceTimerRef.current !== null) {
      window.clearTimeout(tourAutoAdvanceTimerRef.current);
    }
    tourAutoAdvanceTimerRef.current = window.setTimeout(() => {
      tourAutoAdvanceTimerRef.current = null;
      if (!tourOpenRef.current || tourMinimizedRef.current) return;
      if (tourStepIndexRef.current < STUDIO_TOUR_STEPS.length - 1) {
        setTourStepIndex((idx) => Math.min(STUDIO_TOUR_STEPS.length - 1, idx + 1));
      } else {
        setTutorialStatus('completed');
        setTourOpen(false);
        setTourMinimized(false);
      }
    }, tourStepIndex === STUDIO_TOUR_STEPS.length - 1 ? 950 : 750);
  }, [
    activeCameraTab,
    camera.panX,
    camera.panY,
    camera.zoom,
    commandPaletteOpen,
    exportMenuOpen,
    inlineEditTick,
    mediaActionTick,
    openPopover,
    selectedVariantIds.length,
    showSafeZones,
    theme,
    tourMinimized,
    tourOpen,
    tourStepCompleted,
    tourStepIndex,
  ]);

  // Optional Google Drive session state (feature-flagged off internally)
  const [driveConnected, setDriveConnected] = useState(() =>
    GOOGLE_DRIVE_EXPORT_ENABLED ? isDriveConnected() : false
  );
  const [driveToast, setDriveToast] = useState<DriveToastState | null>(null);
  const driveToastTimerRef = useRef<number | null>(null);
  const lastDriveActionRef = useRef<DriveActionKind | null>(null);
  const [driveConfigOpen, setDriveConfigOpen] = useState(false);
  const [driveClientIdDraft, setDriveClientIdDraft] = useState('');

  useEffect(() => {
    if (!GOOGLE_DRIVE_EXPORT_ENABLED) return;
    return subscribeDriveState(() => {
      setDriveConnected(isDriveConnected());
    });
  }, []);

  useEffect(() => {
    return () => {
      if (driveToastTimerRef.current) window.clearTimeout(driveToastTimerRef.current);
      if (pasteToastTimerRef.current) window.clearTimeout(pasteToastTimerRef.current);
    };
  }, []);

  // Dragging refs
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
  } | null>(null);

  const marqueeRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    baseSelected: CanvasFrameId[];
    shiftKey: boolean;
  } | null>(null);

  const frameDragRef = useRef<{
    anchorId: CanvasFrameId;
    ids: CanvasFrameId[];
    pointerId: number;
    startClientX: number;
    startClientY: number;
    anchorOriginX: number;
    anchorOriginY: number;
    origins: Partial<Record<CanvasFrameId, Point>>;
  } | null>(null);

  const touchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pendingTouchPanRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
    started: boolean;
  } | null>(null);
  const pinchRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    originZoom: number;
    originPanX: number;
    originPanY: number;
  } | null>(null);
  const suppressTouchClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);

  const effectiveMedia = compareMode === 'B' ? defaultMedia : media;

  // Measure actual frame heights via ResizeObserver for accurate section bounding plates & selection chrome
  useEffect(() => {
    const observers: ResizeObserver[] = [];
    for (const meta of CANVAS_FRAMES) {
      const el = exportSurfaceRefs.current[meta.id];
      if (!el) continue;
      const update = () => {
        const h = el.offsetHeight;
        if (h > 0) {
          setMeasuredHeights((prev) => (prev[meta.id] === h ? prev : { ...prev, [meta.id]: h }));
        }
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      observers.push(ro);
    }
    return () => observers.forEach((ro) => ro.disconnect());
  }, []);

  // Helper to animate camera smoothly
  const animateCameraTo = useCallback((next: { panX: number; panY: number; zoom: number }) => {
    if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    setCameraAnimating(true);
    setCamera({
      panX: next.panX,
      panY: next.panY,
      zoom: clampZoom(next.zoom),
    });
    animTimerRef.current = window.setTimeout(() => {
      setCameraAnimating(false);
    }, 380);
  }, []);

  const sectionBoundsMap = useMemo(() => {
    const base = Object.fromEntries(
      CANVAS_SECTIONS.map((sec) => [
        sec.id,
        getBoundsForFrames(sec.frameIds, framePositions, measuredHeights),
      ])
    ) as Record<CanvasSectionId, Rect>;
    base.compare = computeCompareSectionBounds(
      CANVAS_SECTIONS.map((s) => base[s.id]),
      compareState
    );
    return base;
  }, [compareState, framePositions, measuredHeights]);

  const fitAll = useCallback(
    (animate = true) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const allRects = [
        ...CANVAS_SECTIONS.map((s) => sectionBoundsMap[s.id]),
        sectionBoundsMap.compare,
      ];
      const target = unionRects(allRects);
      const next = computeFitCamera(target, vp.clientWidth, vp.clientHeight, 76, 86, 40, 1.0);
      setActiveCameraTab('all');
      if (animate) animateCameraTo(next);
      else setCamera(next);
    },
    [sectionBoundsMap, animateCameraTo]
  );

  const fitSection = useCallback(
    (sectionId: CanvasSectionId, animate = true) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const bounds = sectionBoundsMap[sectionId];
      const next = computeFitCamera(bounds, vp.clientWidth, vp.clientHeight, 76, 86, 40, 1.0);
      setActiveCameraTab(sectionId);
      if (sectionId !== 'compare') {
        onModeUrlSync(sectionId === 'posts' ? 'post-formats' : 'profile');
      }
      if (animate) animateCameraTo(next);
      else setCamera(next);
    },
    [sectionBoundsMap, animateCameraTo, onModeUrlSync]
  );

  const fitFrame = useCallback(
    (frameId: CanvasFrameId, animate = true) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const r = getFrameRect(frameId, framePositions, measuredHeights);
      const bounds = { x: r.x, y: r.y - 44, w: r.w, h: r.h + 56 };
      const next = computeFitCamera(bounds, vp.clientWidth, vp.clientHeight, 92, 96, 48, 1.25);
      if (animate) animateCameraTo(next);
      else setCamera(next);
    },
    [framePositions, measuredHeights, animateCameraTo]
  );

  const fitSelection = useCallback(
    (animate = true) => {
      const ids = selectedFrameIdsRef.current;
      if (ids.length === 0) {
        fitAll(animate);
        return;
      }
      if (ids.length === 1) {
        fitFrame(ids[0], animate);
        return;
      }
      const vp = viewportRef.current;
      if (!vp) return;
      const rects = ids.map((id) => getFrameRect(id, framePositions, measuredHeights));
      const combined = unionRects(rects);
      const bounds = {
        x: combined.x,
        y: combined.y - 48,
        w: combined.w,
        h: combined.h + 60,
      };
      const next = computeFitCamera(bounds, vp.clientWidth, vp.clientHeight, 108, 96, 48, 1.15);
      if (animate) animateCameraTo(next);
      else setCamera(next);
    },
    [animateCameraTo, fitAll, fitFrame, framePositions, measuredHeights]
  );

  const stepZoom = useCallback(
    (factor: number, anchorX?: number, anchorY?: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const cx = anchorX ?? vp.clientWidth / 2;
      const cy = anchorY ?? vp.clientHeight / 2;
      const prev = cameraRef.current;
      const nextZoom = clampZoom(prev.zoom * factor);
      const worldX = (cx - prev.panX) / prev.zoom;
      const worldY = (cy - prev.panY) / prev.zoom;
      animateCameraTo({
        zoom: nextZoom,
        panX: cx - worldX * nextZoom,
        panY: cy - worldY * nextZoom,
      });
    },
    [animateCameraTo]
  );

  const resetZoom100 = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const prev = cameraRef.current;
    const cx = vp.clientWidth / 2;
    const cy = vp.clientHeight / 2;
    const worldX = (cx - prev.panX) / prev.zoom;
    const worldY = (cy - prev.panY) / prev.zoom;
    animateCameraTo({
      zoom: 1,
      panX: cx - worldX,
      panY: cy - worldY,
    });
  }, [animateCameraTo]);

  // Initial camera load: frame Identity + Feed cleanly (or 2026 Posts if /studio?mode=posts)
  const didInitialFitRef = useRef(false);
  useEffect(() => {
    if (didInitialFitRef.current) return;
    const vp = viewportRef.current;
    if (!vp) return;
    didInitialFitRef.current = true;
    const idRect = sectionBoundsMap.identity;
    const feedRect = sectionBoundsMap.feed;
    const postsRect = sectionBoundsMap.posts;

    if (initialMode === 'post-formats') {
      setCamera(computeFitCamera(postsRect, vp.clientWidth, vp.clientHeight, 76, 86, 40, 0.92));
      setActiveCameraTab('posts');
    } else {
      const combined = unionRects([idRect, feedRect]);
      setCamera(computeFitCamera(combined, vp.clientWidth, vp.clientHeight, 76, 86, 40, 0.85));
      setActiveCameraTab('all');
    }
  }, [initialMode, sectionBoundsMap]);

  // Smooth Tidy Layout back to organized Figma section grid (1 undoable step)
  const handleTidyLayout = useCallback(() => {
    setTidyAnimating(true);
    onTidyLayout();
    window.setTimeout(() => setTidyAnimating(false), 380);
  }, [onTidyLayout]);

  // Non-passive wheel listener for smooth pan + true cursor-anchored zoom
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      // Pause canvas zoom & pan while a confirmation dialog is open
      if (confirmOpenRef.current) return;
      // Allow scrolling inside floating dock popovers
      const target = e.target as HTMLElement | null;
      if (target?.closest('[role="dialog"]')) return;

      e.preventDefault();
      if (animTimerRef.current) {
        window.clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
      setCameraAnimating(false);

      const rect = vp.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;

      if (e.ctrlKey || e.metaKey) {
        setCamera((prev) => {
          const factor = Math.exp(-e.deltaY * 0.0028);
          const nextZoom = clampZoom(prev.zoom * factor);
          const worldX = (cursorX - prev.panX) / prev.zoom;
          const worldY = (cursorY - prev.panY) / prev.zoom;
          return {
            zoom: nextZoom,
            panX: cursorX - worldX * nextZoom,
            panY: cursorY - worldY * nextZoom,
          };
        });
      } else {
        setCamera((prev) => ({
          ...prev,
          panX: prev.panX - e.deltaX,
          panY: prev.panY - e.deltaY,
        }));
      }
    };

    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, []);

  const commandsRef = useRef<StudioCommand[]>([]);
  const paletteOpenRef = useRef(commandPaletteOpen);
  paletteOpenRef.current = commandPaletteOpen;

  const executePaletteCommand = useCallback((cmd: StudioCommand) => {
    setRecentCommandIds(recordRecentCommandId(cmd.id));
    cmd.run();
  }, []);

  // Unified global keyboard shortcut listener driven by `studioCommands`
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Never intercept IME composition events
      if (e.isComposing || e.keyCode === 229) return;

      const typing = isTypingTarget(e.target);
      const hasMod = e.metaKey || e.ctrlKey;

      // Command Palette (Cmd/Ctrl + K): paused while confirmation dialog is open
      if (hasMod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (confirmOpenRef.current) return;
        if (!e.repeat) {
          setCommandPaletteOpen((open) => !open);
        }
        return;
      }

      // Layered Escape priority: Confirm -> Palette -> Drive modal -> Popovers/menus -> Active Tour -> Inline input blur -> Clear selection
      if (e.key === 'Escape') {
        if (confirmOpenRef.current) {
          e.preventDefault();
          setPendingConfirm(null);
          return;
        }
        if (paletteOpenRef.current) {
          e.preventDefault();
          setCommandPaletteOpen(false);
          return;
        }
        if (GOOGLE_DRIVE_EXPORT_ENABLED && driveConfigOpen) {
          setDriveConfigOpen(false);
          return;
        }
        if (
          openPopover ||
          exportMenuOpen ||
          singleExportMenuOpen ||
          multiExportMenuOpen ||
          zoomMenuOpen ||
          appThemeMenuOpen ||
          shortcutsOpen
        ) {
          setOpenPopover(null);
          setExportMenuOpen(false);
          setSingleExportMenuOpen(false);
          setMultiExportMenuOpen(false);
          setZoomMenuOpen(false);
          setAppThemeMenuOpen(false);
          setShortcutsOpen(false);
          return;
        }
        if (tourOpenRef.current && !tourMinimizedRef.current && !typing) {
          e.preventDefault();
          setTutorialStatus('skipped');
          setTourOpen(false);
          setTourMinimized(false);
          return;
        }
        if (typing && e.target instanceof HTMLElement) {
          e.target.blur();
          return;
        }
        setSelectedFrameIds([]);
        setSelectedVariantIds([]);
        return;
      }

      // Do not execute canvas shortcuts while confirmation dialog or palette is open
      if (confirmOpenRef.current || paletteOpenRef.current) return;

      // Tour arrow navigation when no input is focused and no frames/variants are selected
      if (
        tourOpenRef.current &&
        !tourMinimizedRef.current &&
        !typing &&
        !hasMod &&
        !e.altKey &&
        selectedFrameIdsRef.current.length === 0 &&
        selectedVariantIdsRef.current.length === 0
      ) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (tourStepIndexRef.current < STUDIO_TOUR_STEPS.length - 1) {
            setTourStepIndex((i) => Math.min(STUDIO_TOUR_STEPS.length - 1, i + 1));
          } else {
            setTutorialStatus('completed');
            setTourOpen(false);
            setTourMinimized(false);
          }
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setTourStepIndex((i) => Math.max(0, i - 1));
          return;
        }
      }

      // Inside inputs/textareas/selects/contentEditable, keep native text shortcuts only
      if (typing) return;

      // Temporary Space-to-pan (preserve button/link activation)
      if (e.code === 'Space') {
        if (
          e.target instanceof HTMLElement &&
          e.target.closest('button, a, [role="button"], [role="switch"]')
        ) {
          return;
        }
        e.preventDefault();
        if (!e.repeat) setSpaceDown(true);
        return;
      }

      // Match against the single centralized Studio command registry
      for (const cmd of commandsRef.current) {
        if (cmd.id === 'paste-smart') continue;
        if (!cmd.bindings || cmd.bindings.length === 0) continue;
        if (cmd.disabled) continue;
        if (cmd.bindings.some((b) => matchesBinding(e, b, isMac))) {
          if (cmd.preventDefault !== false) {
            e.preventDefault();
          }
          if (!e.repeat || cmd.id === 'zoom-in' || cmd.id === 'zoom-out') {
            cmd.run();
          }
          return;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpaceDown(false);
      }
    };

    const onBlur = () => {
      setSpaceDown(false);
      setIsPanning(false);
      panDragRef.current = null;
      marqueeRef.current = null;
      setMarquee(null);
      if (frameDragRef.current) {
        frameDragRef.current = null;
        onFrameDragEnd();
      }
      pendingTouchPanRef.current = null;
      pinchRef.current = null;
      touchPointersRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
    };
  }, [
    appThemeMenuOpen,
    driveConfigOpen,
    exportMenuOpen,
    isMac,
    multiExportMenuOpen,
    onFrameDragEnd,
    openPopover,
    shortcutsOpen,
    singleExportMenuOpen,
    zoomMenuOpen,
  ]);

  // Flush any pending debounced text edits immediately when leaving an input/editor
  useEffect(() => {
    const onFocusOut = (e: FocusEvent) => {
      if (isTypingTarget(e.target)) {
        onFlushPendingHistory();
      }
    };
    document.addEventListener('focusout', onFocusOut);
    return () => document.removeEventListener('focusout', onFocusOut);
  }, [onFlushPendingHistory]);

  // Smart Image Import (aspect-ratio auto-route + 1-click reassign toast)
  const smartImportImage = useCallback(
    async (file: File) => {
      const { width, height } = await readFileDimensions(file);
      const ratio = width / Math.max(1, height);
      let assigned: SmartImportNotice['assigned'] = 'carousel';
      let message = 'Added image to 2026 Carousel';

      if (ratio >= 0.78 && ratio <= 1.32) {
        assigned = 'avatar';
        onUploadPfp(file);
        message = 'Updated Avatar across all frames';
      } else if (ratio >= 2.2) {
        assigned = 'banner';
        onUploadBanner(file);
        message = 'Updated Header Banner';
      } else {
        assigned = 'carousel';
        onAddCarouselFiles([file]);
      }

      if (smartTimerRef.current) window.clearTimeout(smartTimerRef.current);
      setSmartImport({ file, assigned, message });
      smartTimerRef.current = window.setTimeout(() => setSmartImport(null), 6500);
    },
    [onAddCarouselFiles, onUploadBanner, onUploadPfp]
  );

  const reassignSmartImport = (target: SmartImportNotice['assigned']) => {
    if (!smartImport) return;
    // Revert the auto-routed step first so Cmd/Ctrl+Z still undoes the entire paste in one press
    onUndo();
    if (target === 'avatar') {
      onUploadPfp(smartImport.file);
      onNotify('Reassigned to Avatar');
    } else if (target === 'banner') {
      onUploadBanner(smartImport.file);
      onNotify('Reassigned to Banner');
    } else {
      onAddCarouselFiles([smartImport.file]);
      onNotify('Added to Carousel');
    }
    setSmartImport(null);
  };

  const schedulePasteToastDismiss = useCallback((delayMs = 4500) => {
    if (pasteToastTimerRef.current) {
      window.clearTimeout(pasteToastTimerRef.current);
      pasteToastTimerRef.current = null;
    }
    if (pasteToastHoveredRef.current) return;
    pasteToastTimerRef.current = window.setTimeout(() => {
      if (!pasteToastHoveredRef.current) {
        setPasteToast(null);
      }
    }, delayMs);
  }, []);

  const showPasteToast = useCallback(
    (toast: PasteRerouteToast) => {
      setPasteToast(toast);
      schedulePasteToastDismiss(4500);
    },
    [schedulePasteToastDismiss]
  );

  const routeExtractedClipboardImages = useCallback(
    (images: ExtractedClipboardImage[], warning?: string) => {
      if (images.length === 0) {
        if (warning) onNotify(warning);
        return;
      }

      const selVariants = selectedVariantIdsRef.current;
      const inCompareContext =
        activeCameraTabRef.current === 'compare' ||
        openPopover === 'compare' ||
        selVariants.length > 0;

      // 1. Compare Board context
      if (inCompareContext) {
        if (selVariants.length > 0 && (images.length === 1 || selVariants.length === 1)) {
          onApplyImagesToVariant(selVariants, images);
          const idx =
            selVariants.length === 1
              ? getVisibleCompareVariants(compareState).findIndex((v) => v.id === selVariants[0])
              : -1;
          showPasteToast({
            images,
            assigned: 'compare',
            message:
              selVariants.length > 1
                ? `Updated ${selVariants.length} variants`
                : idx >= 0
                ? `Updated #${String(idx + 1).padStart(2, '0')} media`
                : 'Updated variant media',
          });
        } else {
          onCreateVariantsFromImages(images);
          showPasteToast({
            images,
            assigned: 'compare',
            message:
              images.length > 1
                ? `Added ${images.length} variants to Compare`
                : 'Added variant to Compare',
          });
        }
        return;
      }

      // 2. Main Studio sections — multi-image routes to 2026 Carousel
      if (images.length > 1) {
        onPasteCarouselImages(images);
        showPasteToast({
          images,
          assigned: 'carousel',
          message: `Added ${images.length} slides to Carousel`,
          isMultiCarousel: true,
        });
        return;
      }

      // 3. Single image — check selected frame first, then natural aspect ratio
      const img = images[0];
      const selFrames = selectedFrameIdsRef.current;
      let target: 'avatar' | 'banner' | 'post' = 'post';
      if (selFrames.includes('home-feed') || selFrames.includes('carousel-desktop') || selFrames.includes('carousel-mobile')) {
        target = 'post';
      } else {
        target = classifyAspectRoute(img.width, img.height);
      }

      if (target === 'avatar') {
        onPasteAvatar(img);
        showPasteToast({ images, assigned: 'avatar', message: 'Pasted to Avatar' });
      } else if (target === 'banner') {
        onPasteBanner(img);
        showPasteToast({ images, assigned: 'banner', message: 'Pasted to Banner' });
      } else {
        onPastePostImage(img);
        showPasteToast({ images, assigned: 'post', message: 'Pasted to Post' });
      }

      if (warning) onNotify(warning);
    },
    [
      compareState,
      onApplyImagesToVariant,
      onCreateVariantsFromImages,
      onNotify,
      onPasteAvatar,
      onPasteBanner,
      onPasteCarouselImages,
      onPastePostImage,
      openPopover,
      showPasteToast,
    ]
  );

  const reroutePasteToast = useCallback(
    (target: 'avatar' | 'banner' | 'post' | 'carousel' | 'compare') => {
      if (!pasteToast) return;
      const imgs = pasteToast.images;
      const primary = imgs[0];
      if (!primary) return;

      // Revert the auto-routed step so Cmd/Ctrl+Z keeps re-routing as 1 undo step
      onUndo();

      if (target === 'avatar') {
        onPasteAvatar(primary);
        showPasteToast({ images: imgs, assigned: 'avatar', message: 'Moved to Avatar' });
      } else if (target === 'banner') {
        onPasteBanner(primary);
        showPasteToast({ images: imgs, assigned: 'banner', message: 'Moved to Banner' });
      } else if (target === 'post') {
        onPastePostImage(primary);
        showPasteToast({ images: imgs, assigned: 'post', message: 'Moved to Post' });
      } else if (target === 'carousel') {
        onPasteCarouselImages(imgs);
        showPasteToast({
          images: imgs,
          assigned: 'carousel',
          message:
            imgs.length > 1
              ? `Added ${imgs.length} slides to Carousel`
              : 'Added slide to Carousel',
          isMultiCarousel: imgs.length > 1,
        });
      } else {
        onCreateVariantsFromImages(imgs);
        setPasteToast(null);
      }
    },
    [
      onCreateVariantsFromImages,
      onPasteAvatar,
      onPasteBanner,
      onPasteCarouselImages,
      onPastePostImage,
      onUndo,
      pasteToast,
      showPasteToast,
    ]
  );

  const handlePasteIntoSlot = useCallback(
    async (slot: 'avatar' | 'banner' | 'post') => {
      const res = await readImagesFromSystemClipboard();
      if (res.images.length === 0) {
        onNotify(res.warning || 'Press Ctrl+V / Cmd+V to paste');
        return;
      }
      const img = res.images[0];
      if (slot === 'avatar') {
        onPasteAvatar(img);
        showPasteToast({ images: [img], assigned: 'avatar', message: 'Pasted to Avatar' });
      } else if (slot === 'banner') {
        onPasteBanner(img);
        showPasteToast({ images: [img], assigned: 'banner', message: 'Pasted to Banner' });
      } else {
        onPastePostImage(img);
        showPasteToast({ images: [img], assigned: 'post', message: 'Pasted to Post' });
      }
    },
    [onNotify, onPasteAvatar, onPasteBanner, onPastePostImage, showPasteToast]
  );

  const handleBatchPasteToCompare = useCallback(async () => {
    const res = await readImagesFromSystemClipboard();
    if (res.images.length === 0) {
      onNotify(res.warning || 'Press Ctrl+V / Cmd+V to paste');
      return;
    }
    const selVariants = selectedVariantIdsRef.current;
    if (selVariants.length > 0 && (res.images.length === 1 || selVariants.length === 1)) {
      onApplyImagesToVariant(selVariants, res.images);
    } else {
      onCreateVariantsFromImages(res.images);
    }
    fitSection('compare', true);
  }, [fitSection, onApplyImagesToVariant, onCreateVariantsFromImages, onNotify]);

  const handleSmartPaste = useCallback(async () => {
    const res = await readImagesFromSystemClipboard();
    if (res.images.length === 0) {
      onNotify(res.warning || `Press ${isMac ? '⌘V' : 'Ctrl+V'} to paste`);
      return;
    }
    routeExtractedClipboardImages(res.images, res.warning);
  }, [isMac, onNotify, routeExtractedClipboardImages]);

  // Global Cmd/Ctrl + V Universal Clipboard Image Paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const typing = isTypingTarget(e.target);
      // Protect native text paste inside inputs/textareas unless clipboard explicitly has image data
      if (typing && !clipboardEventHasImage(e)) {
        return;
      }
      const hasBinary = clipboardEventHasImage(e);
      if (!typing && !hasBinary) {
        // Still allow HTML/SVG/external image fallback when not typing
        const html = e.clipboardData?.getData('text/html') || '';
        const plain = e.clipboardData?.getData('text/plain') || '';
        const looksLikeImageMarkup =
          /<img\b/i.test(html) || /<svg[\s>]/i.test(plain);
        if (!looksLikeImageMarkup) return;
      }
      e.preventDefault();
      void extractImagesFromClipboardEvent(e).then((res) => {
        routeExtractedClipboardImages(res.images, res.warning);
      });
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [routeExtractedClipboardImages]);

  // Global drag-and-drop on canvas
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (e.defaultPrevented || !hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setDragOverCanvas(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (e.defaultPrevented || !hasFiles(e)) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.defaultPrevented || !hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setDragOverCanvas(false);
    };
    const onDrop = (e: DragEvent) => {
      if (e.defaultPrevented || !hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setDragOverCanvas(false);
      const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
        f.type.startsWith('image/')
      );
      if (files.length === 0) return;
      if (files.length === 1) {
        smartImportImage(files[0]);
      } else {
        onAddCarouselFiles(files);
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
  }, [onAddCarouselFiles, smartImportImage]);

  // Close dock popover on outside click (portaled menus handle their own dismissal)
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        openPopover &&
        dockRef.current &&
        !dockRef.current.contains(target) &&
        !(
          target instanceof HTMLElement &&
          (target.closest('[role="dialog"]') || target.closest('[data-portal-menu="true"]'))
        )
      ) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [openPopover]);

  // Canvas Background Pointer Handlers (Panning)
  const handActive = tool === 'hand' || spaceDown;

  const beginPan = (e: ReactPointerEvent<HTMLElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic or already-released pointer captures
    }
    setCameraAnimating(false);
    setIsPanning(true);
    panDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originPanX: cameraRef.current.panX,
      originPanY: cameraRef.current.panY,
    };
  };

  const clearSuppressedClickSoon = () => {
    if (suppressClickTimerRef.current) {
      window.clearTimeout(suppressClickTimerRef.current);
    }
    suppressClickTimerRef.current = window.setTimeout(() => {
      suppressTouchClickRef.current = false;
      suppressClickTimerRef.current = null;
    }, 120);
  };

  const handleViewportPointerDownCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (confirmOpenRef.current) return;
    // Never intercept clicks on floating HUD controls, popovers, menus, or toasts
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-canvas-hud="true"]')) {
      return;
    }

    if (e.pointerType === 'touch') {
      touchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (touchPointersRef.current.size === 2) {
        // Switch cleanly to 2-finger pinch-to-zoom + pan
        panDragRef.current = null;
        if (frameDragRef.current) {
          frameDragRef.current = null;
          onFrameDragEnd();
        }
        pendingTouchPanRef.current = null;
        const pts = Array.from(touchPointersRef.current.values());
        const rect = e.currentTarget.getBoundingClientRect();
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        setCameraAnimating(false);
        setIsPanning(true);
        suppressTouchClickRef.current = true;
        pinchRef.current = {
          dist,
          midX,
          midY,
          originZoom: cameraRef.current.zoom,
          originPanX: cameraRef.current.panX,
          originPanY: cameraRef.current.panY,
        };
        return;
      }

      if (touchPointersRef.current.size === 1) {
        suppressTouchClickRef.current = false;
        if (tool === 'hand') {
          e.stopPropagation();
          beginPan(e);
        } else {
          pendingTouchPanRef.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            originPanX: cameraRef.current.panX,
            originPanY: cameraRef.current.panY,
            started: false,
          };
        }
      }
      return;
    }

    // Allow Middle-Mouse, Space+Drag, or Hand tool to pan even over mockups
    if (e.button === 1 || ((tool === 'hand' || spaceDown) && e.button === 0)) {
      e.preventDefault();
      e.stopPropagation();
      beginPan(e);
    }
  };

  const handleViewportClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-canvas-hud="true"]')) return;
    if (suppressTouchClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressTouchClickRef.current = false;
    }
  };

  const handleViewportPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (confirmOpenRef.current) return;
    if (e.pointerType === 'touch') {
      const target = e.target as HTMLElement;
      if (target.dataset.canvasBg === 'true') {
        setSelectedFrameIds([]);
        setMultiExportMenuOpen(false);
      }
      return;
    }
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.dataset.canvasBg === 'true') {
      setMultiExportMenuOpen(false);
      if (handActive) {
        setSelectedFrameIds([]);
        beginPan(e);
        return;
      }
      // Select tool (V) + left drag on empty canvas = Figma marquee box selection
      const baseSelected = e.shiftKey ? [...selectedFrameIdsRef.current] : [];
      if (!e.shiftKey) {
        setSelectedFrameIds([]);
        setSelectedVariantIds([]);
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      marqueeRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        baseSelected,
        shiftKey: e.shiftKey,
      };
    }
  };

  const handleViewportPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (confirmOpenRef.current) return;
    if (e.pointerType === 'touch' && touchPointersRef.current.has(e.pointerId)) {
      touchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (touchPointersRef.current.size === 2 && pinchRef.current) {
        const p = pinchRef.current;
        const pts = Array.from(touchPointersRef.current.values());
        const rect = e.currentTarget.getBoundingClientRect();
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        const nextZoom = clampZoom(p.originZoom * (dist / p.dist));
        const worldX = (p.midX - p.originPanX) / p.originZoom;
        const worldY = (p.midY - p.originPanY) / p.originZoom;
        const nextPanX = midX - worldX * nextZoom;
        const nextPanY = midY - worldY * nextZoom;
        if (Number.isFinite(nextZoom) && Number.isFinite(nextPanX) && Number.isFinite(nextPanY)) {
          setCamera({ zoom: nextZoom, panX: nextPanX, panY: nextPanY });
        }
        return;
      }

      const pending = pendingTouchPanRef.current;
      if (pending && pending.pointerId === e.pointerId) {
        const dx = e.clientX - pending.startX;
        const dy = e.clientY - pending.startY;
        if (!pending.started && Math.hypot(dx, dy) >= 6) {
          pending.started = true;
          suppressTouchClickRef.current = true;
          if (frameDragRef.current) {
            frameDragRef.current = null;
            onFrameDragEnd();
          }
          setCameraAnimating(false);
          setIsPanning(true);
        }
        if (pending.started) {
          const nextPanX = pending.originPanX + dx;
          const nextPanY = pending.originPanY + dy;
          if (Number.isFinite(nextPanX) && Number.isFinite(nextPanY)) {
            setCamera((prev) => ({
              ...prev,
              panX: nextPanX,
              panY: nextPanY,
            }));
          }
          return;
        }
      }
    }

    const activePan = panDragRef.current;
    if (activePan && activePan.pointerId === e.pointerId) {
      const nextPanX = activePan.originPanX + (e.clientX - activePan.startX);
      const nextPanY = activePan.originPanY + (e.clientY - activePan.startY);
      if (Number.isFinite(nextPanX) && Number.isFinite(nextPanY)) {
        setCamera((prev) => ({
          ...prev,
          panX: nextPanX,
          panY: nextPanY,
        }));
      }
      return;
    }

    const mq = marqueeRef.current;
    if (mq && mq.pointerId === e.pointerId) {
      const vp = viewportRef.current;
      if (!vp) return;
      const vpRect = vp.getBoundingClientRect();
      const x1 = mq.startClientX - vpRect.left;
      const y1 = mq.startClientY - vpRect.top;
      const x2 = e.clientX - vpRect.left;
      const y2 = e.clientY - vpRect.top;
      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      const width = Math.abs(x2 - x1);
      const height = Math.abs(y2 - y1);

      if (width < 4 && height < 4) {
        setMarquee(null);
        return;
      }

      setMarquee({ x: left, y: top, w: width, h: height });

      const cam = cameraRef.current;
      const z = cam.zoom || 1;
      const wLeft = (left - cam.panX) / z;
      const wTop = (top - cam.panY) / z;
      const wRight = (left + width - cam.panX) / z;
      const wBottom = (top + height - cam.panY) / z;

      const hitIds: CanvasFrameId[] = [];
      for (const meta of CANVAS_FRAMES) {
        const fr = getFrameRect(meta.id, framePositions, measuredHeights);
        const intersects =
          fr.x < wRight && fr.x + fr.w > wLeft && fr.y < wBottom && fr.y + fr.h > wTop;
        if (intersects) hitIds.push(meta.id);
      }

      if (mq.shiftKey) {
        const merged = new Set<CanvasFrameId>([...mq.baseSelected, ...hitIds]);
        setSelectedFrameIds(Array.from(merged));
      } else {
        setSelectedFrameIds(hitIds);
      }
      return;
    }

    const fd = frameDragRef.current;
    if (fd && fd.pointerId === e.pointerId) {
      const z = cameraRef.current.zoom || 1;
      const rawNextX = fd.anchorOriginX + (e.clientX - fd.startClientX) / z;
      const rawNextY = fd.anchorOriginY + (e.clientY - fd.startClientY) / z;

      // Subtle 8px grid snap + magnetic edge snap against non-selected sibling frames
      const myMeta = CANVAS_FRAME_MAP[fd.anchorId];
      const snapThreshold = 8 / Math.max(0.4, z);
      let snappedX = Math.round(rawNextX / 8) * 8;
      let snappedY = Math.round(rawNextY / 8) * 8;
      const movingSet = new Set(fd.ids);

      for (const other of CANVAS_FRAMES) {
        if (movingSet.has(other.id)) continue;
        const pos = framePositions[other.id];
        if (!pos) continue;
        if (Math.abs(rawNextX - pos.x) < snapThreshold) snappedX = pos.x;
        if (Math.abs(rawNextX + myMeta.width - (pos.x + other.width)) < snapThreshold) {
          snappedX = pos.x + other.width - myMeta.width;
        }
        if (Math.abs(rawNextY - pos.y) < snapThreshold) snappedY = pos.y;
      }

      const dx = snappedX - fd.anchorOriginX;
      const dy = snappedY - fd.anchorOriginY;
      const updates: Partial<Record<CanvasFrameId, Point>> = {};
      for (const id of fd.ids) {
        const orig = fd.origins[id];
        if (orig) {
          updates[id] = { x: orig.x + dx, y: orig.y + dy };
        }
      }
      onFrameDragMove(updates);
    }
  };

  const handleViewportPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (e.pointerType === 'touch') {
      touchPointersRef.current.delete(e.pointerId);
      if (touchPointersRef.current.size < 2 && pinchRef.current) {
        pinchRef.current = null;
        setIsPanning(false);
        clearSuppressedClickSoon();
      }
      if (pendingTouchPanRef.current && pendingTouchPanRef.current.pointerId === e.pointerId) {
        const wasDragging = pendingTouchPanRef.current.started;
        pendingTouchPanRef.current = null;
        if (wasDragging) {
          setIsPanning(false);
          clearSuppressedClickSoon();
        }
      }
    }
    if (panDragRef.current && panDragRef.current.pointerId === e.pointerId) {
      panDragRef.current = null;
      setIsPanning(false);
    }
    if (marqueeRef.current && marqueeRef.current.pointerId === e.pointerId) {
      marqueeRef.current = null;
      setMarquee(null);
    }
    if (frameDragRef.current && frameDragRef.current.pointerId === e.pointerId) {
      frameDragRef.current = null;
      onFrameDragEnd();
    }
  };

  const toggleFrameSelection = (frameId: CanvasFrameId) => {
    setMultiExportMenuOpen(false);
    setSelectedFrameIds((prev) =>
      prev.includes(frameId) ? prev.filter((id) => id !== frameId) : [...prev, frameId]
    );
  };

  const startFrameDrag = (frameId: CanvasFrameId, e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || handActive) return;
    e.stopPropagation();
    setMultiExportMenuOpen(false);

    if (e.shiftKey) {
      toggleFrameSelection(frameId);
      return;
    }

    const current = selectedFrameIdsRef.current;
    const idsToDrag: CanvasFrameId[] = current.includes(frameId) ? current : [frameId];
    if (!current.includes(frameId)) {
      setSelectedFrameIds([frameId]);
    }

    setTidyAnimating(false);
    const origins: Partial<Record<CanvasFrameId, Point>> = {};
    for (const id of idsToDrag) {
      origins[id] = { ...framePositions[id] };
    }
    const anchorOrigin = framePositions[frameId];
    const dragLabel =
      idsToDrag.length > 1
        ? `Move ${idsToDrag.length} frames`
        : `Move ${CANVAS_FRAME_MAP[frameId].title}`;

    onFrameDragStart(dragLabel);
    try {
      viewportRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    frameDragRef.current = {
      anchorId: frameId,
      ids: idsToDrag,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      anchorOriginX: anchorOrigin.x,
      anchorOriginY: anchorOrigin.y,
      origins,
    };
  };

  const runDockHistoryAction = (fn: () => boolean) => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && isTypingTarget(active)) {
      active.blur();
    }
    onFlushPendingHistory();
    fn();
  };

  // Collect pure .export-surface nodes (zero rings, borders, or editor chrome)
  const collectExportItems = (ids: CanvasFrameId[]): FrameExportItem[] => {
    const items: FrameExportItem[] = [];
    for (const id of ids) {
      const element = exportSurfaceRefs.current[id];
      const meta = CANVAS_FRAME_MAP[id];
      const pos = framePositions[id];
      if (!element || !meta || !pos) continue;
      items.push({
        id,
        element,
        filename: meta.exportName.replace(/-\dx\.png$/i, `-${exportScale}x.png`),
        x: pos.x,
        y: pos.y,
        width: element.offsetWidth || meta.width,
        height: element.offsetHeight || measuredHeights[id] || meta.estimatedHeight,
      });
    }
    return items;
  };

  // High-DPI Export handlers (isolated 1:1 clone, zero selection chrome)
  const handleExportFrame = async (frameId: CanvasFrameId) => {
    const el = exportSurfaceRefs.current[frameId];
    const meta = CANVAS_FRAME_MAP[frameId];
    if (!el || !meta) return;
    setExporting(true);
    try {
      const filename = meta.exportName.replace(/-\dx\.png$/i, `-${exportScale}x.png`);
      const { scale } = await exportSingleFramePng(el, filename, exportScale, exportTransparent);
      const scaleNote = scale > exportScale ? `${scale}x adaptive` : `${exportScale}x`;
      onNotify(`Exported ${meta.title} (${scaleNote} PNG)`);
    } catch {
      onNotify('Export failed');
    } finally {
      setExporting(false);
      setExportMenuOpen(false);
    }
  };

  const handleCopyFrame = async (frameId: CanvasFrameId) => {
    const el = exportSurfaceRefs.current[frameId];
    if (!el) return;
    try {
      const { ok, scale } = await copySingleFrameToClipboard(el, exportScale, exportTransparent);
      const scaleNote = scale > exportScale ? `${scale}x` : `${exportScale}x`;
      onNotify(ok ? `Copied ${scaleNote} PNG` : 'Clipboard unsupported — use Export');
    } catch {
      onNotify('Copy failed — use Export');
    }
  };

  const handleExportSelectedCombined = async (layout: MultiExportLayout) => {
    const items = collectExportItems(selectedFrameIds);
    if (items.length === 0) return;
    setExporting(true);
    try {
      const suffix = layout === 'row' ? 'row' : 'group';
      const filename = `xstage-${items.length}-frames-${suffix}-${exportScale}x.png`;
      const { clamped } = await exportMultipleFramesCombinedPng(
        items,
        layout,
        filename,
        exportScale,
        exportTransparent
      );
      if (clamped) {
        onNotify(`Exported ${items.length} frames (clamped to 12000px max)`);
      } else {
        onNotify(`Exported ${items.length} frames (${exportScale}x PNG)`);
      }
    } catch {
      onNotify('Export failed');
    } finally {
      setExporting(false);
      setExportMenuOpen(false);
      setMultiExportMenuOpen(false);
    }
  };

  const handleCopySelectedCombined = async () => {
    const items = collectExportItems(selectedFrameIds);
    if (items.length === 0) return;
    setExporting(true);
    try {
      const { ok, clamped } = await copyMultipleFramesToClipboard(
        items,
        'canvas',
        exportScale,
        exportTransparent
      );
      if (!ok) {
        onNotify('Clipboard unsupported — use Export');
      } else if (clamped) {
        onNotify(`Copied ${items.length} frames (clamped to 12000px max)`);
      } else {
        onNotify(`Copied ${items.length} frames (${exportScale}x PNG)`);
      }
    } catch {
      onNotify('Copy failed — use Export');
    } finally {
      setExporting(false);
    }
  };

  const handleExportSelectedSeparate = async () => {
    const items = collectExportItems(selectedFrameIds);
    if (items.length === 0) return;
    setExporting(true);
    try {
      const count = await exportSeparateFramesPng(items, exportScale, exportTransparent);
      onNotify(`Downloaded ${count} separate ${exportScale}x PNGs`);
    } catch {
      onNotify('Export failed');
    } finally {
      setExporting(false);
      setExportMenuOpen(false);
      setMultiExportMenuOpen(false);
    }
  };

  const collectCompareExportItems = (variants: CompareVariant[]): FrameExportItem[] => {
    const items: FrameExportItem[] = [];
    for (const v of variants) {
      const el = compareExportSurfaceRefs.current[v.id];
      if (!el) continue;
      items.push({
        id: v.id,
        element: el,
        filename: `xstage-compare-${v.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
        x: 0,
        y: 0,
        width: el.offsetWidth || 600,
        height: el.offsetHeight || 400,
      });
    }
    return items;
  };

  const handleExportSingleVariant = async (variant: CompareVariant) => {
    const el = compareExportSurfaceRefs.current[variant.id];
    if (!el) {
      onNotify('Variant not ready to export');
      return;
    }
    setExporting(true);
    try {
      const slug = variant.label.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'variant';
      await exportSingleFramePng(
        el,
        `xstage-compare-${slug}-${exportScale}x.png`,
        exportScale,
        exportTransparent
      );
      onNotify(`Exported ${variant.label} (${exportScale}x PNG)`);
    } catch {
      onNotify('Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleExportVariantsRow = async (variants: CompareVariant[], label: string) => {
    const items = collectCompareExportItems(variants);
    if (items.length === 0) {
      onNotify('No variants visible to export');
      return;
    }
    setExporting(true);
    try {
      const { clamped } = await exportMultipleFramesCombinedPng(
        items,
        'row',
        `xstage-compare-${label}-${exportScale}x.png`,
        exportScale,
        exportTransparent
      );
      onNotify(
        clamped
          ? `Exported ${items.length} variants (clamped to 12000px)`
          : `Exported ${items.length} variants (${exportScale}x PNG)`
      );
    } catch {
      onNotify('Row export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleSaveVariantsToDrive = (variants: CompareVariant[], label: string) => {
    void executeDriveAction({ type: 'compare-variants', variants, label });
  };

  const handleExportSectionBoard = async () => {
    if (activeCameraTab === 'compare') {
      await handleExportVariantsRow(getVisibleCompareVariants(compareState), 'board');
      return;
    }
    const sectionId: CanvasSectionId =
      activeCameraTab === 'all'
        ? selectedFrameIds[0]
          ? CANVAS_FRAME_MAP[selectedFrameIds[0]].sectionId
          : 'identity'
        : activeCameraTab;
    const section = CANVAS_SECTIONS.find((s) => s.id === sectionId);
    if (!section) {
      onNotify('Select a section or frame first');
      return;
    }
    const items = collectExportItems(section.frameIds);
    if (items.length === 0) {
      onNotify('No frames found in section');
      return;
    }
    setExporting(true);
    try {
      const { clamped } = await exportMultipleFramesCombinedPng(
        items,
        'canvas',
        `xstage-${sectionId}-board-${exportScale}x.png`,
        exportScale,
        exportTransparent
      );
      onNotify(
        clamped
          ? `Exported ${section.label} (clamped to 12000px max)`
          : `Exported ${section.label} (${exportScale}x PNG)`
      );
    } catch {
      onNotify('Export failed');
    } finally {
      setExporting(false);
      setExportMenuOpen(false);
    }
  };

  const handleDownloadCroppedAssets = async () => {
    setExporting(true);
    try {
      const singleVariant =
        selectedVariantIds.length === 1
          ? compareState.variants.find((v) => v.id === selectedVariantIds[0])
          : undefined;
      const srcPfpUrl = singleVariant
        ? singleVariant.overrides.avatarUrl !== undefined
          ? singleVariant.overrides.avatarUrl
          : effectiveMedia.pfpUrl
        : effectiveMedia.pfpUrl;
      const srcBannerUrl = singleVariant
        ? singleVariant.overrides.bannerUrl !== undefined
          ? singleVariant.overrides.bannerUrl
          : effectiveMedia.bannerUrl
        : effectiveMedia.bannerUrl;
      const pfpT = singleVariant
        ? resolveVariantMediaTransform(singleVariant.overrides, 'avatar', effectiveMedia)
        : {
            zoom: effectiveMedia.pfpZoom,
            panX: effectiveMedia.pfpPanX,
            panY: effectiveMedia.pfpPanY,
          };
      const bannerT = singleVariant
        ? resolveVariantMediaTransform(singleVariant.overrides, 'banner', effectiveMedia)
        : {
            zoom: effectiveMedia.bannerZoom,
            panX: effectiveMedia.bannerPanX,
            panY: effectiveMedia.bannerPanY,
          };

      const pfpPng = await renderCroppedAssetPng(
        srcPfpUrl,
        400,
        400,
        pfpT.zoom,
        pfpT.panX,
        pfpT.panY
      );
      downloadDataUrl(pfpPng, 'xstage-avatar-400x400.png');
      const bannerPng = await renderCroppedAssetPng(
        srcBannerUrl,
        1500,
        500,
        bannerT.zoom,
        bannerT.panX,
        bannerT.panY
      );
      window.setTimeout(() => {
        downloadDataUrl(bannerPng, 'xstage-banner-1500x500.png');
      }, 180);
      onNotify(
        singleVariant
          ? `Downloaded ${singleVariant.label} 400×400 & 1500×500 PNGs`
          : 'Downloaded 400×400 & 1500×500 PNGs'
      );
    } catch {
      onNotify('Could not crop assets');
    } finally {
      setExporting(false);
      setExportMenuOpen(false);
    }
  };

  // Optional 100% client-side "Save to Google Drive" pipeline (reuses selection-free high-DPI Blob engine)
  const setTimedDriveToast = (state: DriveToastState, autoDismissMs?: number) => {
    if (driveToastTimerRef.current) {
      window.clearTimeout(driveToastTimerRef.current);
      driveToastTimerRef.current = null;
    }
    setDriveToast(state);
    if (autoDismissMs) {
      driveToastTimerRef.current = window.setTimeout(() => {
        setDriveToast(null);
      }, autoDismissMs);
    }
  };

  const handleDisconnectDrive = () => {
    disconnectDrive();
    onNotify('Disconnected Google Drive');
  };

  const executeDriveAction = async (action: DriveActionKind) => {
    if (!GOOGLE_DRIVE_EXPORT_ENABLED) return;
    lastDriveActionRef.current = action;
    setExportMenuOpen(false);
    setSingleExportMenuOpen(false);
    setMultiExportMenuOpen(false);

    if (!getActiveDriveClientId()) {
      setDriveConfigOpen(true);
      return;
    }

    setExporting(true);
    setTimedDriveToast({ kind: 'uploading', message: 'Saving to Google Drive...' });

    try {
      let files: { blob: Blob; filename: string }[] = [];
      let clamped = false;

      if (action.type === 'single') {
        const el = exportSurfaceRefs.current[action.frameId];
        const meta = CANVAS_FRAME_MAP[action.frameId];
        if (!el || !meta) throw new DriveError('api', 'Frame not found');
        const { blob, scale } = await captureSingleFrameBlob(el, exportScale, exportTransparent);
        files = [{ blob, filename: buildExportSlug(meta.exportName, scale) }];
      } else if (action.type === 'multi-combined') {
        const items = collectExportItems(selectedFrameIds);
        if (items.length === 0) throw new DriveError('api', 'Select frames first');
        const suffix = action.layout === 'row' ? 'row' : 'selection';
        const res = await captureMultipleFramesCombinedBlob(
          items,
          action.layout,
          exportScale,
          exportTransparent
        );
        clamped = res.clamped;
        files = [
          {
            blob: res.blob,
            filename: buildExportSlug(`xstage-${suffix}-${items.length}-frames`, exportScale),
          },
        ];
      } else if (action.type === 'multi-separate') {
        const items = collectExportItems(selectedFrameIds);
        if (items.length === 0) throw new DriveError('api', 'Select frames first');
        setTimedDriveToast({
          kind: 'uploading',
          message: `Rendering ${items.length} frames...`,
        });
        files = await captureSeparateFrameBlobs(items, exportScale, exportTransparent);
      } else if (action.type === 'compare-variants') {
        const items = collectCompareExportItems(action.variants);
        if (items.length === 0) throw new DriveError('api', 'No variants to upload');
        const res = await captureMultipleFramesCombinedBlob(
          items,
          'row',
          exportScale,
          exportTransparent
        );
        clamped = res.clamped;
        files = [
          {
            blob: res.blob,
            filename: buildExportSlug(
              `xstage-compare-${action.label}-${items.length}`,
              exportScale
            ),
          },
        ];
      } else if (action.type === 'section-board') {
        const sectionId: CanvasSectionId =
          activeCameraTab === 'all' || activeCameraTab === 'compare'
            ? selectedFrameIds[0]
              ? CANVAS_FRAME_MAP[selectedFrameIds[0]].sectionId
              : 'identity'
            : activeCameraTab;
        const section = CANVAS_SECTIONS.find((s) => s.id === sectionId);
        if (!section) throw new DriveError('api', 'Section not found');
        const items = collectExportItems(section.frameIds);
        if (items.length === 0) throw new DriveError('api', 'No frames found in section');
        const res = await captureMultipleFramesCombinedBlob(
          items,
          'canvas',
          exportScale,
          exportTransparent
        );
        clamped = res.clamped;
        files = [
          {
            blob: res.blob,
            filename: buildExportSlug(`xstage-${sectionId}-board`, exportScale),
          },
        ];
      } else if (action.type === 'cropped-assets') {
        const [pfpBlob, bannerBlob] = await Promise.all([
          renderCroppedAssetBlob(
            effectiveMedia.pfpUrl,
            400,
            400,
            effectiveMedia.pfpZoom,
            effectiveMedia.pfpPanX,
            effectiveMedia.pfpPanY
          ),
          renderCroppedAssetBlob(
            effectiveMedia.bannerUrl,
            1500,
            500,
            effectiveMedia.bannerZoom,
            effectiveMedia.bannerPanX,
            effectiveMedia.bannerPanY
          ),
        ]);
        files = [
          { blob: pfpBlob, filename: buildExportSlug('xstage-avatar-400x400') },
          { blob: bannerBlob, filename: buildExportSlug('xstage-banner-1500x500') },
        ];
      }

      const result = await saveBlobsToGoogleDrive(files, (current, total) => {
        setTimedDriveToast({
          kind: 'uploading',
          message:
            total > 1
              ? `Uploading ${current}/${total} to Drive...`
              : 'Saving to Google Drive...',
        });
      });

      const msg =
        result.files.length > 1
          ? `Saved ${result.files.length} files to XStage Exports`
          : clamped
          ? 'Saved to XStage Exports (clamped to 12000px)'
          : 'Saved to XStage Exports';

      setTimedDriveToast(
        {
          kind: 'success',
          message: msg,
          link: result.primaryLink,
          isFolder: result.files.length > 1,
        },
        9000
      );
    } catch (err) {
      if (err instanceof DriveError) {
        if (err.code === 'unconfigured') {
          setDriveToast(null);
          setDriveConfigOpen(true);
        } else {
          setTimedDriveToast(
            {
              kind: 'error',
              message: err.message,
              canRetry: true,
            },
            9000
          );
        }
      } else {
        setTimedDriveToast(
          {
            kind: 'error',
            message: 'Upload failed',
            canRetry: true,
          },
          9000
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const handleSaveRuntimeClientId = () => {
    const trimmed = driveClientIdDraft.trim();
    if (!trimmed) return;
    setRuntimeDriveClientId(trimmed);
    setDriveConfigOpen(false);
    setDriveClientIdDraft('');
    const pending = lastDriveActionRef.current;
    if (pending) {
      void executeDriveAction(pending);
    }
  };

  const focusPostFormat = (format: PostFormatId) => {
    const target: CanvasFrameId =
      format === 'article'
        ? 'article-card'
        : format === 'link-quote'
        ? 'long-post-link'
        : 'carousel-desktop';
    setSelectedFrameIds([target]);
    fitFrame(target, true);
  };

  // Always read latest export & paste closures from a ref so memoized commands never go stale
  const actionsRef = useRef({
    handleSmartPaste,
    handleExportFrame,
    handleCopyFrame,
    handleExportSelectedCombined,
    handleCopySelectedCombined,
    handleExportSelectedSeparate,
    handleExportVariantsRow,
    handleExportSectionBoard,
    handleDownloadCroppedAssets,
    handleBatchPasteToCompare,
    handleExportSingleVariant,
    handleSaveVariantsToDrive,
  });
  actionsRef.current = {
    handleSmartPaste,
    handleExportFrame,
    handleCopyFrame,
    handleExportSelectedCombined,
    handleCopySelectedCombined,
    handleExportSelectedSeparate,
    handleExportVariantsRow,
    handleExportSectionBoard,
    handleDownloadCroppedAssets,
    handleBatchPasteToCompare,
    handleExportSingleVariant,
    handleSaveVariantsToDrive,
  };

  // Stabilized CompareBoardSection callbacks so React.memo skips untouched cards at 20+ cards
  const handleSelectCompareVariant = useCallback((variantId: string, additive: boolean) => {
    setSelectedFrameIds([]);
    setSelectedVariantIds((prev) => {
      if (!additive) return [variantId];
      return prev.includes(variantId)
        ? prev.filter((id) => id !== variantId)
        : [...prev, variantId];
    });
  }, []);

  const dismissAllOverlays = useCallback(() => {
    setCommandPaletteOpen(false);
    setOpenPopover(null);
    setExportMenuOpen(false);
    setSingleExportMenuOpen(false);
    setMultiExportMenuOpen(false);
    setZoomMenuOpen(false);
    setAppThemeMenuOpen(false);
    setShortcutsOpen(false);
    setDriveConfigOpen(false);
    setOverlayDismissTick((t) => t + 1);
    setSpaceDown(false);
    setIsPanning(false);
    panDragRef.current = null;
    marqueeRef.current = null;
    setMarquee(null);
    if (frameDragRef.current) {
      frameDragRef.current = null;
      onFrameDragEnd();
    }
  }, [onFrameDragEnd]);

  const requestConfirm = useCallback(
    (req: ConfirmRequest) => {
      dismissAllOverlays();
      setPendingConfirm(req);
    },
    [dismissAllOverlays]
  );

  const closeConfirm = useCallback(() => {
    setPendingConfirm(null);
  }, []);

  const handleConfirmAccepted = useCallback(() => {
    const current = pendingConfirmRef.current;
    if (!current) return;
    pendingConfirmRef.current = null;
    setPendingConfirm(null);
    current.onConfirm();
  }, []);

  // Helper to summarize overrides on a Compare variant for crisp confirmation copy
  const getVariantOverrideCount = (v: CompareVariant): number => {
    const o = v.overrides;
    let count = 0;
    if (o.themeOverride !== undefined) count += 1;
    if (o.avatarUrl !== undefined) count += 1;
    if (o.bannerUrl !== undefined) count += 1;
    if (o.postMediaUrls !== undefined) count += 1;
    if (o.articleCoverUrl !== undefined) count += 1;
    if (o.linkImageUrl !== undefined) count += 1;
    if (o.avatarTransform) count += 1;
    if (o.bannerTransform) count += 1;
    if (o.postMediaTransforms && Object.keys(o.postMediaTransforms).length > 0) count += 1;
    if (o.articleCoverTransform) count += 1;
    if (o.linkImageTransform) count += 1;
    if (o.displayName !== undefined) count += 1;
    if (o.handle !== undefined) count += 1;
    if (o.bio !== undefined) count += 1;
    if (o.badgeType !== undefined) count += 1;
    if (o.postText !== undefined) count += 1;
    if (o.articleTitle !== undefined) count += 1;
    if (o.linkTitle !== undefined) count += 1;
    if (o.linkDomain !== undefined) count += 1;
    return count;
  };

  // Single-point confirmation gates shared by dock, popovers, Compare cards, shortcuts & Command Palette
  const gatedResetAll = useCallback(() => {
    requestConfirm({
      title: 'Reset all defaults',
      description:
        'Resets all media, profile copy, post formats, layout positions, Compare variants, and saved browser data. You can undo the workspace change.',
      confirmLabel: 'Reset defaults',
      tone: 'destructive',
      onConfirm: () => {
        onFlushPendingHistory();
        onResetAll();
      },
    });
  }, [onFlushPendingHistory, onResetAll, requestConfirm]);

  const gatedResetCompareBoard = useCallback(() => {
    const count = compareState.variants.length;
    requestConfirm({
      title: 'Reset Compare board',
      description:
        count === 1
          ? 'Replaces your current variant and any custom overrides with the starter Compare set. Undo can restore it.'
          : `Replaces all ${count} variants and custom overrides with the starter Compare set. Undo can restore them.`,
      confirmLabel: 'Reset Compare',
      tone: 'destructive',
      onConfirm: onResetCompareBoard,
    });
  }, [compareState.variants.length, onResetCompareBoard, requestConfirm]);

  const gatedClearEliminatedVariants = useCallback(() => {
    const count = compareState.variants.filter((v) => v.status === 'eliminated').length;
    if (count === 0) return;
    requestConfirm({
      title: count === 1 ? 'Clear eliminated variant' : 'Clear eliminated variants',
      description:
        count === 1
          ? 'Removes 1 eliminated variant from the Compare board. Undo can restore it.'
          : `Removes ${count} eliminated variants from the Compare board. Undo can restore them.`,
      confirmLabel: 'Clear eliminated',
      tone: 'destructive',
      onConfirm: onClearEliminatedVariants,
    });
  }, [compareState.variants, onClearEliminatedVariants, requestConfirm]);

  const gatedResetIdentity = useCallback(() => {
    requestConfirm({
      title: 'Reset profile copy',
      description:
        'Replaces your edited display name, handle, bio, metadata, and follower counts with starter profile copy. Undo can restore them.',
      confirmLabel: 'Reset profile',
      tone: 'destructive',
      onConfirm: onResetIdentity,
    });
  }, [onResetIdentity, requestConfirm]);

  const gatedResetContent = useCallback(() => {
    requestConfirm({
      title: 'Reset sample copy',
      description:
        'Replaces your edited feed post, reply thread, and DM messages with starter sample copy. Undo can restore them.',
      confirmLabel: 'Reset copy',
      tone: 'destructive',
      onConfirm: onResetContent,
    });
  }, [onResetContent, requestConfirm]);

  const gatedRevertPfp = useCallback(() => {
    if (media.pfpSample !== 'custom') {
      onRevertPfp();
      return;
    }
    requestConfirm({
      title: 'Reset avatar',
      description:
        'Replaces your uploaded avatar and resets its zoom and framing back to the starter mark. Undo can restore it.',
      confirmLabel: 'Reset avatar',
      tone: 'destructive',
      onConfirm: onRevertPfp,
    });
  }, [media.pfpSample, onRevertPfp, requestConfirm]);

  const gatedRevertBanner = useCallback(() => {
    if (!media.bannerIsCustom) {
      onRevertBanner();
      return;
    }
    requestConfirm({
      title: 'Reset banner',
      description:
        'Replaces your uploaded header banner and resets its zoom and framing back to the starter image. Undo can restore it.',
      confirmLabel: 'Reset banner',
      tone: 'destructive',
      onConfirm: onRevertBanner,
    });
  }, [media.bannerIsCustom, onRevertBanner, requestConfirm]);

  const gatedResetOnboardingTips = useCallback(() => {
    requestConfirm({
      title: 'Reset tips',
      description:
        'Clears saved tutorial and tip progress from browser storage so onboarding shows again. This cannot be reversed with Undo.',
      confirmLabel: 'Reset tips',
      tone: 'destructive',
      onConfirm: () => {
        resetAllOnboardingState();
        setMediaUsed(false);
        setMediaHintDismissed(false);
        setInlineEdited(false);
        onNotify('Onboarding tips reset');
      },
    });
  }, [onNotify, requestConfirm]);

  const gatedApplyVariantToStudio = useCallback(
    (variantId: string) => {
      const visible = getVisibleCompareVariants(compareState);
      const visIdx = visible.findIndex((v) => v.id === variantId);
      const variant = compareState.variants.find((v) => v.id === variantId);
      if (!variant) return;
      const tag = `#${String((visIdx >= 0 ? visIdx : compareState.variants.indexOf(variant)) + 1).padStart(2, '0')}`;
      const overrideCount = getVariantOverrideCount(variant);
      const desc =
        overrideCount > 0
          ? `Overwrites primary Studio media, framing, and copy with ${tag} (${variant.label}). Undo can restore your previous Studio state.`
          : `Applies ${tag} (${variant.label}) over the primary Studio workspace. Undo can restore your previous state.`;
      requestConfirm({
        title: 'Apply to Studio',
        description: desc,
        confirmLabel: 'Apply to Studio',
        tone: 'primary',
        onConfirm: () => onApplyVariantToStudio(variantId),
      });
    },
    [compareState, onApplyVariantToStudio, requestConfirm]
  );

  const gatedResetVariantOverrides = useCallback(
    (variantId: string) => {
      const visible = getVisibleCompareVariants(compareState);
      const visIdx = visible.findIndex((v) => v.id === variantId);
      const variant = compareState.variants.find((v) => v.id === variantId);
      if (!variant) return;
      const overrideCount = getVariantOverrideCount(variant);
      if (overrideCount === 0) return;
      const tag = `#${String((visIdx >= 0 ? visIdx : compareState.variants.indexOf(variant)) + 1).padStart(2, '0')}`;
      requestConfirm({
        title: 'Reset variant',
        description: `Clears ${overrideCount} custom ${
          overrideCount === 1 ? 'override' : 'overrides'
        } on ${tag} (${variant.label}) so it inherits from Studio. Undo can restore them.`,
        confirmLabel: 'Reset variant',
        tone: 'destructive',
        onConfirm: () => {
          onUpdateCompareVariant(
            variantId,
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
          onNotify(`Reset ${tag} to Studio`);
        },
      });
    },
    [compareState, onNotify, onUpdateCompareVariant, requestConfirm]
  );

  const handleDeleteCompareVariantStable = useCallback(
    (id: string) => {
      const visible = getVisibleCompareVariants(compareState);
      const visIdx = visible.findIndex((v) => v.id === id);
      const variant = compareState.variants.find((v) => v.id === id);
      if (!variant) return;
      const tag = `#${String((visIdx >= 0 ? visIdx : compareState.variants.indexOf(variant)) + 1).padStart(2, '0')}`;
      const overrideCount = getVariantOverrideCount(variant);
      requestConfirm({
        title: 'Delete variant',
        description:
          overrideCount > 0
            ? `Removes ${tag} (${variant.label}) and its ${overrideCount} custom ${
                overrideCount === 1 ? 'override' : 'overrides'
              }. Undo can restore it.`
            : `Removes ${tag} (${variant.label}) from the Compare board. Undo can restore it.`,
        confirmLabel: 'Delete variant',
        tone: 'destructive',
        onConfirm: () => {
          setSelectedVariantIds((prev) => prev.filter((x) => x !== id));
          onDeleteCompareVariant(id);
        },
      });
    },
    [compareState, onDeleteCompareVariant, requestConfirm]
  );

  const handlePasteToCompareStable = useCallback(() => {
    void actionsRef.current.handleBatchPasteToCompare();
  }, []);

  const handleExportSingleVariantStable = useCallback((v: CompareVariant) => {
    void actionsRef.current.handleExportSingleVariant(v);
  }, []);

  const handleExportVariantsRowStable = useCallback((list: CompareVariant[], lbl: string) => {
    void actionsRef.current.handleExportVariantsRow(list, lbl);
  }, []);

  const handleSaveVariantsToDriveStable = useCallback((list: CompareVariant[], lbl: string) => {
    actionsRef.current.handleSaveVariantsToDrive(list, lbl);
  }, []);

  const handleOpenBulkCopyStable = useCallback(() => {
    setOpenPopover('compare');
  }, []);

  const selectedCompareVariants = useMemo(() => {
    if (selectedVariantIds.length === 0) return [];
    const visible = getVisibleCompareVariants(compareState);
    const out: { variant: CompareVariant; index: number }[] = [];
    for (const id of selectedVariantIds) {
      const index = visible.findIndex((v) => v.id === id);
      if (index >= 0) out.push({ variant: visible[index], index });
    }
    return out;
  }, [compareState, selectedVariantIds]);

  // Single Source of Truth: Unified Studio Command & Shortcut Registry
  const cycleVerifiedBadge = useCallback(() => {
    const order = ['none', 'blue', 'gold', 'grey'] as const;
    const next = order[(order.indexOf(identity.verified) + 1) % order.length];
    onIdentityChange({ verified: next });
    onNotify(`Badge: ${next.charAt(0).toUpperCase() + next.slice(1)}`);
  }, [identity.verified, onIdentityChange, onNotify]);

  const studioCommands = useMemo<StudioCommand[]>(() => {
    const selCount = selectedFrameIds.length;
    const singleId = selCount === 1 ? selectedFrameIds[0] : null;
    const visibleCompare = getVisibleCompareVariants(compareState);
    const shortlistCompare = compareState.variants.filter(
      (v) => v.status === 'shortlist' || v.status === 'winner'
    );
    const winnerCompare = compareState.variants.filter((v) => v.status === 'winner');
    const eliminatedCount = compareState.variants.filter((v) => v.status === 'eliminated').length;

    return [
      // TOOLS
      {
        id: 'tool-select',
        label: 'Select Tool',
        category: 'Tools',
        aliases: ['pointer', 'cursor', 'arrow', 'move'],
        bindings: [{ key: 'v' }],
        showInPopover: true,
        status: tool === 'select' ? 'Active' : undefined,
        run: () => setTool('select'),
      },
      {
        id: 'tool-hand',
        label: 'Hand Tool',
        category: 'Tools',
        aliases: ['pan', 'grab', 'drag', 'move canvas'],
        bindings: [{ key: 'h' }],
        showInPopover: true,
        status: tool === 'hand' ? 'Active' : undefined,
        run: () => setTool('hand'),
      },
      {
        id: 'tool-space-pan',
        label: 'Hold to Pan',
        category: 'Tools',
        aliases: ['pan', 'spacebar'],
        displayKeys: ['Space', 'Drag'],
        showInPopover: true,
        run: () => setTool('hand'),
      },
      {
        id: 'paste-smart',
        label: 'Smart Paste Image',
        category: 'Tools',
        aliases: ['clipboard', 'paste', 'upload', 'screenshot'],
        bindings: [{ key: 'v', mod: true }],
        displayKeys: isMac ? ['⌘', 'V'] : ['Ctrl', 'V'],
        preventDefault: false,
        showInPopover: true,
        run: () => void actionsRef.current.handleSmartPaste(),
      },
      {
        id: 'toggle-palette',
        label: 'Command Palette',
        category: 'Tools',
        aliases: ['search', 'commands', 'menu', 'find'],
        bindings: [{ key: 'k', mod: true }],
        allowWhileTyping: true,
        showInPopover: true,
        run: () => setCommandPaletteOpen((o) => !o),
      },

      // NAVIGATION
      {
        id: 'fit-all',
        label: 'Fit All Sections',
        category: 'Navigation',
        aliases: ['overview', 'zoom all', 'canvas', 'home'],
        bindings: [{ key: '1', shift: true, code: 'Digit1' }],
        showInPopover: true,
        status: activeCameraTab === 'all' ? 'Active' : undefined,
        run: () => fitAll(true),
      },
      {
        id: 'fit-selection',
        label: 'Zoom to Selection',
        category: 'Navigation',
        aliases: ['focus', 'frame'],
        bindings: [{ key: '2', shift: true, code: 'Digit2' }],
        showInPopover: true,
        run: () => fitSelection(true),
      },
      {
        id: 'jump-identity',
        label: 'Go to Identity',
        category: 'Navigation',
        aliases: ['profile', 'section 1', 'avatar', 'banner'],
        bindings: [{ key: '1' }],
        showInPopover: true,
        status: activeCameraTab === 'identity' ? 'Active' : undefined,
        run: () => fitSection('identity', true),
      },
      {
        id: 'jump-feed',
        label: 'Go to Feed',
        category: 'Navigation',
        aliases: ['conversations', 'timeline', 'reply', 'dm', 'section 2'],
        bindings: [{ key: '2' }],
        showInPopover: true,
        status: activeCameraTab === 'feed' ? 'Active' : undefined,
        run: () => fitSection('feed', true),
      },
      {
        id: 'jump-posts',
        label: 'Go to 2026 Posts',
        category: 'Navigation',
        aliases: ['carousel', 'article', 'link', 'quote', 'section 3'],
        bindings: [{ key: '3' }],
        showInPopover: true,
        status: activeCameraTab === 'posts' ? 'Active' : undefined,
        run: () => fitSection('posts', true),
      },
      {
        id: 'jump-compare',
        label: 'Go to Compare Board',
        category: 'Navigation',
        aliases: ['variants', 'ab', 'matrix', 'section 4'],
        bindings: [{ key: '4' }],
        showInPopover: true,
        status: activeCameraTab === 'compare' ? 'Active' : undefined,
        run: () => fitSection('compare', true),
      },
      {
        id: 'zoom-100',
        label: 'Zoom to 100%',
        category: 'Navigation',
        aliases: ['actual size', 'reset zoom'],
        bindings: [{ key: '0' }],
        showInPopover: true,
        run: () => resetZoom100(),
      },
      {
        id: 'zoom-50',
        label: 'Zoom to 50%',
        category: 'Navigation',
        aliases: ['half zoom'],
        bindings: [{ key: '0', shift: true, code: 'Digit0' }],
        run: () => animateCameraTo({ ...cameraRef.current, zoom: 0.5 }),
      },
      {
        id: 'zoom-in',
        label: 'Zoom In',
        category: 'Navigation',
        aliases: ['plus', 'magnify'],
        bindings: [
          { key: '+', code: 'Equal' },
          { key: '=', code: 'Equal' },
        ],
        showInPopover: true,
        run: () => stepZoom(1.2),
      },
      {
        id: 'zoom-out',
        label: 'Zoom Out',
        category: 'Navigation',
        aliases: ['minus', 'shrink'],
        bindings: [
          { key: '-', code: 'Minus' },
          { key: '_', code: 'Minus' },
        ],
        showInPopover: true,
        run: () => stepZoom(1 / 1.2),
      },
      {
        id: 'tidy-layout',
        label: 'Tidy Layout',
        category: 'Navigation',
        aliases: ['align', 'reset positions', 'grid', 'organize'],
        bindings: [{ key: 'l', shift: true }],
        showInPopover: true,
        run: () => {
          setTidyAnimating(true);
          onTidyLayout();
          window.setTimeout(() => setTidyAnimating(false), 420);
        },
      },
      {
        id: 'go-home',
        label: 'Back to Landing',
        category: 'Navigation',
        aliases: ['home', 'exit studio', 'landing page'],
        run: () => onGoHome(),
      },
      ...CANVAS_FRAMES.map((frame) => ({
        id: `frame-${frame.id}`,
        label: `Focus: ${frame.title}`,
        category: 'Navigation' as const,
        aliases: ['jump', 'frame', frame.sectionId, frame.id],
        run: () => {
          setSelectedVariantIds([]);
          setSelectedFrameIds([frame.id]);
          fitFrame(frame.id, true);
        },
      })),

      // VIEW
      {
        id: 'toggle-app-theme',
        label: 'Toggle App Theme',
        category: 'View',
        aliases: ['appearance', 'light mode', 'dark mode', 'ui theme'],
        bindings: [{ key: 'l', mod: true, shift: true }],
        showInPopover: true,
        status: resolvedAppTheme === 'light' ? 'Light' : 'Dark',
        run: () => onToggleAppTheme(),
      },
      {
        id: 'app-theme-light',
        label: 'App Theme: Light',
        category: 'View',
        aliases: ['appearance', 'light mode', 'dark mode', 'ui theme'],
        status: appThemePref === 'light' ? 'Active' : undefined,
        run: () => onSetAppTheme('light'),
      },
      {
        id: 'app-theme-dark',
        label: 'App Theme: Dark',
        category: 'View',
        aliases: ['appearance', 'light mode', 'dark mode', 'ui theme'],
        status: appThemePref === 'dark' ? 'Active' : undefined,
        run: () => onSetAppTheme('dark'),
      },
      {
        id: 'app-theme-system',
        label: 'App Theme: System',
        category: 'View',
        aliases: ['appearance', 'light mode', 'dark mode', 'ui theme', 'os', 'auto'],
        status: appThemePref === 'system' ? 'Active' : undefined,
        run: () => onSetAppTheme('system'),
      },
      {
        id: 'theme-light',
        label: 'X Theme: Light',
        category: 'View',
        aliases: ['white', 'day', 'mockup theme', 'x theme'],
        bindings: [{ key: '1', alt: true, code: 'Digit1' }],
        showInPopover: true,
        status: theme === 'light' ? 'Active' : undefined,
        run: () => onThemeChange('light'),
      },
      {
        id: 'theme-dim',
        label: 'X Theme: Dim',
        category: 'View',
        aliases: ['blue', 'slate', 'mockup theme', 'x theme'],
        bindings: [{ key: '2', alt: true, code: 'Digit2' }],
        showInPopover: true,
        status: theme === 'dim' ? 'Active' : undefined,
        run: () => onThemeChange('dim'),
      },
      {
        id: 'theme-dark',
        label: 'X Theme: Lights Out',
        category: 'View',
        aliases: ['dark', 'black', 'oled', 'mockup theme', 'x theme'],
        bindings: [{ key: '3', alt: true, code: 'Digit3' }],
        showInPopover: true,
        status: theme === 'dark' ? 'Active' : undefined,
        run: () => onThemeChange('dark'),
      },
      {
        id: 'toggle-safe-zones',
        label: 'Toggle Safe Zones',
        category: 'View',
        aliases: ['crop', 'guides', 'overlay', 'margins'],
        bindings: [{ key: 's' }],
        showInPopover: true,
        status: showSafeZones ? 'On' : 'Off',
        run: () => onToggleSafeZones(),
      },
      {
        id: 'toggle-ab',
        label: 'Toggle A/B Baseline',
        category: 'View',
        aliases: ['compare default', 'baseline', 'before after'],
        bindings: [{ key: 'a' }],
        showInPopover: true,
        status: compareMode === 'B' ? 'B' : 'A',
        run: () => onCompareModeChange(compareMode === 'A' ? 'B' : 'A'),
      },
      {
        id: 'cycle-badge',
        label: 'Cycle Verified Badge',
        category: 'View',
        aliases: ['checkmark', 'squircle', 'blue', 'gold', 'grey', 'verification'],
        bindings: [{ key: 'b' }],
        showInPopover: true,
        status: identity.verified.charAt(0).toUpperCase() + identity.verified.slice(1),
        run: () => cycleVerifiedBadge(),
      },
      ...(['none', 'blue', 'gold', 'grey'] as const).map((badge) => ({
        id: `badge-${badge}`,
        label: `Badge: ${badge.charAt(0).toUpperCase() + badge.slice(1)}`,
        category: 'View' as const,
        aliases:
          badge === 'gold'
            ? ['squircle', 'organization', 'business', 'verified']
            : ['verified', 'checkmark', 'badge'],
        status: identity.verified === badge ? 'Active' : undefined,
        run: () => onIdentityChange({ verified: badge }),
      })),
      {
        id: 'toggle-liquid-glass',
        label: 'Toggle Liquid Glass Bar',
        category: 'View',
        aliases: ['glass', 'ios', 'mobile bar', 'overlay'],
        bindings: [{ key: 'g', shift: true }],
        showInPopover: true,
        status: postState.liquidGlassEnabled ? 'On' : 'Off',
        run: () => onPostChange({ liquidGlassEnabled: !postState.liquidGlassEnabled }),
      },
      {
        id: 'toggle-carousel-mode',
        label: 'Toggle Carousel Mode',
        category: 'View',
        aliases: ['legacy grid', '2026 carousel', 'swipe'],
        status: postState.carouselMode === 'carousel-2026' ? '2026' : 'Grid',
        run: () =>
          onPostChange({
            carouselMode:
              postState.carouselMode === 'carousel-2026' ? 'legacy-grid' : 'carousel-2026',
          }),
      },
      {
        id: 'toggle-article-reader',
        label: 'Toggle Article Reader',
        category: 'View',
        aliases: ['article', 'reader view', 'card'],
        status: postState.articleReaderView ? 'Reader' : 'Card',
        run: () => onPostChange({ articleReaderView: !postState.articleReaderView }),
      },
      {
        id: 'toggle-link-card',
        label: 'Toggle Link Card',
        category: 'View',
        aliases: ['link', 'preview card', 'url'],
        status: postState.linkCard.enabled ? 'On' : 'Off',
        run: () => onLinkCardChange({ enabled: !postState.linkCard.enabled }),
      },
      {
        id: 'toggle-quote-post',
        label: 'Toggle Quote Post',
        category: 'View',
        aliases: ['quote', 'qt', 'repost'],
        status: postState.quotePost.enabled ? 'On' : 'Off',
        run: () => onQuotePostChange({ enabled: !postState.quotePost.enabled }),
      },
      {
        id: 'toggle-shortcuts',
        label: 'Keyboard Shortcuts',
        category: 'View',
        aliases: ['help', 'hotkeys', 'keys'],
        bindings: [{ key: '?' }],
        showInPopover: true,
        run: () => {
          setShortcutsOpen((s) => !s);
          setZoomMenuOpen(false);
          setAppThemeMenuOpen(false);
        },
      },

      // PANELS
      {
        id: 'panel-media',
        label: 'Media Panel',
        category: 'Panels',
        aliases: ['avatar', 'banner', 'upload', 'crop', 'zoom', 'slides'],
        bindings: [{ key: 'm' }],
        showInPopover: true,
        status: openPopover === 'media' ? 'Open' : undefined,
        run: () => setOpenPopover((p) => (p === 'media' ? null : 'media')),
      },
      {
        id: 'panel-profile',
        label: 'Profile Panel',
        category: 'Panels',
        aliases: ['name', 'handle', 'bio', 'location', 'website', 'followers'],
        bindings: [{ key: 'p' }],
        showInPopover: true,
        status: openPopover === 'profile' ? 'Open' : undefined,
        run: () => setOpenPopover((p) => (p === 'profile' ? null : 'profile')),
      },
      {
        id: 'panel-posts',
        label: 'Posts Panel',
        category: 'Panels',
        aliases: ['2026 posts', 'carousel', 'article', 'copy', 'metrics'],
        bindings: [{ key: 'f' }],
        showInPopover: true,
        status: openPopover === 'posts' ? 'Open' : undefined,
        run: () => setOpenPopover((p) => (p === 'posts' ? null : 'posts')),
      },
      {
        id: 'panel-compare',
        label: 'Compare Panel',
        category: 'Panels',
        aliases: ['variants', 'bulk copy', 'matrix', 'batch paste'],
        bindings: [{ key: 'c' }],
        showInPopover: true,
        status: openPopover === 'compare' ? 'Open' : undefined,
        run: () => setOpenPopover((p) => (p === 'compare' ? null : 'compare')),
      },

      // COMPARE
      {
        id: 'compare-add',
        label: 'Add Compare Variant',
        category: 'Compare',
        aliases: ['new variant', 'duplicate', 'create'],
        bindings: [{ key: 'n', shift: true }],
        showInPopover: true,
        run: () => {
          onAddCompareVariant();
          fitSection('compare', true);
        },
      },
      {
        id: 'compare-theme-matrix',
        label: 'Spawn Theme Matrix',
        category: 'Compare',
        aliases: ['light dim dark', 'compare themes'],
        run: () => {
          onSpawnThemeMatrix();
          fitSection('compare', true);
        },
      },
      {
        id: 'compare-format-matrix',
        label: 'Spawn Format Matrix',
        category: 'Compare',
        aliases: ['7 formats', 'compare posts', 'carousel article'],
        run: () => {
          onSpawnFormatMatrix();
          fitSection('compare', true);
        },
      },
      {
        id: 'compare-hide-out',
        label: 'Toggle Hide Eliminated',
        category: 'Compare',
        aliases: ['filter', 'eliminated', 'hide out'],
        status: compareState.hideEliminated ? 'On' : 'Off',
        run: () => onUpdateCompareConfig({ hideEliminated: !compareState.hideEliminated }),
      },
      {
        id: 'compare-clear-out',
        label: 'Clear Eliminated Variants',
        category: 'Compare',
        aliases: ['delete', 'cleanup', 'remove'],
        disabled: eliminatedCount === 0,
        run: () => gatedClearEliminatedVariants(),
      },
      {
        id: 'compare-reset',
        label: 'Reset Compare Board',
        category: 'Compare',
        aliases: ['clear variants', 'restore'],
        run: () => gatedResetCompareBoard(),
      },
      ...(
        [
          { value: 'feed-post', label: 'Feed' },
          { value: 'desktop-profile', label: 'Desktop' },
          { value: 'mobile-profile', label: 'Mobile' },
          { value: 'hover-card', label: 'Hover' },
          { value: 'pfp-matrix', label: 'PFP Matrix' },
          { value: 'banner-strip', label: 'Banner Strip' },
        ] as const
      ).map((mode) => ({
        id: `compare-surface-${mode.value}`,
        label: `Compare Surface: ${mode.label}`,
        category: 'Compare' as const,
        aliases: ['surface', 'mode', mode.value],
        status: compareState.surfaceMode === mode.value ? 'Active' : undefined,
        run: () => {
          onUpdateCompareConfig({ surfaceMode: mode.value });
          fitSection('compare', true);
        },
      })),

      // HISTORY
      {
        id: 'undo',
        label: 'Undo',
        category: 'History',
        aliases: ['revert', 'back'],
        bindings: [{ key: 'z', mod: true }],
        showInPopover: true,
        disabled: !canUndo,
        run: () => {
          onUndo();
        },
      },
      {
        id: 'redo',
        label: 'Redo',
        category: 'History',
        aliases: ['forward'],
        bindings: [
          { key: 'z', mod: true, shift: true },
          ...(isMac ? [] : [{ key: 'y', mod: true }]),
        ],
        showInPopover: true,
        disabled: !canRedo,
        run: () => {
          onRedo();
        },
      },
      {
        id: 'reset-avatar',
        label: 'Reset Avatar',
        category: 'History',
        aliases: ['revert pfp', 'default avatar'],
        run: () => gatedRevertPfp(),
      },
      {
        id: 'reset-banner',
        label: 'Reset Banner',
        category: 'History',
        aliases: ['revert header', 'default banner'],
        run: () => gatedRevertBanner(),
      },
      {
        id: 'reset-identity',
        label: 'Reset Profile Copy',
        category: 'History',
        aliases: ['default bio', 'name', 'handle'],
        run: () => gatedResetIdentity(),
      },
      {
        id: 'reset-content',
        label: 'Reset Sample Copy',
        category: 'History',
        aliases: ['default tweet', 'reply', 'dm'],
        run: () => gatedResetContent(),
      },
      {
        id: 'reset-all',
        label: 'Reset All Defaults',
        category: 'History',
        aliases: ['factory reset', 'clear all'],
        run: () => gatedResetAll(),
      },

      // SELECTION
      {
        id: 'select-all',
        label: 'Select All Frames',
        category: 'Selection',
        aliases: ['all artboards', 'multi select'],
        bindings: [{ key: 'a', mod: true }],
        showInPopover: true,
        run: () => setSelectedFrameIds(CANVAS_FRAMES.map((f) => f.id)),
      },
      {
        id: 'deselect',
        label: 'Clear Selection',
        category: 'Selection',
        aliases: ['unselect', 'escape'],
        displayKeys: ['Esc'],
        showInPopover: true,
        disabled: selCount === 0 && selectedVariantIds.length === 0,
        run: () => {
          setSelectedFrameIds([]);
          setSelectedVariantIds([]);
        },
      },

      // EXPORT (Local Zero-Chrome High-DPI only)
      {
        id: 'export-menu',
        label: 'Toggle Export Menu',
        category: 'Export',
        aliases: ['download', 'png', 'save'],
        bindings: [{ key: 'e', shift: true }],
        showInPopover: true,
        run: () => setExportMenuOpen((o) => !o),
      },
      {
        id: 'export-primary',
        label:
          selCount > 1
            ? `Export ${selCount} Selected PNG`
            : singleId
            ? `Export ${CANVAS_FRAME_MAP[singleId].title}`
            : 'Export Section Board PNG',
        category: 'Export',
        aliases: ['download png', 'save image', 'render'],
        bindings: [{ key: 'e', mod: true }],
        showInPopover: true,
        run: () => {
          if (selCount > 1) void actionsRef.current.handleExportSelectedCombined('canvas');
          else if (singleId) void actionsRef.current.handleExportFrame(singleId);
          else void actionsRef.current.handleExportSectionBoard();
        },
      },
      {
        id: 'copy-png',
        label: 'Copy Selection as PNG',
        category: 'Export',
        aliases: ['clipboard', 'copy image', 'copy png'],
        bindings: [{ key: 'c', mod: true, shift: true }],
        showInPopover: true,
        disabled: selCount === 0,
        run: () => {
          if (selCount > 1) void actionsRef.current.handleCopySelectedCombined();
          else if (singleId) void actionsRef.current.handleCopyFrame(singleId);
        },
      },
      {
        id: 'export-row',
        label: 'Export Clean Row PNG',
        category: 'Export',
        aliases: ['combined row', 'strip', 'side by side'],
        disabled: selCount < 2,
        run: () => void actionsRef.current.handleExportSelectedCombined('row'),
      },
      {
        id: 'export-separate',
        label: 'Export Separate PNGs',
        category: 'Export',
        aliases: ['batch', 'multiple files'],
        disabled: selCount < 2,
        run: () => void actionsRef.current.handleExportSelectedSeparate(),
      },
      {
        id: 'export-section',
        label: 'Export Full Section Board',
        category: 'Export',
        aliases: ['board png', 'section'],
        run: () => void actionsRef.current.handleExportSectionBoard(),
      },
      {
        id: 'export-cropped-assets',
        label: 'Export 400×400 & 1500×500',
        category: 'Export',
        aliases: ['avatar', 'banner', 'x ready', 'crop'],
        run: () => void actionsRef.current.handleDownloadCroppedAssets(),
      },
      {
        id: 'export-compare-visible',
        label: 'Export Compare Visible Row',
        category: 'Export',
        aliases: ['compare png', 'variants'],
        disabled: visibleCompare.length === 0,
        run: () => void actionsRef.current.handleExportVariantsRow(visibleCompare, 'visible'),
      },
      {
        id: 'export-compare-shortlist',
        label: 'Export Compare Shortlist Row',
        category: 'Export',
        aliases: ['shortlist png'],
        disabled: shortlistCompare.length === 0,
        run: () => void actionsRef.current.handleExportVariantsRow(shortlistCompare, 'shortlist'),
      },
      {
        id: 'export-compare-winners',
        label: 'Export Compare Winners Row',
        category: 'Export',
        aliases: ['winners png'],
        disabled: winnerCompare.length === 0,
        run: () => void actionsRef.current.handleExportVariantsRow(winnerCompare, 'winners'),
      },
      ...([2, 3, 4] as const).map((sc) => ({
        id: `export-scale-${sc}x`,
        label: `Export Scale: ${sc}x`,
        category: 'Export' as const,
        aliases: ['dpi', 'resolution', `${sc}x`],
        status: exportScale === sc ? 'Active' : undefined,
        run: () => setExportScale(sc),
      })),
      {
        id: 'export-transparent',
        label: 'Transparent Background',
        category: 'Export',
        aliases: ['alpha', 'no background', 'transparent'],
        status: exportTransparent ? 'On' : 'Off',
        run: () => setExportTransparent((t) => !t),
      },
      {
        id: 'start-tutorial',
        label: 'Start Interactive Tutorial',
        category: 'View',
        aliases: ['guide', 'help', 'onboarding', 'walkthrough', 'tour', 'tutorial'],
        run: () => {
          setShortcutsOpen(false);
          setTourStepIndex(0);
          setTourStepCompleted(false);
          setTourMinimized(false);
          setTourOpen(true);
        },
      },
      {
        id: 'reset-onboarding-tips',
        label: 'Reset Tips',
        category: 'View',
        aliases: ['reset onboarding', 'reset hints', 'show tips', 'onboarding'],
        run: () => gatedResetOnboardingTips(),
      },
    ];
  }, [
    activeCameraTab,
    animateCameraTo,
    appThemePref,
    canRedo,
    canUndo,
    compareMode,
    compareState,
    cycleVerifiedBadge,
    exportScale,
    exportTransparent,
    fitAll,
    fitFrame,
    fitSection,
    fitSelection,
    gatedClearEliminatedVariants,
    gatedResetAll,
    gatedResetCompareBoard,
    gatedResetContent,
    gatedResetIdentity,
    gatedResetOnboardingTips,
    gatedRevertBanner,
    gatedRevertPfp,
    identity.verified,
    isMac,
    onAddCompareVariant,
    onCompareModeChange,
    onGoHome,
    onIdentityChange,
    onLinkCardChange,
    onNotify,
    onPostChange,
    onQuotePostChange,
    onRedo,
    onSetAppTheme,
    onSpawnFormatMatrix,
    onSpawnThemeMatrix,
    onThemeChange,
    onTidyLayout,
    onToggleAppTheme,
    onToggleSafeZones,
    onUndo,
    onUpdateCompareConfig,
    openPopover,
    postState.articleReaderView,
    postState.carouselMode,
    postState.linkCard.enabled,
    postState.liquidGlassEnabled,
    postState.quotePost.enabled,
    resetZoom100,
    resolvedAppTheme,
    selectedFrameIds,
    selectedVariantIds.length,
    showSafeZones,
    stepZoom,
    theme,
    tool,
  ]);

  commandsRef.current = studioCommands;

  const commandMap = useMemo(
    () => Object.fromEntries(studioCommands.map((c) => [c.id, c])) as Record<string, StudioCommand>,
    [studioCommands]
  );

  const popoverShortcutGroups = useMemo(
    () =>
      CATEGORY_ORDER.map((category) => ({
        category,
        items: studioCommands.filter((c) => c.category === category && c.showInPopover),
      })).filter((g) => g.items.length > 0),
    [studioCommands]
  );

  // Render exact authentic X mockup content inside each frame
  const renderFrameContent = (frameId: CanvasFrameId, activeTheme: XTheme): ReactNode => {
    const screenProps = {
      media: effectiveMedia,
      identity,
      content,
      theme: activeTheme,
      showSafeZones,
      onIdentityChange,
      onContentChange,
      onUploadPfp,
      onUploadBanner,
    };

    const postBaseProps = {
      media: effectiveMedia,
      identity,
      theme: activeTheme,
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
    };

    switch (frameId) {
      case 'desktop-profile':
        return (
          <div className="overflow-hidden rounded-[12px] border border-[#1F1F25]">
            <DesktopProfileScreen {...screenProps} />
          </div>
        );
      case 'mobile-profile':
        return <MobileProfileScreen {...screenProps} />;
      case 'hover-card':
        return (
          <div className="overflow-hidden rounded-[12px] border border-[#1F1F25]">
            <HoverCardScreen {...screenProps} />
          </div>
        );
      case 'who-to-follow':
        return (
          <div className="overflow-hidden rounded-[12px] border border-[#1F1F25]">
            <WhoToFollowScreen {...screenProps} />
          </div>
        );
      case 'stress-test':
        return (
          <div className="overflow-hidden rounded-[12px] border border-[#1F1F25]">
            <StressTestScreen {...screenProps} />
          </div>
        );
      case 'home-feed':
        return (
          <div className="overflow-hidden rounded-[12px] border border-[#1F1F25]">
            <HomeFeedScreen {...screenProps} />
          </div>
        );
      case 'reply-thread':
        return (
          <div className="overflow-hidden rounded-[12px] border border-[#1F1F25]">
            <ReplyThreadScreen {...screenProps} />
          </div>
        );
      case 'direct-messages':
        return (
          <div className="overflow-hidden rounded-[12px] border border-[#1F1F25]">
            <DirectMessagesScreen {...screenProps} />
          </div>
        );
      case 'carousel-desktop':
        return (
          <DesktopPostColumn
            {...postBaseProps}
            postState={{ ...postState, format: 'carousel' }}
          />
        );
      case 'carousel-mobile':
        return (
          <MobilePostFrame
            {...postBaseProps}
            postState={{ ...postState, format: 'carousel' }}
          />
        );
      case 'article-card':
        return (
          <DesktopPostColumn
            {...postBaseProps}
            postState={{ ...postState, format: 'article' }}
          />
        );
      case 'long-post-link':
        return (
          <DesktopPostColumn
            {...postBaseProps}
            postState={{
              ...postState,
              format: 'link-quote',
              lengthMode: 'long',
            }}
          />
        );
    }
  };

  // Dynamic dot grid synced strictly to pan & zoom (finite-guarded)
  const safeZoom = Number.isFinite(camera.zoom) && camera.zoom > 0 ? clampZoom(camera.zoom) : 0.65;
  const safePanX = Number.isFinite(camera.panX) ? camera.panX : 40;
  const safePanY = Number.isFinite(camera.panY) ? camera.panY : 80;
  const baseGrid = safeZoom < 0.45 ? 48 : 24;
  const gridStep = Math.max(8, baseGrid * safeZoom);
  const dotRadius = Math.max(0.85, Math.min(1.25, safeZoom * 1.1));
  const bgPosX = ((safePanX % gridStep) + gridStep) % gridStep;
  const bgPosY = ((safePanY % gridStep) + gridStep) % gridStep;

  // Projected screen-space contextual mini-bar position for single or multi-selection
  const singleSelectedId = selectedFrameIds.length === 1 ? selectedFrameIds[0] : null;
  const singleSelectedMeta = singleSelectedId ? CANVAS_FRAME_MAP[singleSelectedId] : null;
  const singleOverride = singleSelectedId ? frameThemeOverrides[singleSelectedId] : undefined;

  const selectionWorldRect = useMemo<Rect | null>(() => {
    if (selectedFrameIds.length === 0) return null;
    const rects = selectedFrameIds.map((id) => getFrameRect(id, framePositions, measuredHeights));
    return unionRects(rects);
  }, [selectedFrameIds, framePositions, measuredHeights]);

  const groupOverrideIds = useMemo(
    () => selectedFrameIds.filter((id) => CANVAS_FRAME_MAP[id].supportsThemeOverride),
    [selectedFrameIds]
  );

  const sharedGroupOverride = useMemo<XTheme | 'mixed' | 'sync'>(() => {
    if (groupOverrideIds.length === 0) return 'sync';
    const first = frameThemeOverrides[groupOverrideIds[0]];
    const allSame = groupOverrideIds.every((id) => frameThemeOverrides[id] === first);
    if (!allSame) return 'mixed';
    return first ?? 'sync';
  }, [groupOverrideIds, frameThemeOverrides]);

  const miniBarStyle = selectionWorldRect
    ? (() => {
        const centerX = (selectionWorldRect.x + selectionWorldRect.w / 2) * safeZoom + safePanX;
        const headerOffset =
          selectedFrameIds.length > 1
            ? CANVAS_FRAME_HEADER_HEIGHT + 16
            : CANVAS_FRAME_HEADER_HEIGHT;
        const topY = (selectionWorldRect.y - headerOffset) * safeZoom + safePanY;
        const vw = viewportRef.current?.clientWidth ?? 1280;
        const halfPad = selectedFrameIds.length > 1 ? 230 : 180;
        const clampedX = Math.max(halfPad, Math.min(vw - halfPad, centerX));
        const clampedY = Math.max(72, topY - 14);
        return { left: clampedX, top: clampedY };
      })()
    : null;

  return (
    <div
      ref={viewportRef}
      data-canvas-bg="true"
      onPointerDownCapture={handleViewportPointerDownCapture}
      onClickCapture={handleViewportClickCapture}
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerCancel={handleViewportPointerUp}
      className={`fixed inset-0 h-[100dvh] w-screen touch-none overscroll-none select-none overflow-hidden bg-[var(--xs-canvas)] text-[var(--xs-text)] ${
        isPanning ? 'cursor-grabbing' : handActive ? 'cursor-grab' : 'cursor-default'
      }`}
      style={{
        backgroundImage: `radial-gradient(var(--xs-dot) ${dotRadius}px, transparent 0)`,
        backgroundSize: `${gridStep}px ${gridStep}px`,
        backgroundPosition: `${bgPosX}px ${bgPosY}px`,
      }}
    >
      {/* LAYER 1: ISOLATED INFINITE CANVAS WORLD */}
      <div className="relative z-0 isolate h-full w-full">
        {/* GPU-ACCELERATED INFINITE WORLD LAYER */}
        <div
          data-canvas-bg="true"
          className="absolute left-0 top-0 origin-top-left will-change-transform"
          style={{
            transform: `translate3d(${safePanX}px, ${safePanY}px, 0) scale(${safeZoom})`,
            transition: cameraAnimating
              ? 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'none',
          }}
        >
        {/* 3 FIGMA SECTION PLATES */}
        {CANVAS_SECTIONS.map((section) => {
          const b = sectionBoundsMap[section.id];
          return (
            <div
              key={section.id}
              data-canvas-bg="true"
              className="absolute rounded-[22px] border border-[var(--xs-border-subtle)] bg-[var(--xs-surface-subtle)]"
              style={{
                left: b.x,
                top: b.y,
                width: b.w,
                height: b.h,
                transition: tidyAnimating
                  ? 'left 360ms cubic-bezier(0.22, 1, 0.36, 1), top 360ms cubic-bezier(0.22, 1, 0.36, 1), width 360ms cubic-bezier(0.22, 1, 0.36, 1), height 360ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'none',
              }}
            >
              {/* Crisp top-left floating Section pill label */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fitSection(section.id, true);
                }}
                title={`Zoom to ${section.label}`}
                className="xs-hud absolute -top-9 left-0 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[12px] font-medium text-[var(--xs-text-sub)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
              >
                <span>{section.label}</span>
              </button>
            </div>
          );
        })}

        {/* SECTION 4: MULTI-VARIANT COMPARE BOARD */}
        <CompareBoardSection
          bounds={sectionBoundsMap.compare}
          compareState={compareState}
          globalTheme={theme}
          showSafeZones={showSafeZones}
          media={media}
          identity={identity}
          content={content}
          postState={postState}
          selectedVariantIds={selectedVariantIds}
          exportSurfaceRefs={compareExportSurfaceRefs}
          onSelectVariant={handleSelectCompareVariant}
          onUpdateConfig={onUpdateCompareConfig}
          onAddVariant={onAddCompareVariant}
          onAddCompareFiles={onAddCompareFiles}
          onSpawnThemeMatrix={onSpawnThemeMatrix}
          onSpawnFormatMatrix={onSpawnFormatMatrix}
          onOpenBulkCopy={handleOpenBulkCopyStable}
          onUpdateVariant={onUpdateCompareVariant}
          onDuplicateVariant={onDuplicateCompareVariant}
          onDeleteVariant={handleDeleteCompareVariantStable}
          onUploadVariantMedia={onUploadVariantMedia}
          onApplyImagesToVariant={onApplyImagesToVariant}
          onClearVariantMediaSlot={onClearVariantMediaSlot}
          onResetVariantMediaSlot={onResetVariantMediaSlot}
          onUpdateVariantSlides={onUpdateVariantSlides}
          onVariantTransformStart={onVariantTransformStart}
          onVariantTransformEnd={onVariantTransformEnd}
          onUpdateVariantTransform={onUpdateVariantTransform}
          onResetVariantTransform={onResetVariantTransform}
          onResetVariantOverrides={gatedResetVariantOverrides}
          onApplyVariantToStudio={gatedApplyVariantToStudio}
          onNotify={onNotify}
          onPasteToCompare={handlePasteToCompareStable}
          onExportSingleVariant={handleExportSingleVariantStable}
          onExportVariantsRow={handleExportVariantsRowStable}
          onSaveVariantsToDrive={handleSaveVariantsToDriveStable}
          overlayDismissTick={overlayDismissTick}
        />

        {/* 12 DRAGGABLE ARTBOARD FRAMES (strict outer shell vs pure .export-surface separation) */}
        {CANVAS_FRAMES.map((frame) => {
          const pos = framePositions[frame.id];
          const isSelected = selectedFrameIds.includes(frame.id);
          const activeTheme = frameThemeOverrides[frame.id] ?? theme;
          const h = measuredHeights[frame.id] ?? frame.estimatedHeight;

          return (
            <div
              key={frame.id}
              className="canvas-frame-shell group absolute"
              style={{
                left: pos.x,
                top: pos.y,
                width: frame.width,
                transition: tidyAnimating
                  ? 'left 360ms cubic-bezier(0.22, 1, 0.36, 1), top 360ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'none',
              }}
              onClick={(e) => {
                if (handActive) return;
                if ((e.target as HTMLElement).closest('[data-frame-handle="true"]')) return;
                e.stopPropagation();
                if (e.shiftKey) {
                  toggleFrameSelection(frame.id);
                } else {
                  setMultiExportMenuOpen(false);
                  setSelectedFrameIds([frame.id]);
                }
              }}
            >
              {/* Figma-style Top Frame Title Label (drag handle — ignored in exports) */}
              <div
                data-frame-handle="true"
                data-export-ignore="true"
                onPointerDown={(e) => startFrameDrag(frame.id, e)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setSelectedFrameIds([frame.id]);
                  fitFrame(frame.id, true);
                }}
                className={`xs-mono-tech mb-2 flex h-[20px] items-center justify-between gap-2 whitespace-nowrap ${
                  handActive ? 'cursor-grab' : 'cursor-move'
                } ${
                  isSelected
                    ? 'text-[var(--xs-text)]'
                    : 'text-[var(--xs-text-muted)] group-hover:text-[var(--xs-text)]'
                }`}
              >
                <span className="truncate">
                  {frame.title} · {frame.width}×{h}
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  {!inlineEdited &&
                    frame.id !== 'who-to-follow' &&
                    frame.id !== 'stress-test' && (
                      <span
                        data-export-ignore="true"
                        className="xs-popover rounded-[5px] px-1.5 py-[1px] font-sans text-[10px] font-medium text-[var(--xs-text-secondary)] opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                      >
                        Double-click to edit
                      </span>
                    )}
                  {frameThemeOverrides[frame.id] && (
                    <span className="capitalize text-[var(--xs-text-secondary)]">
                      {frameThemeOverrides[frame.id]}
                    </span>
                  )}
                </div>
              </div>

              {/* Relative wrapper holds sibling selection ring overlay + isolated pure .export-surface */}
              <div className="relative">
                {/* Crisp non-export sibling edge so white X cards pop cleanly in Light Mode */}
                <div
                  data-export-ignore="true"
                  className="pointer-events-none absolute inset-0 z-[5] rounded-[14px]"
                  style={{ boxShadow: 'var(--xs-frame-edge)' }}
                />

                {/* Concentric selection / hover ring sibling overlay — NEVER wraps or contaminates .export-surface */}
                <div
                  data-export-ignore="true"
                  className={`pointer-events-none absolute -inset-[3px] z-10 rounded-[17px] transition-all duration-150 ${
                    isSelected
                      ? 'opacity-100 ring-[1.5px] ring-[#3B82F6] shadow-[0_0_0_4px_rgba(59,130,246,0.12)]'
                      : 'opacity-0 ring-1 ring-[var(--xs-border-strong)] group-hover:opacity-100'
                  }`}
                />

                {/* Pure 1:1 Export Surface (zero rings, borders, shadows, or editor chrome) */}
                <div
                  ref={(el) => {
                    exportSurfaceRefs.current[frame.id] = el;
                  }}
                  className={`export-surface relative overflow-hidden rounded-[14px] ${
                    handActive ? 'pointer-events-none' : 'pointer-events-auto'
                  }`}
                >
                  {renderFrameContent(frame.id, activeTheme)}
                </div>
              </div>
            </div>
          );
        })}

        {/* Dashed outer group bounding box when 2+ frames are selected */}
        {selectedFrameIds.length > 1 && selectionWorldRect && (
          <div
            data-export-ignore="true"
            className="pointer-events-none absolute rounded-[18px]"
            style={{
              left: selectionWorldRect.x - 14,
              top: selectionWorldRect.y - CANVAS_FRAME_HEADER_HEIGHT - 12,
              width: selectionWorldRect.w + 28,
              height: selectionWorldRect.h + CANVAS_FRAME_HEADER_HEIGHT + 26,
              border: '1px dashed rgba(59, 130, 246, 0.55)',
            }}
          />
        )}
        </div>
      </div>

      {/* MARQUEE / LASSO BOX SELECTION (screen-space overlay) */}
      {marquee && (
        <div
          data-export-ignore="true"
          className="pointer-events-none fixed z-30 rounded-[2px] border border-[#3B82F6] bg-[#3B82F6]/10"
          style={{
            left: marquee.x,
            top: marquee.y,
            width: marquee.w,
            height: marquee.h,
          }}
        />
      )}

      {/* SCREEN-SPACE CONSTANT CONTEXTUAL FRAME MINI-BAR (1 frame) */}
      {singleSelectedId && singleSelectedMeta && miniBarStyle && (
        <div
          data-canvas-hud="true"
          className="xs-popover fixed z-30 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-[10px] p-1 backdrop-blur-md"
          style={{ left: miniBarStyle.left, top: miniBarStyle.top }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {singleSelectedMeta.supportsThemeOverride && (
            <>
              <div className="flex items-center gap-0.5">
                {(['sync', 'light', 'dim', 'dark'] as const).map((opt) => {
                  const active = opt === 'sync' ? !singleOverride : singleOverride === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      title={opt === 'sync' ? 'Sync with global X theme' : `X theme: ${opt}`}
                      onClick={() =>
                        onSetFrameThemeOverride(
                          [singleSelectedId],
                          `Set ${singleSelectedMeta.title} X Theme`,
                          opt === 'sync' ? undefined : opt
                        )
                      }
                      className={`xs-ui-caption inline-flex h-6 items-center gap-1 rounded-[6px] px-2 font-medium capitalize transition-colors ${
                        active
                          ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                          : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                      }`}
                    >
                      {opt === 'sync' ? 'Sync' : <ThemeMiniIcon theme={opt} />}
                    </button>
                  );
                })}
              </div>
              <span className="h-4 w-px bg-[var(--xs-border)]" />
            </>
          )}

          <button
            type="button"
            title={getCommandTooltip('Zoom to focus', commandMap['fit-selection'], isMac)}
            aria-label="Zoom to focus"
            onClick={() => fitFrame(singleSelectedId, true)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            title={`Copy PNG (${exportScale}x)`}
            aria-label="Copy PNG"
            onClick={() => handleCopyFrame(singleSelectedId)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <div ref={singleExportBtnRef} className="relative flex items-center">
            <button
              type="button"
              disabled={exporting}
              title={`Download ${exportScale}x PNG`}
              onClick={() => handleExportFrame(singleSelectedId)}
              className="xs-ui-caption inline-flex h-6 items-center gap-1 rounded-l-[6px] bg-[var(--xs-cta-bg)] pl-2 pr-1.5 font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)] disabled:opacity-50"
            >
              <Download className="h-3 w-3" strokeWidth={1.75} />
              <span>{exportScale}x</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              aria-label="More export options"
              onClick={() => setSingleExportMenuOpen((o) => !o)}
              className="inline-flex h-6 items-center rounded-r-[6px] border-l border-current/15 bg-[var(--xs-cta-bg)] px-1 text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)] disabled:opacity-50"
            >
              <ChevronDown className="h-3 w-3 opacity-80" strokeWidth={1.75} />
            </button>

            <AnchoredPortalMenu
              open={singleExportMenuOpen}
              anchorRef={singleExportBtnRef}
              onClose={() => setSingleExportMenuOpen(false)}
              align="end"
              side="bottom"
              offset={8}
              zIndexClass="z-[115]"
              ariaLabel="Single frame export options"
              className="xs-popover w-[228px] rounded-xl p-1 backdrop-blur-xl"
            >
              <button
                type="button"
                disabled={exporting}
                onClick={() => {
                  setSingleExportMenuOpen(false);
                  void handleExportFrame(singleSelectedId);
                }}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span>Download PNG ({exportScale}x)</span>
              </button>
              {GOOGLE_DRIVE_EXPORT_ENABLED && (
                <>
                  <div className="my-1 h-px bg-[var(--xs-border)]" />
                  <button
                    type="button"
                    disabled={exporting}
                    title="Uploads directly from your browser to your Drive"
                    onClick={() => void executeDriveAction({ type: 'single', frameId: singleSelectedId })}
                    className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                  >
                    <GoogleDriveIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>Save to Google Drive</span>
                  </button>
                  {driveConnected && (
                    <div className="mt-1 flex items-center justify-between border-t border-[var(--xs-border)] px-2.5 pb-1 pt-1.5">
                      <span className="xs-mono-tech inline-flex items-center gap-1.5 text-[10px] text-[var(--xs-text-muted)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Drive connected
                      </span>
                      <button
                        type="button"
                        onClick={handleDisconnectDrive}
                        className="xs-ui-caption text-[11px] text-[var(--xs-text-muted)] transition-colors hover:text-[var(--xs-text)]"
                      >
                        Disconnect
                      </button>
                    </div>
                  )}
                </>
              )}
            </AnchoredPortalMenu>
          </div>
        </div>
      )}

      {/* SCREEN-SPACE CONSTANT CONTEXTUAL MULTI-SELECT BAR (2+ frames) */}
      {selectedFrameIds.length > 1 && miniBarStyle && (
        <div
          data-canvas-hud="true"
          className="xs-popover fixed z-30 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-[10px] p-1 backdrop-blur-md"
          style={{ left: miniBarStyle.left, top: miniBarStyle.top }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="xs-mono-tech inline-flex h-6 items-center whitespace-nowrap rounded-[6px] bg-[#3B82F6]/15 px-2 text-[var(--xs-accent-text)]">
            {selectedFrameIds.length} selected
          </span>

          {groupOverrideIds.length > 0 && (
            <>
              <span className="h-4 w-px bg-[var(--xs-border)]" />
              <div className="flex items-center gap-0.5">
                {(['sync', 'light', 'dim', 'dark'] as const).map((opt) => {
                  const active = sharedGroupOverride === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      title={
                        opt === 'sync'
                          ? `Sync ${groupOverrideIds.length} frames with global X theme`
                          : `Set ${groupOverrideIds.length} frames X theme to ${opt}`
                      }
                      onClick={() =>
                        onSetFrameThemeOverride(
                          groupOverrideIds,
                          `Set ${groupOverrideIds.length} frames X Theme`,
                          opt === 'sync' ? undefined : opt
                        )
                      }
                      className={`xs-ui-caption inline-flex h-6 items-center gap-1 rounded-[6px] px-2 font-medium capitalize transition-colors ${
                        active
                          ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                          : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                      }`}
                    >
                      {opt === 'sync' ? 'Sync' : <ThemeMiniIcon theme={opt} />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <span className="h-4 w-px bg-[var(--xs-border)]" />

          <button
            type="button"
            title={getCommandTooltip('Zoom to selection', commandMap['fit-selection'], isMac)}
            aria-label="Zoom to selection"
            onClick={() => fitSelection(true)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            disabled={exporting}
            title={`Copy combined PNG (${exportScale}x)`}
            aria-label="Copy combined PNG"
            onClick={handleCopySelectedCombined}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)] disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <div ref={multiExportBtnRef} className="relative">
            <button
              type="button"
              disabled={exporting}
              onClick={() => setMultiExportMenuOpen((o) => !o)}
              className="xs-ui-caption inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-[6px] bg-[var(--xs-cta-bg)] px-2 font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)] disabled:opacity-50"
            >
              <Download className="h-3 w-3" strokeWidth={1.75} />
              <span>Export {selectedFrameIds.length} PNG</span>
              <ChevronDown className="h-3 w-3 opacity-70" strokeWidth={1.75} />
            </button>

            <AnchoredPortalMenu
              open={multiExportMenuOpen}
              anchorRef={multiExportBtnRef}
              onClose={() => setMultiExportMenuOpen(false)}
              align="end"
              side="bottom"
              offset={8}
              zIndexClass="z-[115]"
              ariaLabel="Multi-select export options"
              className="xs-popover w-[252px] rounded-xl p-1 backdrop-blur-xl"
            >
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExportSelectedCombined('canvas')}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span className="truncate">Combined PNG (Canvas Layout)</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExportSelectedCombined('row')}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
              >
                <Rows3 className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span className="truncate">Combined PNG (Clean Row)</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportSelectedSeparate}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
              >
                <Files className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span className="truncate">Separate PNGs ({selectedFrameIds.length} files)</span>
              </button>
              {GOOGLE_DRIVE_EXPORT_ENABLED && (
                <>
                  <div className="my-1 h-px bg-[var(--xs-border)]" />
                  <div className="px-2.5 pb-0.5 pt-1">
                    <span className="xs-mono-tech text-[10px] text-[var(--xs-text-muted)]">
                      Google Drive
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={exporting}
                    title="Uploads directly from your browser to your Drive"
                    onClick={() =>
                      void executeDriveAction({ type: 'multi-combined', layout: 'canvas' })
                    }
                    className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                  >
                    <GoogleDriveIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Save to Google Drive</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    title="Uploads directly from your browser to your Drive"
                    onClick={() =>
                      void executeDriveAction({ type: 'multi-combined', layout: 'row' })
                    }
                    className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[var(--xs-text-sub)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                  >
                    <Rows3 className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                    <span className="truncate">Clean Row to Drive</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    title="Uploads directly from your browser to your Drive"
                    onClick={() => void executeDriveAction({ type: 'multi-separate' })}
                    className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[var(--xs-text-sub)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                  >
                    <Files className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                    <span className="truncate">Separate PNGs to Drive</span>
                  </button>
                  {driveConnected && (
                    <div className="mt-1 flex items-center justify-between border-t border-[var(--xs-border)] px-2.5 pb-1 pt-1.5">
                      <span className="xs-mono-tech inline-flex items-center gap-1.5 text-[10px] text-[var(--xs-text-muted)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Drive connected
                      </span>
                      <button
                        type="button"
                        onClick={handleDisconnectDrive}
                        className="xs-ui-caption text-[11px] text-[var(--xs-text-muted)] transition-colors hover:text-[var(--xs-text)]"
                      >
                        Disconnect
                      </button>
                    </div>
                  )}
                </>
              )}
            </AnchoredPortalMenu>
          </div>
        </div>
      )}

      {/* HUD 1: TOP-LEFT FLOATING PILL */}
      <div
        data-canvas-hud="true"
        data-tour-target="hud-top-left"
        className="xs-hud fixed left-3 top-3 z-40 flex h-10 items-center gap-2 rounded-xl px-2 backdrop-blur-md sm:left-4 sm:top-4"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onGoHome}
          title="Back to landing page"
          className="inline-flex h-7 shrink-0 items-center gap-2 rounded-[7px] px-1.5 transition-colors hover:bg-[var(--xs-hover)]"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-[5px] bg-[var(--xs-cta-bg)] text-[var(--xs-cta-text)]">
            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" aria-hidden="true">
              <path
                d="M4 4 L20 20 M20 4 L4 20"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="xs-ui-label whitespace-nowrap text-[var(--xs-text)]">XStage</span>
        </button>

        <span className="h-4 w-px bg-[var(--xs-border)]" aria-hidden="true" />

        <div data-tour-target="camera-tabs" className="hidden items-center gap-0.5 md:flex">
          {(
            [
              { id: 'all', label: 'All', cmdId: 'fit-all' },
              { id: 'identity', label: 'Identity', cmdId: 'jump-identity' },
              { id: 'feed', label: 'Feed', cmdId: 'jump-feed' },
              { id: 'posts', label: '2026 Posts', cmdId: 'jump-posts' },
              { id: 'compare', label: 'Compare', cmdId: 'jump-compare' },
            ] as const
          ).map((tab) => {
            const active = activeCameraTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-tour-target={tab.id === 'compare' ? 'compare-tab' : undefined}
                title={getCommandTooltip(tab.label, commandMap[tab.cmdId], isMac)}
                onClick={() => {
                  if (tab.id === 'all') fitAll(true);
                  else fitSection(tab.id, true);
                }}
                className={`xs-ui-caption inline-flex h-7 items-center whitespace-nowrap rounded-[7px] px-2.5 font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                    : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* HUD 2: TOP-RIGHT FLOATING PILL (X Preview Theme + Safe zones + Palette + Export) */}
      <div
        data-canvas-hud="true"
        data-tour-target="hud-top-right"
        className="xs-hud fixed right-3 top-3 z-40 flex h-10 items-center gap-1.5 rounded-xl px-1.5 backdrop-blur-md sm:right-4 sm:top-4"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div data-tour-target="theme-safe-zones" className="flex items-center gap-0.5">
          <div className="hidden sm:block" title="X theme">
            <SegmentedControl<XTheme>
              size="xs"
              bare
              ariaLabel="X theme"
              value={theme}
              onChange={onThemeChange}
              options={[
                { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'dim', label: 'Dim', icon: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              ]}
            />
          </div>
          <div className="sm:hidden" title="X theme">
            <SegmentedControl<XTheme>
              size="xs"
              bare
              iconOnly
              ariaLabel="X theme"
              value={theme}
              onChange={onThemeChange}
              options={[
                { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'dim', label: 'Dim', icon: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              ]}
            />
          </div>

          <button
            type="button"
            onClick={onToggleSafeZones}
            title={getCommandTooltip('Toggle safe zones', commandMap['toggle-safe-zones'], isMac)}
            className={`xs-ui-caption inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-2 font-medium transition-colors ${
              showSafeZones
                ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
            }`}
          >
            <Scan className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden lg:inline">Safe zones</span>
          </button>
        </div>

        <span className="mx-0.5 h-4 w-px bg-[var(--xs-border)]" aria-hidden="true" />

        <div data-tour-target="palette-export" className="flex items-center gap-1">
          <button
            type="button"
            data-export-ignore="true"
            onClick={() => setCommandPaletteOpen(true)}
            title={getCommandTooltip('Command Palette', commandMap['toggle-palette'], isMac)}
            aria-label="Open Command Palette"
            className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-2 text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden items-center gap-0.5 sm:inline-flex">
              {formatBindingParts({ key: 'k', mod: true }, isMac).map((part) => (
                <kbd
                  key={part}
                  className="font-mono text-[10px] font-medium tabular-nums text-[var(--xs-text-muted)]"
                >
                  {part}
                </kbd>
              ))}
            </span>
          </button>

          <div ref={exportBtnRef} className="relative">
            <button
              type="button"
              disabled={exporting}
              title={getCommandTooltip('Export', commandMap['export-menu'], isMac)}
              onClick={() => setExportMenuOpen((o) => !o)}
              className="xs-ui-caption inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--xs-cta-bg)] px-2.5 font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{exporting ? 'Exporting…' : 'Export'}</span>
              <ChevronDown className="h-3 w-3 opacity-70" strokeWidth={1.75} />
            </button>

          <AnchoredPortalMenu
            open={exportMenuOpen}
            anchorRef={exportBtnRef}
            onClose={() => setExportMenuOpen(false)}
            align="end"
            side="bottom"
            offset={8}
            zIndexClass="z-[115]"
            ariaLabel="Export options"
            className="xs-popover w-[276px] rounded-xl p-1.5 backdrop-blur-xl"
          >
            {/* Scale & Backdrop settings */}
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <span className="xs-ui-caption text-[var(--xs-text-secondary)]">Scale</span>
              <SegmentedControl<'2' | '3' | '4'>
                size="xs"
                ariaLabel="Export resolution scale"
                value={String(exportScale) as '2' | '3' | '4'}
                onChange={(v) => setExportScale(Number(v) as ExportScale)}
                options={[
                  { value: '2', label: '2x' },
                  { value: '3', label: '3x' },
                  { value: '4', label: '4x' },
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => setExportTransparent((t) => !t)}
              className="xs-ui-caption flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
            >
              <span>Transparent background</span>
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors ${
                  exportTransparent
                    ? 'border-[var(--xs-cta-bg)] bg-[var(--xs-cta-bg)] text-[var(--xs-cta-text)]'
                    : 'border-[var(--xs-border-strong)] bg-transparent'
                }`}
              >
                {exportTransparent && <Check className="h-3 w-3" strokeWidth={2.5} />}
              </span>
            </button>

            <div className="my-1 h-px bg-[var(--xs-border)]" />

            {selectedFrameIds.length > 1 ? (
              <>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => handleExportSelectedCombined('canvas')}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left font-medium text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-[var(--xs-accent-text)]" strokeWidth={1.75} />
                  <span className="truncate">
                    Export {selectedFrameIds.length} Selected ({exportScale}x PNG)
                  </span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => handleExportSelectedCombined('row')}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                >
                  <Rows3 className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                  <span className="truncate">Combined Clean Row ({exportScale}x)</span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleExportSelectedSeparate}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                >
                  <Files className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                  <span className="truncate">Separate PNGs ({selectedFrameIds.length} files)</span>
                </button>
                <div className="my-1 h-px bg-[var(--xs-border)]" />
              </>
            ) : (
              <button
                type="button"
                disabled={!singleSelectedId || exporting}
                onClick={() => singleSelectedId && handleExportFrame(singleSelectedId)}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                <span className="truncate">
                  {singleSelectedMeta
                    ? `Export Selected (${singleSelectedMeta.title})`
                    : `Export Selected Frame (${exportScale}x)`}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={exporting}
              onClick={handleExportSectionBoard}
              className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
              <span>Export Full Section Board ({exportScale}x)</span>
            </button>
            <div className="my-1 h-px bg-[var(--xs-border)]" />
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadCroppedAssets}
              className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
            >
              <FileImage className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
              <span>Download 400×400 &amp; 1500×500</span>
            </button>

            {GOOGLE_DRIVE_EXPORT_ENABLED && (
              <>
                <div className="my-1 h-px bg-[var(--xs-border)]" />
                <div className="px-2.5 pb-0.5 pt-1">
                  <span className="xs-mono-tech text-[10px] text-[var(--xs-text-muted)]">
                    Google Drive
                  </span>
                </div>

                <button
                  type="button"
                  disabled={exporting}
                  title="Uploads directly from your browser to your Drive"
                  onClick={() => {
                    if (selectedFrameIds.length > 1) {
                      void executeDriveAction({ type: 'multi-combined', layout: 'canvas' });
                    } else if (singleSelectedId) {
                      void executeDriveAction({ type: 'single', frameId: singleSelectedId });
                    } else {
                      void executeDriveAction({ type: 'section-board' });
                    }
                  }}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left font-medium text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                >
                  <GoogleDriveIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {selectedFrameIds.length > 1
                      ? `Save ${selectedFrameIds.length} Selected to Drive`
                      : singleSelectedMeta
                      ? 'Save to Google Drive'
                      : 'Save Board to Drive'}
                  </span>
                </button>

                {selectedFrameIds.length > 1 && (
                  <button
                    type="button"
                    disabled={exporting}
                    title="Uploads directly from your browser to your Drive"
                    onClick={() => void executeDriveAction({ type: 'multi-separate' })}
                    className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[var(--xs-text-sub)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                  >
                    <Files className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                    <span className="truncate">
                      Save {selectedFrameIds.length} Separate to Drive
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={exporting}
                  title="Uploads directly from your browser to your Drive"
                  onClick={() => void executeDriveAction({ type: 'cropped-assets' })}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[var(--xs-text-sub)] transition-colors hover:bg-[var(--xs-hover)] disabled:opacity-40"
                >
                  <FileImage className="h-3.5 w-3.5 shrink-0 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
                  <span className="truncate">Save 400×400 &amp; 1500×500 to Drive</span>
                </button>

                {driveConnected && (
                  <div className="mt-1 flex items-center justify-between border-t border-[var(--xs-border)] px-2.5 pb-1 pt-1.5">
                    <span className="xs-mono-tech inline-flex items-center gap-1.5 text-[10px] text-[var(--xs-text-muted)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Drive connected
                    </span>
                    <button
                      type="button"
                      onClick={handleDisconnectDrive}
                      className="xs-ui-caption text-[11px] text-[var(--xs-text-muted)] transition-colors hover:text-[var(--xs-text)]"
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </>
            )}
          </AnchoredPortalMenu>
          </div>
        </div>
      </div>

      {/* HUD 3: BOTTOM-CENTER FLOATING FIGMA DOCK + POPOVER */}
      <div
        ref={dockRef}
        data-canvas-hud="true"
        className="pointer-events-none fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 flex-col items-center gap-2.5 sm:bottom-4"
      >
        {openPopover && (
          <CanvasDockPopovers
            openPopover={openPopover}
            compareMode={compareMode}
            compareState={compareState}
            media={media}
            identity={identity}
            content={content}
            postState={postState}
            diagnostics={diagnostics}
            onClose={() => setOpenPopover(null)}
            onCompareModeChange={onCompareModeChange}
            onMediaChange={onMediaChange}
            onIdentityChange={onIdentityChange}
            onContentChange={onContentChange}
            onPostChange={onPostChange}
            onArticleChange={onArticleChange}
            onLinkCardChange={onLinkCardChange}
            onQuotePostChange={onQuotePostChange}
            onMetricsChange={onMetricsChange}
            onUploadPfp={onUploadPfp}
            onUploadBanner={onUploadBanner}
            onUploadPostImage={onUploadPostImage}
            onPasteIntoSlot={(slot) => void handlePasteIntoSlot(slot)}
            onSelectSampleAvatar={onSelectSampleAvatar}
            onRevertPfp={gatedRevertPfp}
            onRevertBanner={gatedRevertBanner}
            onRemovePostImage={onRemovePostImage}
            onAddCarouselFiles={onAddCarouselFiles}
            onReplaceCarouselSlide={onReplaceCarouselSlide}
            onDeleteCarouselSlide={onDeleteCarouselSlide}
            onReorderCarouselSlides={onReorderCarouselSlides}
            onUploadArticleCover={onUploadArticleCover}
            onUploadLinkImage={onUploadLinkImage}
            onUploadQuoteImage={onUploadQuoteImage}
            onResetIdentity={gatedResetIdentity}
            onResetContent={gatedResetContent}
            onFocusPostFormat={focusPostFormat}
            onMediaSliderStart={onMediaSliderStart}
            onMediaSliderEnd={onMediaSliderEnd}
            onUpdateCompareConfig={onUpdateCompareConfig}
            onBatchPasteToCompare={() => void handleBatchPasteToCompare()}
            onAddCompareFiles={onAddCompareFiles}
            onSplitBulkCopyToVariants={onSplitBulkCopyToVariants}
            onSpawnThemeMatrix={onSpawnThemeMatrix}
            onSpawnFormatMatrix={onSpawnFormatMatrix}
            onClearEliminatedVariants={gatedClearEliminatedVariants}
            onResetCompareBoard={gatedResetCompareBoard}
            selectedCompareVariants={selectedCompareVariants}
            onUploadVariantMedia={onUploadVariantMedia}
            onApplyImagesToVariant={onApplyImagesToVariant}
            onClearVariantMediaSlot={onClearVariantMediaSlot}
            onResetVariantMediaSlot={onResetVariantMediaSlot}
            onUpdateVariantSlides={onUpdateVariantSlides}
            onVariantTransformStart={onVariantTransformStart}
            onVariantTransformEnd={onVariantTransformEnd}
            onUpdateVariantTransform={onUpdateVariantTransform}
            onResetVariantTransform={onResetVariantTransform}
            onNotify={onNotify}
          />
        )}

        <div
          className="xs-hud pointer-events-auto flex h-11 max-w-[calc(100vw-16px)] items-center gap-0.5 overflow-x-auto rounded-xl px-1.5 backdrop-blur-md sm:gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Tool toggle: Select | Hand */}
          <button
            type="button"
            onClick={() => setTool('select')}
            title={getCommandTooltip('Select', commandMap['tool-select'], isMac)}
            aria-label="Select tool"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              tool === 'select' && !spaceDown
                ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
            }`}
          >
            <MousePointer2 className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => setTool('hand')}
            title={getCommandTooltip('Hand tool', commandMap['tool-hand'], isMac)}
            aria-label="Hand tool"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              tool === 'hand' || spaceDown
                ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
            }`}
          >
            <Hand className="h-4 w-4" strokeWidth={1.5} />
          </button>

          <span className="mx-1 h-5 w-px bg-[var(--xs-border)]" aria-hidden="true" />

          {/* 4 Popover Triggers */}
          {(
            [
              { id: 'media', label: 'Media', cmdId: 'panel-media' },
              { id: 'profile', label: 'Profile', cmdId: 'panel-profile' },
              { id: 'posts', label: 'Posts', cmdId: 'panel-posts' },
            ] as const
          ).map((item) => {
            const active = openPopover === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-tour-target={item.id === 'media' ? 'media-dock' : undefined}
                title={getCommandTooltip(item.label, commandMap[item.cmdId], isMac)}
                onClick={() => setOpenPopover((p) => (p === item.id ? null : item.id))}
                className={`xs-ui-label inline-flex h-8 items-center whitespace-nowrap rounded-lg px-3 transition-colors ${
                  active
                    ? 'bg-[var(--xs-cta-bg)] text-[var(--xs-cta-text)]'
                    : 'text-[var(--xs-text-body)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <button
            type="button"
            data-tour-target="compare-dock"
            title={getCommandTooltip('Compare', commandMap['panel-compare'], isMac)}
            onClick={() => setOpenPopover((p) => (p === 'compare' ? null : 'compare'))}
            className={`xs-ui-label inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 transition-colors ${
              openPopover === 'compare'
                ? 'bg-[var(--xs-cta-bg)] text-[var(--xs-cta-text)]'
                : 'text-[var(--xs-text-body)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
            }`}
          >
            <span>Compare</span>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                openPopover === 'compare'
                  ? 'opacity-70'
                  : 'text-[var(--xs-text-muted)]'
              }`}
            >
              · {compareState.variants.length}
            </span>
          </button>

          {compareMode === 'B' && (
            <button
              type="button"
              onClick={() => onCompareModeChange('A')}
              title={getCommandTooltip(
                'Showing baseline B — click for media A',
                commandMap['toggle-compare-ab'],
                isMac
              )}
              className="xs-mono-tech ml-0.5 inline-flex h-7 items-center rounded-md bg-[var(--xs-warn-bg)] px-2 text-[var(--xs-warn-text)]"
            >
              B
            </button>
          )}

          <span className="mx-1 h-5 w-px bg-[var(--xs-border)]" aria-hidden="true" />

          {/* Undo / Redo */}
          <button
            type="button"
            disabled={!canUndo}
            onClick={() => runDockHistoryAction(onUndo)}
            title={getCommandTooltip(
              canUndo && undoLabel ? `Undo ${undoLabel}` : 'Undo',
              commandMap['undo'],
              isMac
            )}
            aria-label={canUndo && undoLabel ? `Undo ${undoLabel}` : 'Undo'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              canUndo
                ? 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                : 'cursor-not-allowed text-[var(--xs-text-secondary)] opacity-35'
            }`}
          >
            <Undo2 className="h-[15px] w-[15px]" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={() => runDockHistoryAction(onRedo)}
            title={getCommandTooltip(
              canRedo && redoLabel ? `Redo ${redoLabel}` : 'Redo',
              commandMap['redo'],
              isMac
            )}
            aria-label={canRedo && redoLabel ? `Redo ${redoLabel}` : 'Redo'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              canRedo
                ? 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                : 'cursor-not-allowed text-[var(--xs-text-secondary)] opacity-35'
            }`}
          >
            <Redo2 className="h-[15px] w-[15px]" strokeWidth={1.5} />
          </button>

          <span className="mx-1 h-5 w-px bg-[var(--xs-border)]" aria-hidden="true" />

          {/* Tidy Layout + Reset Defaults */}
          <button
            type="button"
            onClick={handleTidyLayout}
            title={getCommandTooltip('Tidy layout', commandMap['tidy-layout'], isMac)}
            aria-label="Tidy layout"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <LayoutGrid className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={gatedResetAll}
            title={getCommandTooltip('Reset defaults', commandMap['reset-all'], isMac)}
            aria-label="Reset defaults"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* HUD 4: BOTTOM-RIGHT FLOATING PILL (Zoom + App Theme + Shortcuts) */}
      <div
        data-canvas-hud="true"
        data-export-ignore="true"
        className="xs-hud fixed bottom-3 right-3 z-40 hidden h-10 items-center gap-0.5 rounded-xl px-1.5 backdrop-blur-md md:flex sm:bottom-4 sm:right-4"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => stepZoom(1 / 1.2)}
          title={getCommandTooltip('Zoom out', commandMap['zoom-out'], isMac)}
          aria-label="Zoom out"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
        >
          <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>

        <button
          ref={zoomBtnRef}
          type="button"
          onClick={() => {
            setZoomMenuOpen((o) => !o);
            setAppThemeMenuOpen(false);
            setShortcutsOpen(false);
          }}
          className="xs-mono-tech inline-flex h-7 min-w-[52px] items-center justify-center rounded-[7px] px-1.5 text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)]"
        >
          {Math.round(camera.zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={() => stepZoom(1.2)}
          title={getCommandTooltip('Zoom in', commandMap['zoom-in'], isMac)}
          aria-label="Zoom in"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>

        <span className="mx-0.5 h-4 w-px bg-[var(--xs-border)]" aria-hidden="true" />

        <button
          ref={appThemeBtnRef}
          type="button"
          data-export-ignore="true"
          onClick={() => {
            setAppThemeMenuOpen((o) => !o);
            setZoomMenuOpen(false);
            setShortcutsOpen(false);
          }}
          title={`App theme: ${
            appThemePref === 'light'
              ? 'Light'
              : appThemePref === 'dark'
              ? 'Dark'
              : 'System'
          }`}
          aria-label={`App theme: ${
            appThemePref === 'light'
              ? 'Light'
              : appThemePref === 'dark'
              ? 'Dark'
              : 'System'
          }`}
          className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors ${
            appThemeMenuOpen
              ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
              : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
          }`}
        >
          {resolvedAppTheme === 'light' ? (
            <Sun className="h-[15px] w-[15px]" strokeWidth={1.5} />
          ) : (
            <Moon className="h-[15px] w-[15px]" strokeWidth={1.5} />
          )}
        </button>

        <button
          ref={shortcutsBtnRef}
          type="button"
          onClick={() => {
            setShortcutsOpen((o) => !o);
            setZoomMenuOpen(false);
            setAppThemeMenuOpen(false);
          }}
          title={getCommandTooltip('Keyboard shortcuts', commandMap['toggle-shortcuts'], isMac)}
          aria-label="Keyboard shortcuts"
          className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors ${
            shortcutsOpen
              ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
              : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>

        <AnchoredPortalMenu
          open={appThemeMenuOpen}
          anchorRef={appThemeBtnRef}
          onClose={() => setAppThemeMenuOpen(false)}
          align="end"
          side="top"
          offset={10}
          zIndexClass="z-[115]"
          ariaLabel="App appearance"
          className="xs-popover w-[148px] rounded-xl p-1 backdrop-blur-xl"
        >
          {(
            [
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
              { value: 'system', label: 'System', icon: Monitor },
            ] as const
          ).map(({ value, label, icon: Icon }) => {
            const active = appThemePref === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onSetAppTheme(value);
                  setAppThemeMenuOpen(false);
                }}
                className={`xs-ui-caption flex h-8 w-full items-center justify-between rounded-[7px] px-2.5 text-left font-medium transition-colors ${
                  active
                    ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                    : 'text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{label}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5" strokeWidth={1.75} />}
              </button>
            );
          })}
        </AnchoredPortalMenu>

        <AnchoredPortalMenu
          open={zoomMenuOpen}
          anchorRef={zoomBtnRef}
          onClose={() => setZoomMenuOpen(false)}
          align="end"
          side="top"
          offset={10}
          zIndexClass="z-[115]"
          ariaLabel="Zoom presets"
          className="xs-popover w-[216px] rounded-xl p-1 backdrop-blur-xl"
        >
          {[
            { label: 'Zoom to fit', cmdId: 'fit-all', action: () => fitAll(true) },
            {
              label: 'Zoom to selection',
              cmdId: 'fit-selection',
              action: () => fitSelection(true),
            },
          ].map((item) => {
            const parts = commandMap[item.cmdId]
              ? getCommandDisplayParts(commandMap[item.cmdId], isMac)
              : null;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.action();
                  setZoomMenuOpen(false);
                }}
                className="xs-ui-caption flex w-full items-center justify-between rounded-[7px] px-2.5 py-1.5 text-[var(--xs-text)] hover:bg-[var(--xs-hover)]"
              >
                <span>{item.label}</span>
                {parts && (
                  <span className="inline-flex shrink-0 items-center gap-0.5">
                    {parts.map((part, idx) => (
                      <kbd
                        key={`${item.cmdId}-${part}-${idx}`}
                        className="xs-kbd inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] px-1 font-mono text-[10px] font-medium tabular-nums"
                      >
                        {part}
                      </kbd>
                    ))}
                  </span>
                )}
              </button>
            );
          })}
          <div className="my-1 h-px bg-[var(--xs-border)]" />
          {[0.5, 1.0, 1.5].map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => {
                animateCameraTo({ ...cameraRef.current, zoom: z });
                setZoomMenuOpen(false);
              }}
              className="xs-ui-caption flex w-full items-center justify-between rounded-[7px] px-2.5 py-1.5 text-[var(--xs-text)] hover:bg-[var(--xs-hover)]"
            >
              <span>{Math.round(z * 100)}%</span>
              {Math.abs(camera.zoom - z) < 0.02 && (
                <Check className="h-3.5 w-3.5 text-[var(--xs-text)]" strokeWidth={1.75} />
              )}
            </button>
          ))}
        </AnchoredPortalMenu>

        <AnchoredPortalMenu
          open={shortcutsOpen}
          anchorRef={shortcutsBtnRef}
          onClose={() => setShortcutsOpen(false)}
          align="end"
          side="top"
          offset={10}
          zIndexClass="z-[115]"
          role="dialog"
          ariaLabel="Keyboard shortcuts"
          className="xs-popover w-[296px] rounded-xl backdrop-blur-xl"
        >
          <div className="flex items-center justify-between border-b border-[var(--xs-border)] px-3 py-2.5">
            <span className="xs-ui-label text-[var(--xs-text)]">Shortcuts</span>
            <button
              type="button"
              onClick={() => setShortcutsOpen(false)}
              className="text-[var(--xs-text-muted)] hover:text-[var(--xs-text)]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
          <div className="xs-scroll max-h-[min(420px,62vh)] space-y-3 overflow-y-auto p-3">
            {popoverShortcutGroups.map((group) => (
              <div key={group.category} className="space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--xs-text-muted)]">
                  {group.category}
                </div>
                <div className="space-y-1">
                  {group.items.map((cmd) => {
                    const parts = getCommandDisplayParts(cmd, isMac);
                    return (
                      <div key={cmd.id} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] text-[var(--xs-text-sub)]">
                          {cmd.label}
                        </span>
                        {parts && (
                          <span className="inline-flex shrink-0 items-center gap-0.5">
                            {parts.map((part, idx) => (
                              <kbd
                                key={`${cmd.id}-${part}-${idx}`}
                                className="xs-kbd inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] px-1 font-mono text-[10px] font-medium tabular-nums"
                              >
                                {part}
                              </kbd>
                            ))}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-[var(--xs-border)] p-2">
            <button
              type="button"
              onClick={() => {
                setShortcutsOpen(false);
                setTourStepIndex(0);
                setTourStepCompleted(false);
                setTourMinimized(false);
                setTourOpen(true);
              }}
              className="flex h-8 w-full items-center justify-center gap-1.5 rounded-[8px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)] text-[12px] font-medium text-[var(--xs-text)] transition-colors hover:border-[var(--xs-border-strong)] hover:bg-[var(--xs-hover-solid)]"
            >
              <Play className="h-3.5 w-3.5 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
              <span>Replay Tutorial</span>
            </button>
          </div>
        </AnchoredPortalMenu>
      </div>

      {/* FIRST-VISIT MEDIA MICRO-HINT (quiet self-dismissing whisper above dock) */}
      {!mediaUsed && !mediaHintDismissed && !tourOpen && !openPopover && !pasteToast && (
        <div
          data-export-ignore="true"
          data-canvas-hud="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="xs-hud fixed bottom-[68px] left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium text-[var(--xs-text-secondary)] backdrop-blur-md"
        >
          <span>
            Tip: Drop images or press{' '}
            <kbd className="xs-kbd rounded-[4px] px-1 font-mono text-[10px] font-medium tabular-nums">
              {isMac ? '⌘V' : 'Ctrl+V'}
            </kbd>{' '}
            anywhere
          </span>
          <button
            type="button"
            onClick={() => {
              dismissMediaHint();
              setMediaHintDismissed(true);
            }}
            aria-label="Dismiss tip"
            className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <X className="h-3 w-3" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* NON-BLOCKING INTERACTIVE SPOTLIGHT TOUR */}
      <InteractiveTutorial
        open={tourOpen}
        minimized={tourMinimized}
        stepIndex={tourStepIndex}
        stepCompleted={tourStepCompleted}
        isMac={isMac}
        onStepChange={(next) => {
          clearTourAutoAdvance();
          setTourStepCompleted(false);
          setTourStepIndex(next);
        }}
        onMinimize={() => {
          clearTourAutoAdvance();
          setTourMinimized(true);
        }}
        onResume={() => setTourMinimized(false)}
        onSkip={() => {
          clearTourAutoAdvance();
          setTutorialStatus('skipped');
          setTourOpen(false);
          setTourMinimized(false);
        }}
        onFinish={() => {
          clearTourAutoAdvance();
          setTutorialStatus('completed');
          setTourOpen(false);
          setTourMinimized(false);
        }}
      />

      {/* CMD/CTRL + K COMMAND PALETTE */}
      <CommandPalette
        open={commandPaletteOpen}
        commands={studioCommands}
        recentIds={recentCommandIds}
        isMac={isMac}
        onClose={() => setCommandPaletteOpen(false)}
        onExecute={executePaletteCommand}
      />

      {/* UNIFIED CONFIRMATION SAFEGUARD DIALOG (Top Layer Portal) */}
      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title}
        description={pendingConfirm?.description}
        confirmLabel={pendingConfirm?.confirmLabel}
        cancelLabel={pendingConfirm?.cancelLabel}
        tone={pendingConfirm?.tone}
        onConfirm={handleConfirmAccepted}
        onCancel={closeConfirm}
      />

      {/* FLOATING UNIVERSAL PASTE RE-ROUTE TOAST (Bottom-Center above dock, pauses on hover) */}
      {pasteToast && (
        <div
          role="status"
          aria-live="polite"
          data-canvas-hud="true"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseEnter={() => {
            pasteToastHoveredRef.current = true;
            if (pasteToastTimerRef.current) {
              window.clearTimeout(pasteToastTimerRef.current);
              pasteToastTimerRef.current = null;
            }
          }}
          onMouseLeave={() => {
            pasteToastHoveredRef.current = false;
            schedulePasteToastDismiss(4500);
          }}
          className="xs-popover fixed bottom-[68px] left-1/2 z-[126] flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl px-2.5 py-1.5 backdrop-blur-md"
        >
          {pasteToast.images[0] && (
            <img
              src={pasteToast.images[0].url}
              alt=""
              className="h-6 w-6 shrink-0 rounded-[5px] border border-[var(--xs-border)] object-cover"
            />
          )}
          <span className="whitespace-nowrap text-[12px] font-medium text-[var(--xs-text)]">
            {pasteToast.message}
          </span>
          <span className="hidden h-3.5 w-px bg-[var(--xs-border)] sm:inline-block" aria-hidden="true" />
          <div className="flex items-center gap-1">
            {pasteToast.isMultiCarousel ? (
              <button
                type="button"
                onClick={() => {
                  onMoveCarouselSlidesToCompare(pasteToast.images);
                  setPasteToast(null);
                  fitSection('compare', true);
                }}
                className="rounded-[6px] bg-[var(--xs-cta-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)]"
              >
                Move to Compare
              </button>
            ) : (
              (
                [
                  { id: 'avatar', label: 'Avatar' },
                  { id: 'banner', label: 'Banner' },
                  { id: 'post', label: 'Post' },
                  { id: 'carousel', label: 'Carousel' },
                  { id: 'compare', label: '+ Compare' },
                ] as const
              )
                .filter((opt) => opt.id !== pasteToast.assigned)
                .map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => reroutePasteToast(opt.id)}
                    className="whitespace-nowrap rounded-[6px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)] px-2 py-0.5 text-[11px] font-medium text-[var(--xs-text-body)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                  >
                    {opt.label}
                  </button>
                ))
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setPasteToast(null)}
            className="rounded-[5px] p-0.5 text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
          >
            <X className="h-3 w-3" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* SMART DROP REASSIGN TOAST (Bottom-Left) */}
      {smartImport && (
        <div
          data-canvas-hud="true"
          className="xs-popover fixed bottom-16 left-3 z-50 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 backdrop-blur-md lg:bottom-4 lg:left-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="xs-ui-caption text-[var(--xs-text)]">{smartImport.message}</span>
          <div className="flex items-center gap-1">
            {(['avatar', 'banner', 'carousel'] as const)
              .filter((t) => t !== smartImport.assigned)
              .map((target) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => reassignSmartImport(target)}
                  className="xs-ui-caption rounded-[6px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)] px-2 py-0.5 font-medium capitalize text-[var(--xs-text-body)] transition-colors hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
                >
                  Use as {target}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* GOOGLE DRIVE UPLOAD STATUS TOAST (feature-flagged off) */}
      {GOOGLE_DRIVE_EXPORT_ENABLED && driveToast && (
        <div
          role="status"
          aria-live="polite"
          data-canvas-hud="true"
          className="xs-popover fixed bottom-16 left-3 z-[125] flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] font-medium text-[var(--xs-text)] backdrop-blur-md lg:bottom-4 lg:left-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {driveToast.kind === 'uploading' && (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--xs-text-secondary)]" strokeWidth={1.75} />
          )}
          {driveToast.kind === 'success' && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
          )}
          {driveToast.kind === 'error' && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
          )}
          <span>{driveToast.message}</span>

          {driveToast.kind === 'success' && (
            <>
              <span className="h-3.5 w-px bg-[var(--xs-border)]" aria-hidden="true" />
              <a
                href={driveToast.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-[6px] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--xs-accent-text)] transition-colors hover:bg-[var(--xs-hover)]"
              >
                <span>Open in Drive</span>
                <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
              </a>
            </>
          )}

          {driveToast.kind === 'error' && driveToast.canRetry && lastDriveActionRef.current && (
            <>
              <span className="h-3.5 w-px bg-[var(--xs-border)]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  const last = lastDriveActionRef.current;
                  if (last) void executeDriveAction(last);
                }}
                className="rounded-[6px] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-hover)]"
              >
                Retry
              </button>
            </>
          )}

          {driveToast.kind !== 'uploading' && (
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setDriveToast(null)}
              className="ml-0.5 rounded-[5px] p-0.5 text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
            >
              <X className="h-3 w-3" strokeWidth={1.75} />
            </button>
          )}
        </div>
      )}

      {/* MINIMAL UNCONFIGURED GOOGLE DRIVE CLIENT ID MODAL (feature-flagged off) */}
      {GOOGLE_DRIVE_EXPORT_ENABLED && driveConfigOpen && (
        <div
          data-canvas-hud="true"
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[var(--xs-scrim)] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setDriveConfigOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configure Google Drive"
            className="xs-popover w-full max-w-[380px] rounded-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <GoogleDriveIcon className="h-4 w-4 shrink-0" />
                <h2 className="xs-ui-label text-[var(--xs-text)]">Google Drive setup</h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDriveConfigOpen(false)}
                className="rounded-[6px] p-1 text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
            <p className="xs-ui-caption mb-3 leading-relaxed text-[var(--xs-text-secondary)]">
              Add <span className="xs-mono-tech text-[var(--xs-text-body)]">VITE_GOOGLE_CLIENT_ID</span> in{' '}
              <span className="xs-mono-tech text-[var(--xs-text-body)]">.env</span> to enable direct Drive
              uploads.
            </p>
            <label className="xs-mono-tech mb-1.5 block text-[10px] text-[var(--xs-text-muted)]">
              Temporary Client ID (session only)
            </label>
            <input
              type="text"
              value={driveClientIdDraft}
              onChange={(e) => setDriveClientIdDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRuntimeClientId();
              }}
              placeholder="123456-abc.apps.googleusercontent.com"
              className="xs-input xs-mono-tech mb-4"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDriveConfigOpen(false)}
                className="xs-ui-caption rounded-[8px] border border-[var(--xs-border)] px-3 py-1.5 font-medium text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!driveClientIdDraft.trim()}
                onClick={handleSaveRuntimeClientId}
                className="xs-ui-caption rounded-[8px] bg-[var(--xs-cta-bg)] px-3 py-1.5 font-medium text-[var(--xs-cta-text)] transition-colors hover:bg-[var(--xs-cta-hover)] disabled:opacity-40"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL-CANVAS DRAG DROP OVERLAY */}
      {dragOverCanvas && (
        <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-[var(--xs-scrim)] backdrop-blur-[2px]">
          <div className="xs-popover flex flex-col items-center gap-2 rounded-2xl border-dashed border-[var(--xs-border-focus)] px-8 py-6">
            <Upload className="h-5 w-5 text-[var(--xs-text)]" strokeWidth={1.5} />
            <span className="xs-ui-label text-[var(--xs-text)]">Drop image onto canvas</span>
            <span className="xs-mono-tech text-[var(--xs-text-muted)]">
              1:1 Avatar · 3:1 Banner · Other Carousel
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
