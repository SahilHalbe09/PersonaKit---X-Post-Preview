import { toCanvas } from 'html-to-image';

export type ExportScale = 2 | 3 | 4;
export type MultiExportLayout = 'canvas' | 'row';

export interface FrameExportItem {
  id: string;
  element: HTMLElement;
  filename: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const MAX_CANVAS_DIM = 12000;
const STUDIO_BACKDROP = '#09090B';
const ROW_GAP = 32;
const BOARD_PADDING = 48;

/**
 * Small frames (<480px wide, e.g. Mobile Profile, Hover Card, DM Chat)
 * get an automatic scale boost so fine body text and 24-40px avatars stay razor-sharp.
 */
export function computeAdaptiveScale(nativeWidth: number, requestedScale: ExportScale): number {
  if (nativeWidth < 480) {
    const minFor1600 = 1600 / Math.max(1, nativeWidth);
    const boosted = Math.max(requestedScale, Math.min(4, Math.max(3.5, minFor1600)));
    return Math.round(boosted * 100) / 100;
  }
  return requestedScale;
}

function shouldIncludeExportNode(node: Node): boolean {
  if (node instanceof HTMLElement) {
    if (node.dataset.exportIgnore === 'true') {
      return false;
    }
  }
  return true;
}

async function waitForFontsAndImages(root: HTMLElement): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if a font fails to report ready
    }
  }

  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          window.setTimeout(done, 2500);
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Ignore decode rejections for inline SVGs or unsupported images
        }
      }
    })
  );
}

/**
 * Clones an .export-surface into an isolated offscreen container with ZERO ancestor
 * transforms, rings, outlines, or editor chrome, then captures it at exact 1:1 × scale.
 */
export async function captureElementToCanvas(
  sourceEl: HTMLElement,
  options: {
    requestedScale: ExportScale;
    overrideScale?: number;
    backgroundColor?: string | null;
  }
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number; scale: number }> {
  await waitForFontsAndImages(sourceEl);

  const w = Math.max(1, Math.ceil(sourceEl.offsetWidth || sourceEl.scrollWidth));
  const h = Math.max(1, Math.ceil(sourceEl.offsetHeight || sourceEl.scrollHeight));
  const scale = options.overrideScale ?? computeAdaptiveScale(w, options.requestedScale);

  // Isolated offscreen host ensures zero zoom transform / selection ring inheritance
  const host = document.createElement('div');
  host.setAttribute('data-export-host', 'true');
  Object.assign(host.style, {
    position: 'fixed',
    left: '-100000px',
    top: '0',
    width: `${w}px`,
    height: `${h}px`,
    transform: 'none',
    transformOrigin: 'top left',
    pointerEvents: 'none',
    margin: '0',
    padding: '0',
    background: 'transparent',
    overflow: 'visible',
    zIndex: '-1',
  });

  const clone = sourceEl.cloneNode(true) as HTMLElement;
  clone.style.transform = 'none';
  clone.style.transformOrigin = 'top left';
  clone.style.margin = '0';
  clone.style.width = `${w}px`;
  clone.style.height = `${h}px`;
  clone.style.outline = 'none';
  clone.style.boxShadow = 'none';
  clone.style.setProperty('-webkit-font-smoothing', 'antialiased');
  clone.style.setProperty('text-rendering', 'geometricPrecision');

  // Remove any editor-only overlays inside the cloned subtree eagerly
  clone.querySelectorAll('[data-export-ignore="true"]').forEach((node) => node.remove());

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    // Let cloned images settle cleanly (data/blob URLs resolve in a microtask)
    await waitForFontsAndImages(clone);

    const canvas = await toCanvas(clone, {
      pixelRatio: scale,
      width: w,
      height: h,
      skipAutoScale: true,
      cacheBust: false,
      backgroundColor: options.backgroundColor ?? undefined,
      filter: shouldIncludeExportNode,
      style: {
        transform: 'none',
        transformOrigin: 'top left',
        margin: '0',
        outline: 'none',
        boxShadow: 'none',
      },
    });

    return { canvas, width: w, height: h, scale };
  } finally {
    host.remove();
  }
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}

function triggerDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function exportSingleFramePng(
  element: HTMLElement,
  filename: string,
  requestedScale: ExportScale = 3,
  transparent = false
): Promise<{ scale: number }> {
  const { canvas, scale } = await captureElementToCanvas(element, {
    requestedScale,
    backgroundColor: transparent ? null : undefined,
  });
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  triggerDownload(dataUrl, filename);
  return { scale };
}

export async function copySingleFrameToClipboard(
  element: HTMLElement,
  requestedScale: ExportScale = 3,
  transparent = false
): Promise<{ ok: boolean; scale: number }> {
  const { canvas, scale } = await captureElementToCanvas(element, {
    requestedScale,
    backgroundColor: transparent ? null : undefined,
  });
  const blob = await canvasToBlob(canvas);
  if (!blob) return { ok: false, scale };
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return { ok: true, scale };
  }
  return { ok: false, scale };
}

/**
 * Renders each selected frame individually at full unscaled high-DPI resolution,
 * then stitches the crisp bitmaps onto a single offscreen canvas.
 */
async function compositeFramesToCanvas(
  items: FrameExportItem[],
  layout: MultiExportLayout,
  requestedScale: ExportScale,
  transparent: boolean
): Promise<{ canvas: HTMLCanvasElement; clamped: boolean; scale: number }> {
  if (items.length === 0) {
    throw new Error('No frames selected for export');
  }

  // Capture each frame individually first (avoids giant foreignObject blur & limits)
  const captured = await Promise.all(
    items.map(async (item) => {
      const res = await captureElementToCanvas(item.element, {
        requestedScale,
        backgroundColor: null,
      });
      return { item, ...res };
    })
  );

  // Compute logical world layout coordinates before scaling
  let placements: {
    canvas: HTMLCanvasElement;
    lx: number;
    ly: number;
    lw: number;
    lh: number;
  }[] = [];
  let logicalW = 0;
  let logicalH = 0;

  if (layout === 'row') {
    let cursorX = BOARD_PADDING;
    let maxH = 0;
    placements = captured.map(({ canvas, width, height }) => {
      const p = { canvas, lx: cursorX, ly: BOARD_PADDING, lw: width, lh: height };
      cursorX += width + ROW_GAP;
      maxH = Math.max(maxH, height);
      return p;
    });
    logicalW = cursorX - ROW_GAP + BOARD_PADDING;
    logicalH = maxH + BOARD_PADDING * 2;
  } else {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of captured) {
      minX = Math.min(minX, c.item.x);
      minY = Math.min(minY, c.item.y);
      maxX = Math.max(maxX, c.item.x + c.width);
      maxY = Math.max(maxY, c.item.y + c.height);
    }
    placements = captured.map(({ item, canvas, width, height }) => ({
      canvas,
      lx: item.x - minX + BOARD_PADDING,
      ly: item.y - minY + BOARD_PADDING,
      lw: width,
      lh: height,
    }));
    logicalW = maxX - minX + BOARD_PADDING * 2;
    logicalH = maxY - minY + BOARD_PADDING * 2;
  }

  let effectiveScale: number = requestedScale;
  let clamped = false;
  if (logicalW * effectiveScale > MAX_CANVAS_DIM || logicalH * effectiveScale > MAX_CANVAS_DIM) {
    const maxScaleX = MAX_CANVAS_DIM / Math.max(1, logicalW);
    const maxScaleY = MAX_CANVAS_DIM / Math.max(1, logicalH);
    effectiveScale = Math.max(1, Math.min(maxScaleX, maxScaleY));
    clamped = true;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = Math.max(1, Math.round(logicalW * effectiveScale));
  outCanvas.height = Math.max(1, Math.round(logicalH * effectiveScale));

  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize composite canvas context');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (!transparent) {
    ctx.fillStyle = STUDIO_BACKDROP;
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  }

  for (const p of placements) {
    const dx = Math.round(p.lx * effectiveScale);
    const dy = Math.round(p.ly * effectiveScale);
    const dw = Math.round(p.lw * effectiveScale);
    const dh = Math.round(p.lh * effectiveScale);
    ctx.drawImage(p.canvas, dx, dy, dw, dh);
  }

  return { canvas: outCanvas, clamped, scale: Math.round(effectiveScale * 100) / 100 };
}

export async function exportMultipleFramesCombinedPng(
  items: FrameExportItem[],
  layout: MultiExportLayout,
  filename: string,
  requestedScale: ExportScale = 3,
  transparent = false
): Promise<{ clamped: boolean; scale: number }> {
  const { canvas, clamped, scale } = await compositeFramesToCanvas(
    items,
    layout,
    requestedScale,
    transparent
  );
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  triggerDownload(dataUrl, filename);
  return { clamped, scale };
}

export async function copyMultipleFramesToClipboard(
  items: FrameExportItem[],
  layout: MultiExportLayout,
  requestedScale: ExportScale = 3,
  transparent = false
): Promise<{ ok: boolean; clamped: boolean; scale: number }> {
  const { canvas, clamped, scale } = await compositeFramesToCanvas(
    items,
    layout,
    requestedScale,
    transparent
  );
  const blob = await canvasToBlob(canvas);
  if (!blob) return { ok: false, clamped, scale };
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return { ok: true, clamped, scale };
  }
  return { ok: false, clamped, scale };
}

export async function exportSeparateFramesPng(
  items: FrameExportItem[],
  requestedScale: ExportScale = 3,
  transparent = false
): Promise<number> {
  let count = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const { canvas } = await captureElementToCanvas(item.element, {
      requestedScale,
      backgroundColor: transparent ? null : undefined,
    });
    const suffix = `-${requestedScale}x.png`;
    const cleanName = item.filename.replace(/-\dx\.png$/i, suffix);
    triggerDownload(canvas.toDataURL('image/png', 1.0), cleanName);
    count += 1;
    if (i < items.length - 1) {
      await new Promise((r) => window.setTimeout(r, 160));
    }
  }
  return count;
}

export function downloadDataUrl(url: string, filename: string): void {
  triggerDownload(url, filename);
}

/**
 * Renders a cropped PNG data URL (e.g. 400×400 Avatar or 1500×500 Banner)
 * applying the exact zoom and pan transforms configured in the Studio.
 */
export function renderCroppedAssetPng(
  src: string,
  targetWidth: number,
  targetHeight: number,
  zoom: number,
  panXPercent: number,
  panYPercent: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize canvas context'));
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Compute object-fit: cover base rectangle
      const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const boxRatio = targetWidth / Math.max(1, targetHeight);
      let drawW = targetWidth;
      let drawH = targetHeight;
      if (imgRatio > boxRatio) {
        drawH = targetHeight;
        drawW = drawH * imgRatio;
      } else {
        drawW = targetWidth;
        drawH = drawW / imgRatio;
      }

      const tx = (panXPercent / 100) * targetWidth;
      const ty = (panYPercent / 100) * targetHeight;

      ctx.fillStyle = STUDIO_BACKDROP;
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.save();
      ctx.translate(targetWidth / 2 + tx, targetHeight / 2 + ty);
      ctx.scale(zoom, zoom);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      resolve(canvas.toDataURL('image/png', 1.0));
    };
    img.onerror = () => reject(new Error('Failed to load image for crop export'));
    img.src = src;
  });
}

function assertPngBlob(blob: Blob | null): Blob {
  if (!blob) {
    throw new Error('Could not encode PNG blob');
  }
  return blob;
}

export function buildExportSlug(baseFilename: string, scale?: number): string {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '-',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
  ].join('');
  const clean = baseFilename.replace(/\.png$/i, '').replace(/-\dx$/i, '');
  const scaleTag = scale ? `-${scale}x` : '';
  return `${clean}${scaleTag}-${stamp}.png`;
}

export async function captureSingleFrameBlob(
  element: HTMLElement,
  requestedScale: ExportScale = 3,
  transparent = false
): Promise<{ blob: Blob; scale: number }> {
  const { canvas, scale } = await captureElementToCanvas(element, {
    requestedScale,
    backgroundColor: transparent ? null : undefined,
  });
  const blob = assertPngBlob(await canvasToBlob(canvas));
  return { blob, scale };
}

export async function captureMultipleFramesCombinedBlob(
  items: FrameExportItem[],
  layout: MultiExportLayout,
  requestedScale: ExportScale = 3,
  transparent = false
): Promise<{ blob: Blob; clamped: boolean; scale: number }> {
  const { canvas, clamped, scale } = await compositeFramesToCanvas(
    items,
    layout,
    requestedScale,
    transparent
  );
  const blob = assertPngBlob(await canvasToBlob(canvas));
  return { blob, clamped, scale };
}

export async function captureSeparateFrameBlobs(
  items: FrameExportItem[],
  requestedScale: ExportScale = 3,
  transparent = false
): Promise<{ blob: Blob; filename: string }[]> {
  const results: { blob: Blob; filename: string }[] = [];
  for (const item of items) {
    const { canvas } = await captureElementToCanvas(item.element, {
      requestedScale,
      backgroundColor: transparent ? null : undefined,
    });
    const blob = assertPngBlob(await canvasToBlob(canvas));
    results.push({
      blob,
      filename: buildExportSlug(item.filename, requestedScale),
    });
  }
  return results;
}

export function renderCroppedAssetBlob(
  src: string,
  targetWidth: number,
  targetHeight: number,
  zoom: number,
  panXPercent: number,
  panYPercent: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize canvas context'));
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const boxRatio = targetWidth / Math.max(1, targetHeight);
      let drawW = targetWidth;
      let drawH = targetHeight;
      if (imgRatio > boxRatio) {
        drawH = targetHeight;
        drawW = drawH * imgRatio;
      } else {
        drawW = targetWidth;
        drawH = drawW / imgRatio;
      }

      const tx = (panXPercent / 100) * targetWidth;
      const ty = (panYPercent / 100) * targetHeight;

      ctx.fillStyle = STUDIO_BACKDROP;
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.save();
      ctx.translate(targetWidth / 2 + tx, targetHeight / 2 + ty);
      ctx.scale(zoom, zoom);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode cropped PNG blob'));
      }, 'image/png', 1.0);
    };
    img.onerror = () => reject(new Error('Failed to load image for crop export'));
    img.src = src;
  });
}

