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
  FileImage,
  Hand,
  HelpCircle,
  LayoutGrid,
  Maximize2,
  Minus,
  Moon,
  MousePointer2,
  Plus,
  Redo2,
  RotateCcw,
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
  copyElementToClipboard,
  downloadDataUrl,
  exportElementToPng,
  renderCroppedAssetPng,
} from '../../utils/exportPng';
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
  getDefaultFramePositions,
  getFrameRect,
  unionRects,
  type CanvasFrameId,
  type CanvasSectionId,
  type Point,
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
  onFrameDragStart: (frameTitle: string) => void;
  onFrameDragMove: (frameId: CanvasFrameId, pos: Point) => void;
  onFrameDragEnd: () => void;
  onSetFrameThemeOverride: (
    frameId: CanvasFrameId,
    frameTitle: string,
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
  const frameElRefs = useRef<Partial<Record<CanvasFrameId, HTMLDivElement | null>>>({});
  const exportBtnRef = useRef<HTMLDivElement | null>(null);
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
  const [selectedFrameId, setSelectedFrameId] = useState<CanvasFrameId | null>(null);
  const [activeCameraTab, setActiveCameraTab] = useState<CameraTab>(
    initialMode === 'post-formats' ? 'posts' : 'identity'
  );
  const [openPopover, setOpenPopover] = useState<DockPopoverId | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [dragOverCanvas, setDragOverCanvas] = useState(false);
  const [smartImport, setSmartImport] = useState<SmartImportNotice | null>(null);
  const smartTimerRef = useRef<number | null>(null);
  const [exporting, setExporting] = useState(false);

  // Dragging refs
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
  } | null>(null);

  const frameDragRef = useRef<{
    frameId: CanvasFrameId;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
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
      const el = frameElRefs.current[meta.id];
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
        setOpenPopover(null);
        setExportMenuOpen(false);
        setZoomMenuOpen(false);
        setShortcutsOpen(false);
        if (!typing) setSelectedFrameId(null);
        return;
      }

      if (typing) return;

      // Cross-platform global Studio Undo / Redo (skipped when inside text inputs)
      const mod = isMac ? e.metaKey : e.ctrlKey || e.metaKey;
      const lowerKey = e.key.toLowerCase();
      if (mod && !e.altKey) {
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
        if (selectedFrameId) fitFrame(selectedFrameId, true);
        else fitAll(true);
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
  }, [fitAll, fitFrame, isMac, onFrameDragEnd, onRedo, onToggleSafeZones, onUndo, resetZoom100, selectedFrameId, stepZoom]);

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
  }, [exportMenuOpen, zoomMenuOpen, openPopover]);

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
        setSelectedFrameId(null);
      }
      return;
    }
    if (e.button !== 0) return;
    // Clicked empty canvas background
    const target = e.target as HTMLElement;
    if (target.dataset.canvasBg === 'true') {
      setSelectedFrameId(null);
      beginPan(e);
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

    const fd = frameDragRef.current;
    if (fd && fd.pointerId === e.pointerId) {
      const z = cameraRef.current.zoom || 1;
      let nextX = fd.originX + (e.clientX - fd.startClientX) / z;
      let nextY = fd.originY + (e.clientY - fd.startClientY) / z;

      // Subtle 8px grid snap + magnetic edge snap against sibling frames
      const myMeta = CANVAS_FRAME_MAP[fd.frameId];
      const snapThreshold = 8 / Math.max(0.4, z);
      let snappedX = Math.round(nextX / 8) * 8;
      let snappedY = Math.round(nextY / 8) * 8;

      for (const other of CANVAS_FRAMES) {
        if (other.id === fd.frameId) continue;
        const pos = framePositions[other.id];
        if (!pos) continue;
        if (Math.abs(nextX - pos.x) < snapThreshold) snappedX = pos.x;
        if (Math.abs(nextX + myMeta.width - (pos.x + other.width)) < snapThreshold) {
          snappedX = pos.x + other.width - myMeta.width;
        }
        if (Math.abs(nextY - pos.y) < snapThreshold) snappedY = pos.y;
      }

      nextX = snappedX;
      nextY = snappedY;

      onFrameDragMove(fd.frameId, { x: nextX, y: nextY });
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
    if (frameDragRef.current && frameDragRef.current.pointerId === e.pointerId) {
      frameDragRef.current = null;
      onFrameDragEnd();
    }
  };

  const startFrameDrag = (frameId: CanvasFrameId, e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || handActive) return;
    e.stopPropagation();
    setSelectedFrameId(frameId);
    setTidyAnimating(false);
    const pos = framePositions[frameId];
    onFrameDragStart(CANVAS_FRAME_MAP[frameId].title);
    viewportRef.current?.setPointerCapture(e.pointerId);
    frameDragRef.current = {
      frameId,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: pos.x,
      originY: pos.y,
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

  // Export handlers (always unscaled 1:1 × 2x!)
  const handleExportFrame = async (frameId: CanvasFrameId) => {
    const el = frameElRefs.current[frameId];
    const meta = CANVAS_FRAME_MAP[frameId];
    if (!el || !meta) return;
    setExporting(true);
    try {
      await exportElementToPng(el, meta.exportName, '#09090B', 2);
      onNotify(`Exported ${meta.title} (2x PNG)`);
    } catch {
      onNotify('Export failed');
    } finally {
      setExporting(false);
      setExportMenuOpen(false);
    }
  };

  const handleCopyFrame = async (frameId: CanvasFrameId) => {
    const el = frameElRefs.current[frameId];
    if (!el) return;
    try {
      const ok = await copyElementToClipboard(el, '#09090B', 2);
      onNotify(ok ? 'Copied 2x PNG' : 'Clipboard unsupported — use Export');
    } catch {
      onNotify('Copy failed — use Export');
    }
  };

  const sectionPlateRefs = useRef<Partial<Record<CanvasSectionId, HTMLDivElement | null>>>({});

  const handleExportSectionBoard = async () => {
    const sectionId: CanvasSectionId =
      activeCameraTab === 'all'
        ? selectedFrameId
          ? CANVAS_FRAME_MAP[selectedFrameId].sectionId
          : 'identity'
        : activeCameraTab;
    const el = sectionPlateRefs.current[sectionId];
    if (!el) {
      onNotify('Select a section or frame first');
      return;
    }
    setExporting(true);
    try {
      await exportElementToPng(el, `xstage-${sectionId}-board-2x.png`, '#0E0E11', 2);
      onNotify('Exported section board (2x PNG)');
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

  const focusPostFormat = (format: PostFormatId) => {
    const target: CanvasFrameId =
      format === 'article'
        ? 'article-card'
        : format === 'link-quote'
        ? 'long-post-link'
        : 'carousel-desktop';
    setSelectedFrameId(target);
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

  // Projected screen-space contextual mini-bar position for the selected frame
  const selectedFrameMeta = selectedFrameId ? CANVAS_FRAME_MAP[selectedFrameId] : null;
  const selectedFrameRect = selectedFrameId
    ? getFrameRect(selectedFrameId, framePositions, measuredHeights)
    : null;
  const selectedOverride = selectedFrameId ? frameThemeOverrides[selectedFrameId] : undefined;

  const miniBarStyle = selectedFrameRect
    ? (() => {
        const centerX = (selectedFrameRect.x + selectedFrameRect.w / 2) * safeZoom + safePanX;
        const topY = (selectedFrameRect.y - CANVAS_FRAME_HEADER_HEIGHT) * safeZoom + safePanY;
        const vw = viewportRef.current?.clientWidth ?? 1280;
        const clampedX = Math.max(180, Math.min(vw - 180, centerX));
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
              ref={(el) => {
                sectionPlateRefs.current[section.id] = el;
              }}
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

        {/* 12 DRAGGABLE ARTBOARD FRAMES */}
        {CANVAS_FRAMES.map((frame) => {
          const pos = framePositions[frame.id];
          const isSelected = selectedFrameId === frame.id;
          const activeTheme = frameThemeOverrides[frame.id] ?? theme;
          const h = measuredHeights[frame.id] ?? frame.estimatedHeight;

          return (
            <div
              key={frame.id}
              className="group absolute"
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
                e.stopPropagation();
                setSelectedFrameId(frame.id);
              }}
            >
              {/* Figma-style Top Frame Title Label (drag handle!) */}
              <div
                onPointerDown={(e) => startFrameDrag(frame.id, e)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setSelectedFrameId(frame.id);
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

              {/* Artboard outer ring + 1:1 authentic mockup */}
              <div
                ref={(el) => {
                  frameElRefs.current[frame.id] = el;
                }}
                className={`relative rounded-[14px] transition-shadow duration-150 ${
                  isSelected
                    ? 'ring-[1.5px] ring-[#3B82F6] ring-offset-2 ring-offset-[#0E0E11]'
                    : 'group-hover:ring-1 group-hover:ring-[#2A2A32]'
                } ${handActive ? 'pointer-events-none' : 'pointer-events-auto'}`}
              >
                {renderFrameContent(frame.id, activeTheme)}
              </div>
            </div>
          );
        })}
      </div>

      {/* SCREEN-SPACE CONSTANT CONTEXTUAL FRAME MINI-BAR (selected frame only) */}
      {selectedFrameId && selectedFrameMeta && miniBarStyle && (
        <div
          data-canvas-hud="true"
          className="fixed z-30 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-[10px] border border-[#27272E] bg-[#111114]/95 p-1 shadow-2xl backdrop-blur-md"
          style={{ left: miniBarStyle.left, top: miniBarStyle.top }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {selectedFrameMeta.supportsThemeOverride && (
            <>
              <div className="flex items-center gap-0.5">
                {(['sync', 'light', 'dim', 'dark'] as const).map((opt) => {
                  const active = opt === 'sync' ? !selectedOverride : selectedOverride === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      title={opt === 'sync' ? 'Sync with global theme' : `Override: ${opt}`}
                      onClick={() =>
                        onSetFrameThemeOverride(
                          selectedFrameId,
                          selectedFrameMeta.title,
                          opt === 'sync' ? undefined : opt
                        )
                      }
                      className={`xs-ui-caption inline-flex h-6 items-center gap-1 rounded-[6px] px-2 font-medium capitalize transition-colors ${
                        active
                          ? 'bg-[#222227] text-[#FAFAFA]'
                          : 'text-[#A1A1AA] hover:bg-[#1A1A20] hover:text-[#FAFAFA]'
                      }`}
                    >
                      {opt === 'sync' ? (
                        'Sync'
                      ) : (
                        <ThemeMiniIcon theme={opt} />
                      )}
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
            onClick={() => fitFrame(selectedFrameId, true)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            title="Copy PNG (2x)"
            aria-label="Copy PNG"
            onClick={() => handleCopyFrame(selectedFrameId)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors hover:bg-[#1C1C21] hover:text-[#FAFAFA]"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            disabled={exporting}
            title="Download 2x PNG"
            onClick={() => handleExportFrame(selectedFrameId)}
            className="xs-ui-caption inline-flex h-6 items-center gap-1 rounded-[6px] bg-[#FAFAFA] px-2 font-medium text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-50"
          >
            <Download className="h-3 w-3" strokeWidth={1.75} />
            <span>2x</span>
          </button>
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
            <div className="absolute right-0 top-[calc(100%+8px)] w-[256px] overflow-hidden rounded-xl border border-[#222227] bg-[#111114]/95 p-1 shadow-2xl backdrop-blur-md">
              <button
                type="button"
                disabled={!selectedFrameId}
                onClick={() => selectedFrameId && handleExportFrame(selectedFrameId)}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                <span className="truncate">
                  {selectedFrameMeta
                    ? `Export Selected (${selectedFrameMeta.title})`
                    : 'Export Selected Frame 2x'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleExportSectionBoard}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21]"
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                <span>Export Full Section Board</span>
              </button>
              <div className="my-1 h-px bg-[#1C1C21]" />
              <button
                type="button"
                onClick={handleDownloadCroppedAssets}
                className="xs-ui-caption flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[#FAFAFA] transition-colors hover:bg-[#1C1C21]"
              >
                <FileImage className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                <span>Download 400×400 &amp; 1500×500</span>
              </button>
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
                action: () => (selectedFrameId ? fitFrame(selectedFrameId, true) : fitAll(true)),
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
