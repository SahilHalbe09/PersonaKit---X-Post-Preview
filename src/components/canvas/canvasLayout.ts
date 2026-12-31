import type { CompareBoardState, CompareSurfaceMode } from '../../types';

export type CanvasSectionId = 'identity' | 'feed' | 'posts' | 'compare';

export type CanvasFrameId =
  | 'desktop-profile'
  | 'mobile-profile'
  | 'hover-card'
  | 'who-to-follow'
  | 'stress-test'
  | 'home-feed'
  | 'reply-thread'
  | 'direct-messages'
  | 'carousel-desktop'
  | 'carousel-mobile'
  | 'article-card'
  | 'long-post-link';

export interface CanvasSectionMeta {
  id: CanvasSectionId;
  label: string;
  frameIds: CanvasFrameId[];
}

export interface CanvasFrameMeta {
  id: CanvasFrameId;
  sectionId: CanvasSectionId;
  title: string;
  width: number;
  estimatedHeight: number;
  defaultX: number;
  defaultY: number;
  exportName: string;
  supportsThemeOverride?: boolean;
}

export const CANVAS_SECTION_PADDING = 44;
export const CANVAS_FRAME_HEADER_HEIGHT = 28;

export const CANVAS_SECTIONS: CanvasSectionMeta[] = [
  {
    id: 'identity',
    label: 'Identity & Profile',
    frameIds: [
      'desktop-profile',
      'mobile-profile',
      'hover-card',
      'who-to-follow',
      'stress-test',
    ],
  },
  {
    id: 'feed',
    label: 'Conversations & Feed',
    frameIds: ['home-feed', 'reply-thread', 'direct-messages'],
  },
  {
    id: 'posts',
    label: '2026 Post Formats',
    frameIds: [
      'carousel-desktop',
      'carousel-mobile',
      'article-card',
      'long-post-link',
    ],
  },
];

/**
 * Organized default world coordinates for all 12 artboard frames across 3 Figma Sections.
 * Spacing keeps every section comfortably readable at 1:1 with zero vertical or horizontal overlap.
 */
export const CANVAS_FRAMES: CanvasFrameMeta[] = [
  // SECTION 1: Identity & Profile (Left cluster, inner X: 44..1084)
  {
    id: 'desktop-profile',
    sectionId: 'identity',
    title: 'Desktop Profile',
    width: 600,
    estimatedHeight: 720,
    defaultX: 44,
    defaultY: 56,
    exportName: 'xstage-desktop-profile-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'mobile-profile',
    sectionId: 'identity',
    title: 'Mobile Profile · iOS',
    width: 390,
    estimatedHeight: 640,
    defaultX: 694,
    defaultY: 56,
    exportName: 'xstage-mobile-profile-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'hover-card',
    sectionId: 'identity',
    title: 'Profile Hover Card',
    width: 380,
    estimatedHeight: 340,
    defaultX: 44,
    defaultY: 856,
    exportName: 'xstage-hover-card-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'who-to-follow',
    sectionId: 'identity',
    title: 'Who to Follow',
    width: 610,
    estimatedHeight: 340,
    defaultX: 474,
    defaultY: 856,
    exportName: 'xstage-who-to-follow-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'stress-test',
    sectionId: 'identity',
    title: 'Micro-Scale Contrast Matrix',
    width: 1040,
    estimatedHeight: 230,
    defaultX: 44,
    defaultY: 1272,
    exportName: 'xstage-micro-scale-matrix-2x.png',
    supportsThemeOverride: false,
  },

  // SECTION 2: Conversations & Feed (Center cluster, inner X: 1264..1864)
  {
    id: 'home-feed',
    sectionId: 'feed',
    title: 'Timeline Feed Post',
    width: 600,
    estimatedHeight: 260,
    defaultX: 1264,
    defaultY: 56,
    exportName: 'xstage-timeline-feed-post-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'reply-thread',
    sectionId: 'feed',
    title: 'Reply Thread',
    width: 600,
    estimatedHeight: 320,
    defaultX: 1264,
    defaultY: 606,
    exportName: 'xstage-reply-thread-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'direct-messages',
    sectionId: 'feed',
    title: 'Direct Messages',
    width: 600,
    estimatedHeight: 340,
    defaultX: 1264,
    defaultY: 1026,
    exportName: 'xstage-direct-messages-2x.png',
    supportsThemeOverride: true,
  },

  // SECTION 3: 2026 Post Formats (Right cluster, inner X: 2044..3294)
  {
    id: 'carousel-desktop',
    sectionId: 'posts',
    title: '2026 Carousel · Desktop',
    width: 600,
    estimatedHeight: 800,
    defaultX: 2044,
    defaultY: 56,
    exportName: 'xstage-2026-carousel-desktop-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'carousel-mobile',
    sectionId: 'posts',
    title: '2026 Carousel · Mobile iOS',
    width: 390,
    estimatedHeight: 710,
    defaultX: 2700,
    defaultY: 56,
    exportName: 'xstage-2026-carousel-mobile-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'article-card',
    sectionId: 'posts',
    title: 'X Article Card & Reader',
    width: 600,
    estimatedHeight: 740,
    defaultX: 2044,
    defaultY: 966,
    exportName: 'xstage-article-card-2x.png',
    supportsThemeOverride: true,
  },
  {
    id: 'long-post-link',
    sectionId: 'posts',
    title: 'Long-Post Hook & Link/Quote Card',
    width: 600,
    estimatedHeight: 880,
    defaultX: 2700,
    defaultY: 966,
    exportName: 'xstage-long-post-link-quote-2x.png',
    supportsThemeOverride: true,
  },
];

export const CANVAS_FRAME_MAP: Record<CanvasFrameId, CanvasFrameMeta> = Object.fromEntries(
  CANVAS_FRAMES.map((f) => [f.id, f])
) as Record<CanvasFrameId, CanvasFrameMeta>;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getDefaultFramePositions(): Record<CanvasFrameId, Point> {
  return Object.fromEntries(
    CANVAS_FRAMES.map((f) => [f.id, { x: f.defaultX, y: f.defaultY }])
  ) as Record<CanvasFrameId, Point>;
}

export function getFrameRect(
  id: CanvasFrameId,
  positions: Record<CanvasFrameId, Point>,
  measuredHeights: Partial<Record<CanvasFrameId, number>>
): Rect {
  const meta = CANVAS_FRAME_MAP[id];
  const pos = positions[id] ?? { x: meta.defaultX, y: meta.defaultY };
  const h = measuredHeights[id] ?? meta.estimatedHeight;
  return { x: pos.x, y: pos.y, w: meta.width, h };
}

export function getBoundsForFrames(
  frameIds: CanvasFrameId[],
  positions: Record<CanvasFrameId, Point>,
  measuredHeights: Partial<Record<CanvasFrameId, number>>,
  pad = CANVAS_SECTION_PADDING
): Rect {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const id of frameIds) {
    const r = getFrameRect(id, positions, measuredHeights);
    if (r.x < minX) minX = r.x;
    if (r.y - CANVAS_FRAME_HEADER_HEIGHT < minY) minY = r.y - CANVAS_FRAME_HEADER_HEIGHT;
    if (r.x + r.w > maxX) maxX = r.x + r.w;
    if (r.y + r.h > maxY) maxY = r.y + r.h;
  }

  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0, w: 600, h: 400 };
  }

  return {
    x: minX - pad,
    y: minY - pad,
    w: maxX - minX + pad * 2,
    h: maxY - minY + pad * 2,
  };
}

export function unionRects(rects: Rect[]): Rect {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.w > maxX) maxX = r.x + r.w;
    if (r.y + r.h > maxY) maxY = r.y + r.h;
  }
  return {
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
  };
}

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2.0;

export function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
}

export function computeFitCamera(
  bounds: Rect,
  viewportWidth: number,
  viewportHeight: number,
  paddingTop = 82,
  paddingBottom = 88,
  paddingSide = 44,
  maxZoom = 1.0
): { panX: number; panY: number; zoom: number } {
  const availW = Math.max(120, viewportWidth - paddingSide * 2);
  const availH = Math.max(120, viewportHeight - paddingTop - paddingBottom);
  const rawZoom = Math.min(availW / Math.max(1, bounds.w), availH / Math.max(1, bounds.h));
  const zoom = clampZoom(Math.min(maxZoom, rawZoom));
  const panX = paddingSide + (availW - bounds.w * zoom) / 2 - bounds.x * zoom;
  const panY = paddingTop + (availH - bounds.h * zoom) / 2 - bounds.y * zoom;
  return { panX, panY, zoom };
}

export function getCompareCardWidth(mode: CompareSurfaceMode): number {
  switch (mode) {
    case 'feed-post':
      return 600;
    case 'desktop-profile':
      return 600;
    case 'mobile-profile':
      return 390;
    case 'hover-card':
      return 360;
    case 'pfp-matrix':
      return 340;
    case 'banner-strip':
      return 560;
  }
}

export function getCompareCardEstimatedHeight(mode: CompareSurfaceMode): number {
  switch (mode) {
    case 'feed-post':
      return 480;
    case 'desktop-profile':
      return 740;
    case 'mobile-profile':
      return 660;
    case 'hover-card':
      return 340;
    case 'pfp-matrix':
      return 300;
    case 'banner-strip':
      return 330;
  }
}

export const COMPARE_SECTION_GAP_TOP = 140;
export const COMPARE_SECTION_PADDING = 44;
export const COMPARE_TOOLBAR_HEIGHT = 64;
export const COMPARE_GRID_GAP_X = 28;
export const COMPARE_GRID_GAP_Y = 32;

export function getVisibleCompareVariants(compareState: CompareBoardState) {
  return compareState.variants.filter((v) => {
    if (compareState.hideEliminated && v.status === 'eliminated') return false;
    if (compareState.statusFilter === 'shortlist') {
      return v.status === 'shortlist' || v.status === 'winner';
    }
    if (compareState.statusFilter === 'winner') {
      return v.status === 'winner';
    }
    return true;
  });
}

export function computeCompareSectionBounds(
  otherSectionBounds: Rect[],
  compareState: CompareBoardState
): Rect {
  const maxBottom = otherSectionBounds.reduce(
    (acc, r) => Math.max(acc, r.y + r.h),
    1500
  );
  const y = maxBottom + COMPARE_SECTION_GAP_TOP;
  const x = 0;

  const cols = Math.max(2, Math.min(5, compareState.columns || 3));
  const cardW = getCompareCardWidth(compareState.surfaceMode);
  const cardH = getCompareCardEstimatedHeight(compareState.surfaceMode);
  const visibleCount = Math.max(1, getVisibleCompareVariants(compareState).length);
  const rows = Math.ceil(visibleCount / cols);

  const innerW = cols * cardW + (cols - 1) * COMPARE_GRID_GAP_X;
  const w = Math.max(1240, innerW + COMPARE_SECTION_PADDING * 2);
  const h =
    COMPARE_SECTION_PADDING * 2 +
    COMPARE_TOOLBAR_HEIGHT +
    rows * cardH +
    Math.max(0, rows - 1) * COMPARE_GRID_GAP_Y +
    36;

  return { x, y, w, h };
}

