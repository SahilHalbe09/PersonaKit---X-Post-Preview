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
  Moon,
  MousePointer2,
  Plus,
  Redo2,
  RotateCcw,
  Rows3,
  Scan,
  Sun,
  Sunset,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ArticleData,
  AvatarSampleKey,
  LinkCardData,
  MediaAssetState,
  PostFormatId,
  PostMetrics,
  PostStudioState,
  ProfileIdentity,
  QuotePostData,
  SampleContent,
  StudioMode,
  XTheme,
} from '../../types';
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
  isDriveConnected,
  saveBlobsToGoogleDrive,
  setRuntimeDriveClientId,
  subscribeDriveState,
} from '../../utils/googleDrive';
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
import {
  CANVAS_FRAME_HEADER_HEIGHT,
  CANVAS_FRAME_MAP,
  CANVAS_FRAMES,
  CANVAS_SECTIONS,
  clampZoom,
  computeFitCamera,
  getBoundsForFrames,
  getFrameRect,
  unionRects,
  type CanvasFrameId,
  type CanvasSectionId,
  type Point,
  type Rect,
} from './canvasLayout';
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
}

const SHORTCUTS = [
  { keys: '⌘Z / Ctrl+Z', label: 'Undo' },
  { keys: '⌘⇧Z / Ctrl+Y', label: 'Redo' },
  { keys: 'V / H', label: 'Select / Hand tool' },
  { keys: 'Space + Drag', label: 'Temporary pan' },
  { keys: 'Scroll', label: 'Pan X & Y' },
  { keys: 'Ctrl/Cmd + Scroll', label: 'Cursor-anchored zoom' },
  { keys: 'Shift+Click / Drag', label: 'Multi-select' },
  { keys: '⌘A / Ctrl+A', label: 'Select all' },
  { keys: 'Shift + 1', label: 'Fit all sections' },
  { keys: 'Shift + 2', label: 'Zoom to selection' },
  { keys: '0', label: 'Reset zoom to 100%' },
  { keys: '+ / −', label: 'Step zoom' },
  { keys: 'S', label: 'Toggle safe zones' },
  { keys: 'Cmd/Ctrl + V', label: 'Smart paste image' },
  { keys: 'Esc', label: 'Close popover / deselect' },
];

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
  | { type: 'cropped-assets' };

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
}: InfiniteCanvasStudioProps) {
  const isMac = useMemo(() => isMacPlatform(), []);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const exportSurfaceRefs = useRef<Partial<Record<CanvasFrameId, HTMLDivElement | null>>>({});
  const exportBtnRef = useRef<HTMLDivElement | null>(null);
  const singleExportBtnRef = useRef<HTMLDivElement | null>(null);
  const multiExportBtnRef = useRef<HTMLDivElement | null>(null);
  const zoomMenuRef = useRef<HTMLDivElement | null>(null);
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
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [dragOverCanvas, setDragOverCanvas] = useState(false);
  const [smartImport, setSmartImport] = useState<SmartImportNotice | null>(null);
  const smartTimerRef = useRef<number | null>(null);
  const [exporting, setExporting] = useState(false);

  // Optional Google Drive session state (in-memory only)
  const [driveConnected, setDriveConnected] = useState(() => isDriveConnected());
  const [driveToast, setDriveToast] = useState<DriveToastState | null>(null);
  const driveToastTimerRef = useRef<number | null>(null);
  const lastDriveActionRef = useRef<DriveActionKind | null>(null);
  const [driveConfigOpen, setDriveConfigOpen] = useState(false);
  const [driveClientIdDraft, setDriveClientIdDraft] = useState('');

  useEffect(() => {
    return subscribeDriveState(() => {
      setDriveConnected(isDriveConnected());
    });
  }, []);

  useEffect(() => {
    return () => {
      if (driveToastTimerRef.current) window.clearTimeout(driveToastTimerRef.current);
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
    return Object.fromEntries(
      CANVAS_SECTIONS.map((sec) => [
        sec.id,
        getBoundsForFrames(sec.frameIds, framePositions, measuredHeights),
      ])
    ) as Record<CanvasSectionId, ReturnType<typeof getBoundsForFrames>>;
  }, [framePositions, measuredHeights]);

  const fitAll = useCallback(
    (animate = true) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const allRects = CANVAS_SECTIONS.map((s) => sectionBoundsMap[s.id]);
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
      onModeUrlSync(sectionId === 'posts' ? 'post-formats' : 'profile');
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const typing = isTypingTarget(e.target);

      if (e.key === 'Escape') {
        if (driveConfigOpen) {
          setDriveConfigOpen(false);
          return;
        }
        setOpenPopover(null);
        setExportMenuOpen(false);
        setSingleExportMenuOpen(false);
        setMultiExportMenuOpen(false);
        setZoomMenuOpen(false);
        setShortcutsOpen(false);
        if (!typing) setSelectedFrameIds([]);
        return;
      }

      if (typing) return;

      // Cross-platform global Studio Undo / Redo / Select All (skipped inside text inputs)
      const mod = isMac ? e.metaKey : e.ctrlKey || e.metaKey;
      const lowerKey = e.key.toLowerCase();
      if (mod && !e.altKey) {
        if (lowerKey === 'a' && !e.shiftKey) {
          e.preventDefault();
          setSelectedFrameIds(CANVAS_FRAMES.map((f) => f.id));
          return;
        }
        if (lowerKey === 'z' && !e.shiftKey) {
          e.preventDefault();
          onUndo();
          return;
        }
        if ((lowerKey === 'z' && e.shiftKey) || (!isMac && lowerKey === 'y')) {
          e.preventDefault();
          onRedo();
          return;
        }
      }

      if (e.code === 'Space' && !e.repeat) {
        if (
          e.target instanceof HTMLElement &&
          e.target.closest('button, a, [role="button"], [role="switch"]')
        ) {
          return;
        }
        e.preventDefault();
        setSpaceDown(true);
        return;
      }
      if (e.key === 'v' || e.key === 'V') {
        setTool('select');
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setTool('hand');
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        onToggleSafeZones();
        return;
      }
      if (e.shiftKey && e.key === '!') {
        e.preventDefault();
        fitAll(true);
        return;
      }
      if (e.shiftKey && (e.key === '@' || e.key === '2')) {
        e.preventDefault();
        fitSelection(true);
        return;
      }
      if (e.shiftKey && e.key === '1') {
        e.preventDefault();
        fitAll(true);
        return;
      }
      if (e.key === '0' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        resetZoom100();
        return;
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        stepZoom(1.2);
        return;
      }
      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        stepZoom(1 / 1.2);
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((s) => !s);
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
  }, [driveConfigOpen, fitAll, fitSelection, isMac, onFrameDragEnd, onRedo, onToggleSafeZones, onUndo, resetZoom100, stepZoom]);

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

  // Global Cmd/Ctrl + V Smart Paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const items = Array.from(e.clipboardData?.items ?? []);
      const imgItem = items.find((item) => item.type.startsWith('image/'));
      if (!imgItem) return;
      const file = imgItem.getAsFile();
      if (!file) return;
      e.preventDefault();
      smartImportImage(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [smartImportImage]);

  // Global drag-and-drop on canvas
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setDragOverCanvas(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setDragOverCanvas(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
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

  // Close menus on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exportMenuOpen && exportBtnRef.current && !exportBtnRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
      if (
        singleExportMenuOpen &&
        singleExportBtnRef.current &&
        !singleExportBtnRef.current.contains(target)
      ) {
        setSingleExportMenuOpen(false);
      }
      if (
        multiExportMenuOpen &&
        multiExportBtnRef.current &&
        !multiExportBtnRef.current.contains(target)
      ) {
        setMultiExportMenuOpen(false);
      }
      if (zoomMenuOpen && zoomMenuRef.current && !zoomMenuRef.current.contains(target)) {
        setZoomMenuOpen(false);
      }
      if (
        openPopover &&
        dockRef.current &&
        !dockRef.current.contains(target) &&
        !(target instanceof HTMLElement && target.closest('[role="dialog"]'))
      ) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [exportMenuOpen, singleExportMenuOpen, multiExportMenuOpen, zoomMenuOpen, openPopover]);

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
      if (!e.shiftKey) setSelectedFrameIds([]);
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

  const handleExportSectionBoard = async () => {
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
      const pfpPng = await renderCroppedAssetPng(
        effectiveMedia.pfpUrl,
        400,
        400,
        effectiveMedia.pfpZoom,
        effectiveMedia.pfpPanX,
        effectiveMedia.pfpPanY
      );
      downloadDataUrl(pfpPng, 'xstage-avatar-400x400.png');
      const bannerPng = await renderCroppedAssetPng(
        effectiveMedia.bannerUrl,
        1500,
        500,
        effectiveMedia.bannerZoom,
        effectiveMedia.bannerPanX,
        effectiveMedia.bannerPanY
      );
      window.setTimeout(() => {
        downloadDataUrl(bannerPng, 'xstage-banner-1500x500.png');
      }, 180);
      onNotify('Downloaded 400×400 & 1500×500 PNGs');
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
      } else if (action.type === 'section-board') {
        const sectionId: CanvasSectionId =
          activeCameraTab === 'all'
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
      className={`fixed inset-0 h-[100dvh] w-screen touch-none overscroll-none select-none overflow-hidden bg-[#09090B] text-[#FAFAFA] ${
        isPanning ? 'cursor-grabbing' : handActive ? 'cursor-grab' : 'cursor-default'
      }`}
      style={{
        backgroundImage: `radial-gradient(rgba(255, 255, 255, 0.065) ${dotRadius}px, transparent 0)`,
        backgroundSize: `${gridStep}px ${gridStep}px`,
        backgroundPosition: `${bgPosX}px ${bgPosY}px`,
      }}
    >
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
              className="absolute rounded-[22px] border border-[#1C1C21] bg-[#0E0E11]"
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
                className="absolute -top-9 left-0 inline-flex items-center gap-2 rounded-full border border-[#222227] bg-[#111114]/95 px-3 py-1 text-[12px] font-medium text-[#D4D4D8] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
              >
                <span>{section.label}</span>
              </button>
            </div>
          );
        })}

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
                    ? 'text-[#FAFAFA]'
                    : 'text-[#71717A] group-hover:text-[#FAFAFA]'
                }`}
              >
                <span className="truncate">
                  {frame.title} · {frame.width}×{h}
                </span>
                {frameThemeOverrides[frame.id] && (
                  <span className="capitalize text-[#A1A1AA]">
                    {frameThemeOverrides[frame.id]}
                  </span>
                )}
              </div>

              {/* Relative wrapper holds sibling selection ring overlay + isolated pure .export-surface */}
              <div className="relative">
                {/* Selection / hover ring sibling overlay — NEVER wraps or contaminates .export-surface */}
                <div
                  data-export-ignore="true"
                  className={`pointer-events-none absolute -inset-[2px] z-10 rounded-[16px] transition-opacity duration-150 ${
                    isSelected
                      ? 'border-[1.5px] border-[#3B82F6] opacity-100 shadow-[0_0_0_2px_rgba(14,14,17,0.85)]'
                      : 'border border-[#2A2A32] opacity-0 group-hover:opacity-100'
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
          className="fixed z-30 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-[10px] border border-[#27272E] bg-[#111114]/95 p-1 shadow-2xl backdrop-blur-md"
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
                      title={opt === 'sync' ? 'Sync with global theme' : `Override: ${opt}`}
                      onClick={() =>
                        onSetFrameThemeOverride(
                          [singleSelectedId],
                          `Set ${singleSelectedMeta.title} Theme`,
                          opt === 'sync' ? undefined : opt
                        )
                      }
                      className={`xs-ui-caption inline-flex h-6 items-center gap-1 rounded-[6px] px-2 font-medium capitalize transition-colors ${
                        active
                          ? 'bg-[#222227] text-[#FAFAFA]'
                          : 'text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
                      }`}
                    >
                      {opt === 'sync' ? 'Sync' : <ThemeMiniIcon theme={opt} />}
                    </button>
                  );
                })}
              </div>
              <span className="h-4 w-px bg-[#222227]" />
            </>
          )}

          <button
            type="button"
            title="Zoom to focus (Shift+2)"
            aria-label="Zoom to focus"
            onClick={() => fitFrame(singleSelectedId, true)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            title={`Copy PNG (${exportScale}x)`}
            aria-label="Copy PNG"
            onClick={() => handleCopyFrame(singleSelectedId)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <div ref={singleExportBtnRef} className="relative flex items-center">
            <button
              type="button"
              disabled={exporting}
              title={`Download ${exportScale}x PNG`}
              onClick={() => handleExportFrame(singleSelectedId)}
              className="xs-ui-caption inline-flex h-6 items-center gap-1 rounded-l-[6px] bg-[#FAFAFA] pl-2 pr-1.5 font-medium text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-50"
            >
              <Download className="h-3 w-3" strokeWidth={1.75} />
              <span>{exportScale}x</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              aria-label="More export options"
              onClick={() => setSingleExportMenuOpen((o) => !o)}
              className="inline-flex h-6 items-center rounded-r-[6px] border-l border-[#09090B]/15 bg-[#FAFAFA] px-1 text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-50"
            >
              <ChevronDown className="h-3 w-3 opacity-80" strokeWidth={1.75} />
            </button>

            {singleExportMenuOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] w-[228px] overflow-hidden rounded-xl border border-[#222227] bg-[#111114]/95 p-1 shadow-2xl backdrop-blur-md">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => {
                    setSingleExportMenuOpen(false);
                    void handleExportFrame(singleSelectedId);
                  }}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span>Download PNG ({exportScale}x)</span>
                </button>
                <div className="my-1 h-px bg-[#1C1C21]" />
                <button
                  type="button"
                  disabled={exporting}
                  title="Uploads directly from your browser to your Drive"
                  onClick={() => void executeDriveAction({ type: 'single', frameId: singleSelectedId })}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <GoogleDriveIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Save to Google Drive</span>
                </button>
                {driveConnected && (
                  <div className="mt-1 flex items-center justify-between border-t border-[#1C1C21] px-2.5 pb-1 pt-1.5">
                    <span className="xs-mono-tech inline-flex items-center gap-1.5 text-[10px] text-[#71717A]">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Drive connected
                    </span>
                    <button
                      type="button"
                      onClick={handleDisconnectDrive}
                      className="xs-ui-caption text-[11px] text-[#71717A] transition-colors hover:text-[#FAFAFA]"
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SCREEN-SPACE CONSTANT CONTEXTUAL MULTI-SELECT BAR (2+ frames) */}
      {selectedFrameIds.length > 1 && miniBarStyle && (
        <div
          data-canvas-hud="true"
          className="fixed z-30 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-[10px] border border-[#27272E] bg-[#111114]/95 p-1 shadow-2xl backdrop-blur-md"
          style={{ left: miniBarStyle.left, top: miniBarStyle.top }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="xs-mono-tech inline-flex h-6 items-center rounded-[6px] bg-[#3B82F6]/15 px-2 text-[#93C5FD] whitespace-nowrap">
            {selectedFrameIds.length} selected
          </span>

          {groupOverrideIds.length > 0 && (
            <>
              <span className="h-4 w-px bg-[#222227]" />
              <div className="flex items-center gap-0.5">
                {(['sync', 'light', 'dim', 'dark'] as const).map((opt) => {
                  const active = sharedGroupOverride === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      title={
                        opt === 'sync'
                          ? `Sync ${groupOverrideIds.length} frames with global theme`
                          : `Set ${groupOverrideIds.length} frames to ${opt}`
                      }
                      onClick={() =>
                        onSetFrameThemeOverride(
                          groupOverrideIds,
                          `Set ${groupOverrideIds.length} frames Theme`,
                          opt === 'sync' ? undefined : opt
                        )
                      }
                      className={`xs-ui-caption inline-flex h-6 items-center gap-1 rounded-[6px] px-2 font-medium capitalize transition-colors ${
                        active
                          ? 'bg-[#222227] text-[#FAFAFA]'
                          : 'text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
                      }`}
                    >
                      {opt === 'sync' ? 'Sync' : <ThemeMiniIcon theme={opt} />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <span className="h-4 w-px bg-[#222227]" />

          <button
            type="button"
            title="Zoom to selection (Shift+2)"
            aria-label="Zoom to selection"
            onClick={() => fitSelection(true)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            disabled={exporting}
            title={`Copy combined PNG (${exportScale}x)`}
            aria-label="Copy combined PNG"
            onClick={handleCopySelectedCombined}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA] disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <div ref={multiExportBtnRef} className="relative">
            <button
              type="button"
              disabled={exporting}
              onClick={() => setMultiExportMenuOpen((o) => !o)}
              className="xs-ui-caption inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-[6px] bg-[#FAFAFA] px-2 font-medium text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-50"
            >
              <Download className="h-3 w-3" strokeWidth={1.75} />
              <span>Export {selectedFrameIds.length} PNG</span>
              <ChevronDown className="h-3 w-3 opacity-70" strokeWidth={1.75} />
            </button>

            {multiExportMenuOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] w-[252px] overflow-hidden rounded-xl border border-[#222227] bg-[#111114]/95 p-1 shadow-2xl backdrop-blur-md">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => handleExportSelectedCombined('canvas')}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span className="truncate">Combined PNG (Canvas Layout)</span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => handleExportSelectedCombined('row')}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <Rows3 className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span className="truncate">Combined PNG (Clean Row)</span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleExportSelectedSeparate}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <Files className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span className="truncate">Separate PNGs ({selectedFrameIds.length} files)</span>
                </button>
                <div className="my-1 h-px bg-[#1C1C21]" />
                <div className="px-2.5 pb-0.5 pt-1">
                  <span className="xs-mono-tech text-[10px] uppercase tracking-wider text-[#71717A]">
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
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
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
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[#D4D4D8] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <Rows3 className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span className="truncate">Clean Row to Drive</span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  title="Uploads directly from your browser to your Drive"
                  onClick={() => void executeDriveAction({ type: 'multi-separate' })}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[#D4D4D8] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <Files className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                  <span className="truncate">Separate PNGs to Drive</span>
                </button>
                {driveConnected && (
                  <div className="mt-1 flex items-center justify-between border-t border-[#1C1C21] px-2.5 pb-1 pt-1.5">
                    <span className="xs-mono-tech inline-flex items-center gap-1.5 text-[10px] text-[#71717A]">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Drive connected
                    </span>
                    <button
                      type="button"
                      onClick={handleDisconnectDrive}
                      className="xs-ui-caption text-[11px] text-[#71717A] transition-colors hover:text-[#FAFAFA]"
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* HUD 1: TOP-LEFT FLOATING PILL */}
      <div
        data-canvas-hud="true"
        className="fixed left-3 top-3 z-40 flex h-10 items-center gap-2 rounded-xl border border-[#222227] bg-[#111114]/90 px-2.5 shadow-2xl backdrop-blur-md sm:left-4 sm:top-4"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onGoHome}
          title="Back to landing page"
          className="inline-flex shrink-0 items-center gap-2 rounded-[8px] px-1 py-0.5 transition-opacity hover:opacity-80"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-[5px] bg-[#FAFAFA] text-[#09090B]">
            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" aria-hidden="true">
              <path
                d="M4 4 L20 20 M20 4 L4 20"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="xs-ui-label text-[#FAFAFA] whitespace-nowrap">XStage</span>
        </button>

        <span className="h-4 w-px bg-[#222227]" aria-hidden="true" />

        <div className="hidden items-center gap-0.5 md:flex">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'identity', label: 'Identity' },
              { id: 'feed', label: 'Feed' },
              { id: 'posts', label: '2026 Posts' },
            ] as const
          ).map((tab) => {
            const active = activeCameraTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'all') fitAll(true);
                  else fitSection(tab.id, true);
                }}
                className={`xs-ui-caption whitespace-nowrap rounded-[7px] px-2.5 py-1 font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[#222227] text-[#FAFAFA]'
                    : 'text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* HUD 2: TOP-RIGHT FLOATING PILL */}
      <div
        data-canvas-hud="true"
        className="fixed right-3 top-3 z-40 flex h-10 items-center gap-1.5 rounded-xl border border-[#222227] bg-[#111114]/90 px-2 shadow-2xl backdrop-blur-md sm:right-4 sm:top-4"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="hidden sm:block">
          <SegmentedControl<XTheme>
            size="xs"
            ariaLabel="Global X mockup theme"
            value={theme}
            onChange={onThemeChange}
            options={[
              { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              { value: 'dim', label: 'Dim', icon: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} /> },
              { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} /> },
            ]}
          />
        </div>
        <div className="sm:hidden">
          <SegmentedControl<XTheme>
            size="xs"
            iconOnly
            ariaLabel="Global X mockup theme"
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
          title="Toggle safe zones (S)"
          className={`xs-ui-caption inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[8px] border px-2 font-medium transition-colors ${
            showSafeZones
              ? 'border-[#3F3F46] bg-[#222227] text-[#FAFAFA]'
              : 'border-transparent text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
          }`}
        >
          <Scan className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span className="hidden lg:inline">Safe zones</span>
        </button>

        <div ref={exportBtnRef} className="relative">
          <button
            type="button"
            disabled={exporting}
            onClick={() => setExportMenuOpen((o) => !o)}
            className="xs-ui-caption inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-[8px] bg-[#FAFAFA] px-2.5 font-medium text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{exporting ? 'Exporting…' : 'Export'}</span>
            <ChevronDown className="h-3 w-3 opacity-70" strokeWidth={1.75} />
          </button>

          {exportMenuOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] w-[276px] overflow-hidden rounded-xl border border-[#222227] bg-[#111114]/95 p-1.5 shadow-2xl backdrop-blur-md">
              {/* Scale & Backdrop settings */}
              <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                <span className="xs-ui-caption text-[#A1A1AA]">Scale</span>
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
                className="xs-ui-caption flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
              >
                <span>Transparent background</span>
                <span
                  className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors ${
                    exportTransparent
                      ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                      : 'border-[#3F3F46] bg-transparent'
                  }`}
                >
                  {exportTransparent && <Check className="h-3 w-3" strokeWidth={2.5} />}
                </span>
              </button>

              <div className="my-1 h-px bg-[#1C1C21]" />

              {selectedFrameIds.length > 1 ? (
                <>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportSelectedCombined('canvas')}
                    className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left font-medium text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0 text-[#93C5FD]" strokeWidth={1.75} />
                    <span className="truncate">
                      Export {selectedFrameIds.length} Selected ({exportScale}x PNG)
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportSelectedCombined('row')}
                    className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#E4E4E7] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                  >
                    <Rows3 className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                    <span className="truncate">Combined Clean Row ({exportScale}x)</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleExportSelectedSeparate}
                    className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#E4E4E7] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                  >
                    <Files className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                    <span className="truncate">Separate PNGs ({selectedFrameIds.length} files)</span>
                  </button>
                  <div className="my-1 h-px bg-[#1C1C21]" />
                </>
              ) : (
                <button
                  type="button"
                  disabled={!singleSelectedId || exporting}
                  onClick={() => singleSelectedId && handleExportFrame(singleSelectedId)}
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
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
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                <span>Export Full Section Board ({exportScale}x)</span>
              </button>
              <div className="my-1 h-px bg-[#1C1C21]" />
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadCroppedAssets}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
              >
                <FileImage className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                <span>Download 400×400 &amp; 1500×500</span>
              </button>

              <div className="my-1 h-px bg-[#1C1C21]" />
              <div className="px-2.5 pb-0.5 pt-1">
                <span className="xs-mono-tech text-[10px] uppercase tracking-wider text-[#71717A]">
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
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left font-medium text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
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
                  className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[#D4D4D8] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
                >
                  <Files className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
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
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[#D4D4D8] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
              >
                <FileImage className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                <span className="truncate">Save 400×400 &amp; 1500×500 to Drive</span>
              </button>

              {driveConnected && (
                <div className="mt-1 flex items-center justify-between border-t border-[#1C1C21] px-2.5 pb-1 pt-1.5">
                  <span className="xs-mono-tech inline-flex items-center gap-1.5 text-[10px] text-[#71717A]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Drive connected
                  </span>
                  <button
                    type="button"
                    onClick={handleDisconnectDrive}
                    className="xs-ui-caption text-[11px] text-[#71717A] transition-colors hover:text-[#FAFAFA]"
                  >
                    Disconnect
                  </button>
                </div>
              )}
            </div>
          )}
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
            onSelectSampleAvatar={onSelectSampleAvatar}
            onRevertPfp={onRevertPfp}
            onRevertBanner={onRevertBanner}
            onRemovePostImage={onRemovePostImage}
            onAddCarouselFiles={onAddCarouselFiles}
            onReplaceCarouselSlide={onReplaceCarouselSlide}
            onDeleteCarouselSlide={onDeleteCarouselSlide}
            onReorderCarouselSlides={onReorderCarouselSlides}
            onUploadArticleCover={onUploadArticleCover}
            onUploadLinkImage={onUploadLinkImage}
            onUploadQuoteImage={onUploadQuoteImage}
            onResetIdentity={onResetIdentity}
            onResetContent={onResetContent}
            onFocusPostFormat={focusPostFormat}
            onMediaSliderStart={onMediaSliderStart}
            onMediaSliderEnd={onMediaSliderEnd}
          />
        )}

        <div
          className="pointer-events-auto flex h-11 max-w-[calc(100vw-16px)] items-center gap-0.5 overflow-x-auto rounded-2xl border border-[#222227] bg-[#111114]/90 px-1.5 shadow-2xl backdrop-blur-md sm:gap-1 sm:px-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Tool toggle: Select (V) | Hand (H) */}
          <button
            type="button"
            onClick={() => setTool('select')}
            title="Select (V)"
            aria-label="Select tool"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors ${
              tool === 'select' && !spaceDown
                ? 'bg-[#222227] text-[#FAFAFA]'
                : 'text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
            }`}
          >
            <MousePointer2 className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => setTool('hand')}
            title="Hand tool (H)"
            aria-label="Hand tool"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors ${
              tool === 'hand' || spaceDown
                ? 'bg-[#222227] text-[#FAFAFA]'
                : 'text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
            }`}
          >
            <Hand className="h-4 w-4" strokeWidth={1.5} />
          </button>

          <span className="mx-1 h-5 w-px bg-[#222227]" aria-hidden="true" />

          {/* 3 Popover Triggers */}
          {(
            [
              { id: 'media', label: 'Media' },
              { id: 'profile', label: 'Profile' },
              { id: 'posts', label: 'Posts' },
            ] as const
          ).map((item) => {
            const active = openPopover === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setOpenPopover((p) => (p === item.id ? null : item.id))}
                className={`xs-ui-label inline-flex h-8 items-center whitespace-nowrap rounded-[10px] px-3 transition-colors ${
                  active
                    ? 'bg-[#FAFAFA] text-[#09090B]'
                    : 'text-[#E4E4E7] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {compareMode === 'B' && (
            <button
              type="button"
              onClick={() => onCompareModeChange('A')}
              title="Showing default baseline B — click to return to your media A"
              className="xs-mono-tech ml-0.5 inline-flex h-6 items-center rounded-[6px] border border-amber-500/30 bg-amber-500/15 px-1.5 text-amber-300"
            >
              B
            </button>
          )}

          <span className="mx-1 h-5 w-px bg-[#222227]" aria-hidden="true" />

          {/* Undo / Redo */}
          <button
            type="button"
            disabled={!canUndo}
            onClick={() => runDockHistoryAction(onUndo)}
            title={
              canUndo
                ? `Undo${undoLabel ? ` ${undoLabel}` : ''} · ${isMac ? '⌘Z' : 'Ctrl+Z'}`
                : `Undo · ${isMac ? '⌘Z' : 'Ctrl+Z'}`
            }
            aria-label={canUndo && undoLabel ? `Undo ${undoLabel}` : 'Undo'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors ${
              canUndo
                ? 'text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
                : 'cursor-not-allowed text-[#A1A1AA] opacity-35'
            }`}
          >
            <Undo2 className="h-[15px] w-[15px]" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={() => runDockHistoryAction(onRedo)}
            title={
              canRedo
                ? `Redo${redoLabel ? ` ${redoLabel}` : ''} · ${isMac ? '⌘⇧Z' : 'Ctrl+Shift+Z'}`
                : `Redo · ${isMac ? '⌘⇧Z' : 'Ctrl+Shift+Z'}`
            }
            aria-label={canRedo && redoLabel ? `Redo ${redoLabel}` : 'Redo'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors ${
              canRedo
                ? 'text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
                : 'cursor-not-allowed text-[#A1A1AA] opacity-35'
            }`}
          >
            <Redo2 className="h-[15px] w-[15px]" strokeWidth={1.5} />
          </button>

          <span className="mx-1 h-5 w-px bg-[#222227]" aria-hidden="true" />

          {/* Tidy Layout + Reset Defaults */}
          <button
            type="button"
            onClick={handleTidyLayout}
            title="Tidy layout"
            aria-label="Tidy layout"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[#A1A1AA] transition-colors hover:bg-[#1A1A20] hover:text-[#FAFAFA]"
          >
            <LayoutGrid className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              onFlushPendingHistory();
              onResetAll();
            }}
            title="Reset defaults"
            aria-label="Reset defaults"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[#A1A1AA] transition-colors hover:bg-[#1A1A20] hover:text-[#FAFAFA]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* HUD 4: BOTTOM-RIGHT FLOATING PILL (Zoom + Shortcuts) */}
      <div
        ref={zoomMenuRef}
        data-canvas-hud="true"
        className="fixed bottom-3 right-3 z-40 hidden h-10 items-center gap-0.5 rounded-xl border border-[#222227] bg-[#111114]/90 px-1.5 shadow-2xl backdrop-blur-md md:flex sm:bottom-4 sm:right-4"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => stepZoom(1 / 1.2)}
          title="Zoom out (−)"
          aria-label="Zoom out"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
        >
          <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={() => {
            setZoomMenuOpen((o) => !o);
            setShortcutsOpen(false);
          }}
          className="xs-mono-tech inline-flex h-7 min-w-[52px] items-center justify-center rounded-[7px] px-1.5 text-[#FAFAFA] transition-colors hover:bg-[#1C1C21]"
        >
          {Math.round(camera.zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={() => stepZoom(1.2)}
          title="Zoom in (+)"
          aria-label="Zoom in"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>

        <span className="mx-0.5 h-4 w-px bg-[#222227]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            setShortcutsOpen((o) => !o);
            setZoomMenuOpen(false);
          }}
          title="Keyboard shortcuts (?)"
          aria-label="Keyboard shortcuts"
          className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors ${
            shortcutsOpen
              ? 'bg-[#222227] text-[#FAFAFA]'
              : 'text-[#A1A1AA] hover:bg-[#1C1C21] hover:text-[#FAFAFA]'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>

        {zoomMenuOpen && (
          <div className="absolute bottom-[calc(100%+8px)] right-0 w-[210px] rounded-xl border border-[#222227] bg-[#111114]/95 p-1 shadow-2xl backdrop-blur-md">
            {[
              { label: 'Zoom to fit', key: 'Shift+1', action: () => fitAll(true) },
              {
                label: 'Zoom to selection',
                key: 'Shift+2',
                action: () => fitSelection(true),
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.action();
                  setZoomMenuOpen(false);
                }}
                className="xs-ui-caption flex w-full items-center justify-between rounded-[7px] px-2.5 py-1.5 text-[#FAFAFA] hover:bg-[#1C1C21]"
              >
                <span>{item.label}</span>
                <span className="xs-mono-tech text-[#71717A]">{item.key}</span>
              </button>
            ))}
            <div className="my-1 h-px bg-[#1C1C21]" />
            {[0.5, 1.0, 1.5].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => {
                  animateCameraTo({ ...cameraRef.current, zoom: z });
                  setZoomMenuOpen(false);
                }}
                className="xs-ui-caption flex w-full items-center justify-between rounded-[7px] px-2.5 py-1.5 text-[#FAFAFA] hover:bg-[#1C1C21]"
              >
                <span>{Math.round(z * 100)}%</span>
                {Math.abs(camera.zoom - z) < 0.02 && (
                  <Check className="h-3.5 w-3.5 text-[#FAFAFA]" strokeWidth={1.75} />
                )}
              </button>
            ))}
          </div>
        )}

        {shortcutsOpen && (
          <div className="absolute bottom-[calc(100%+8px)] right-0 w-[264px] rounded-xl border border-[#222227] bg-[#111114]/95 p-3 shadow-2xl backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between">
              <span className="xs-ui-label text-[#FAFAFA]">Shortcuts</span>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="text-[#71717A] hover:text-[#FAFAFA]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="space-y-1.5">
              {SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-2">
                  <span className="xs-ui-caption text-[#A1A1AA]">{s.label}</span>
                  <span className="xs-mono-tech shrink-0 text-[#E4E4E7]">{s.keys}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SMART PASTE / DROP REASSIGN TOAST (Bottom-Left) */}
      {smartImport && (
        <div
          data-canvas-hud="true"
          className="fixed bottom-16 left-3 z-50 flex flex-wrap items-center gap-2 rounded-xl border border-[#27272E] bg-[#111114]/95 px-3 py-2 shadow-2xl backdrop-blur-md lg:bottom-4 lg:left-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="xs-ui-caption text-[#FAFAFA]">{smartImport.message}</span>
          <div className="flex items-center gap-1">
            {(['avatar', 'banner', 'carousel'] as const)
              .filter((t) => t !== smartImport.assigned)
              .map((target) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => reassignSmartImport(target)}
                  className="xs-ui-caption rounded-[6px] border border-[#27272E] bg-[#1A1A20] px-2 py-0.5 font-medium capitalize text-[#E4E4E7] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                >
                  Use as {target}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* GOOGLE DRIVE UPLOAD STATUS TOAST (Bottom-Left) */}
      {driveToast && (
        <div
          role="status"
          aria-live="polite"
          data-canvas-hud="true"
          className="fixed bottom-16 left-3 z-[125] flex items-center gap-2.5 rounded-xl border border-[#27272E] bg-[#111114]/95 px-3 py-2 text-[12px] font-medium text-[#FAFAFA] shadow-2xl backdrop-blur-md lg:bottom-4 lg:left-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {driveToast.kind === 'uploading' && (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#A1A1AA]" strokeWidth={1.75} />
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
              <span className="h-3.5 w-px bg-[#27272E]" aria-hidden="true" />
              <a
                href={driveToast.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-[6px] px-1.5 py-0.5 text-[11px] font-semibold text-[#93C5FD] transition-colors hover:bg-[#1C1C21] hover:text-[#BFDBFE]"
              >
                <span>Open in Drive</span>
                <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
              </a>
            </>
          )}

          {driveToast.kind === 'error' && driveToast.canRetry && lastDriveActionRef.current && (
            <>
              <span className="h-3.5 w-px bg-[#27272E]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  const last = lastDriveActionRef.current;
                  if (last) void executeDriveAction(last);
                }}
                className="rounded-[6px] px-1.5 py-0.5 text-[11px] font-semibold text-[#FAFAFA] transition-colors hover:bg-[#222227]"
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
              className="ml-0.5 rounded-[5px] p-0.5 text-[#71717A] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
            >
              <X className="h-3 w-3" strokeWidth={1.75} />
            </button>
          )}
        </div>
      )}

      {/* MINIMAL UNCONFIGURED GOOGLE DRIVE CLIENT ID MODAL */}
      {driveConfigOpen && (
        <div
          data-canvas-hud="true"
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#09090B]/70 p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setDriveConfigOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configure Google Drive"
            className="w-full max-w-[380px] rounded-2xl border border-[#222227] bg-[#111114] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <GoogleDriveIcon className="h-4 w-4 shrink-0" />
                <h2 className="xs-ui-label text-[#FAFAFA]">Google Drive setup</h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDriveConfigOpen(false)}
                className="rounded-[6px] p-1 text-[#71717A] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
            <p className="xs-ui-caption mb-3 leading-relaxed text-[#A1A1AA]">
              Add <span className="xs-mono-tech text-[#E4E4E7]">VITE_GOOGLE_CLIENT_ID</span> in{' '}
              <span className="xs-mono-tech text-[#E4E4E7]">.env</span> to enable direct Drive
              uploads.
            </p>
            <label className="xs-mono-tech mb-1.5 block text-[10px] uppercase tracking-wider text-[#71717A]">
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
              className="xs-mono-tech mb-4 w-full rounded-[8px] border border-[#222227] bg-[#09090B] px-3 py-2 text-[12px] text-[#FAFAFA] placeholder:text-[#52525B] focus:border-[#3F3F46] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDriveConfigOpen(false)}
                className="xs-ui-caption rounded-[8px] border border-[#222227] px-3 py-1.5 font-medium text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!driveClientIdDraft.trim()}
                onClick={handleSaveRuntimeClientId}
                className="xs-ui-caption rounded-[8px] bg-[#FAFAFA] px-3 py-1.5 font-medium text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-40"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL-CANVAS DRAG DROP OVERLAY */}
      {dragOverCanvas && (
        <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-[#09090B]/70 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#FAFAFA]/45 bg-[#111114]/95 px-8 py-6">
            <Upload className="h-5 w-5 text-[#FAFAFA]" strokeWidth={1.5} />
            <span className="xs-ui-label text-[#FAFAFA]">Drop image onto canvas</span>
            <span className="xs-mono-tech text-[#71717A]">
              1:1 Avatar · 3:1 Banner · Other Carousel
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
