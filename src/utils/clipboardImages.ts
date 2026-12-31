/**
 * Universal multi-source clipboard image extraction utility.
 * Supports ClipboardEvent (global paste) and navigator.clipboard.read() (explicit Paste buttons).
 * Handles binary image items, file lists, SVG markup, data:image URIs, and CORS-aware external URLs.
 */

export interface ExtractedClipboardImage {
  blob: Blob;
  url: string;
  name: string;
  width: number;
  height: number;
  mimeType: string;
}

export interface ClipboardExtractionResult {
  images: ExtractedClipboardImage[];
  warning?: string;
}

const SUPPORTED_IMAGE_MIME = /^image\/(png|jpe?g|webp|gif|avif|svg\+xml)$/i;

function isImageMime(mime: string): boolean {
  return mime.startsWith('image/') && (SUPPORTED_IMAGE_MIME.test(mime) || mime !== '');
}

function extFromMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  if (lower.includes('avif')) return 'avif';
  if (lower.includes('svg')) return 'svg';
  return 'png';
}

function isValidSvgMarkup(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith('<svg') && !trimmed.startsWith('<?xml')) return false;
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>/i.test(trimmed)) return false;
  return true;
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const match = /^data:(image\/[a-zA-Z0-9+.-]+)(;base64)?,(.*)$/s.exec(dataUrl.trim());
    if (!match) return null;
    const mime = match[1];
    const isBase64 = Boolean(match[2]);
    const payload = match[3];
    if (isBase64) {
      const binary = atob(payload);
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    }
    return new Blob([decodeURIComponent(payload)], { type: mime });
  } catch {
    return null;
  }
}

function extractImgSrcsFromHtml(html: string): string[] {
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return Array.from(doc.querySelectorAll('img'))
      .map((img) => img.getAttribute('src')?.trim() || '')
      .filter(Boolean);
  } catch {
    const regex = /<img[^>]+src=["']([^"']+)["']/gi;
    const srcs: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = regex.exec(html)) !== null) {
      if (m[1]) srcs.push(m[1]);
    }
    return srcs;
  }
}

export async function measureImageBlob(
  blob: Blob,
  fallbackName?: string
): Promise<ExtractedClipboardImage> {
  const mimeType = blob.type || 'image/png';
  const url = URL.createObjectURL(blob);
  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        width: img.naturalWidth || 800,
        height: img.naturalHeight || 800,
      });
    img.onerror = () => resolve({ width: 800, height: 800 });
    img.src = url;
  });

  const ext = extFromMime(mimeType);
  const name =
    fallbackName ||
    `pasted-${Date.now().toString(36).slice(-4)}.${ext}`;

  return {
    blob,
    url,
    name,
    width: dims.width,
    height: dims.height,
    mimeType,
  };
}

export function createImageBlobFromFile(file: File): Promise<ExtractedClipboardImage> {
  return measureImageBlob(file, file.name || `image.${extFromMime(file.type || 'image/png')}`);
}

async function resolveFallbackFromTextAndHtml(
  html: string | null,
  plainText: string | null
): Promise<{ blobs: { blob: Blob; name?: string }[]; warning?: string }> {
  const blobs: { blob: Blob; name?: string }[] = [];
  let warning: string | undefined;

  // 1. Raw SVG markup in text/plain (e.g. Figma "Copy as SVG")
  if (plainText && isValidSvgMarkup(plainText)) {
    const svgBlob = new Blob([plainText.trim()], { type: 'image/svg+xml' });
    blobs.push({ blob: svgBlob, name: `pasted-vector-${Date.now().toString(36).slice(-4)}.svg` });
    return { blobs };
  }

  // 2. HTML containing <img> tags (data URI or external https://)
  if (html) {
    const srcs = extractImgSrcsFromHtml(html);
    for (const src of srcs) {
      if (src.startsWith('data:image/')) {
        const converted = dataUrlToBlob(src);
        if (converted) {
          blobs.push({ blob: converted });
        }
      } else if (/^https?:\/\//i.test(src)) {
        try {
          const res = await fetch(src, { mode: 'cors' });
          if (!res.ok) {
            warning = 'Blocked by site CORS · Save & drop file';
            continue;
          }
          const fetchedBlob = await res.blob();
          if (fetchedBlob.type.startsWith('image/')) {
            blobs.push({ blob: fetchedBlob });
          }
        } catch {
          warning = 'Blocked by site CORS · Save & drop file';
        }
      }
    }
  }

  return { blobs, warning };
}

/**
 * Synchronous check so native text inputs never lose normal text paste behavior.
 */
export function clipboardEventHasImage(e: ClipboardEvent): boolean {
  const cd = e.clipboardData;
  if (!cd) return false;
  const items = Array.from(cd.items ?? []);
  if (items.some((item) => item.kind === 'file' && isImageMime(item.type))) {
    return true;
  }
  const files = Array.from(cd.files ?? []);
  if (files.some((file) => isImageMime(file.type))) {
    return true;
  }
  return false;
}

/**
 * Extracts one or more image Blobs from a window ClipboardEvent.
 */
export async function extractImagesFromClipboardEvent(
  e: ClipboardEvent
): Promise<ClipboardExtractionResult> {
  const cd = e.clipboardData;
  if (!cd) return { images: [] };

  const collected: { blob: Blob; name?: string }[] = [];

  // 1. Binary image items (supports multi-file paste)
  const items = Array.from(cd.items ?? []);
  for (const item of items) {
    if (item.kind === 'file' && isImageMime(item.type)) {
      const file = item.getAsFile();
      if (file) {
        collected.push({ blob: file, name: file.name || undefined });
      }
    }
  }

  // 2. Files fallback
  if (collected.length === 0) {
    const files = Array.from(cd.files ?? []);
    for (const file of files) {
      if (isImageMime(file.type)) {
        collected.push({ blob: file, name: file.name || undefined });
      }
    }
  }

  // 3. HTML & SVG fallback
  let warning: string | undefined;
  if (collected.length === 0) {
    const html = cd.getData('text/html') || null;
    const plain = cd.getData('text/plain') || null;
    const fb = await resolveFallbackFromTextAndHtml(html, plain);
    collected.push(...fb.blobs);
    warning = fb.warning;
  }

  if (collected.length === 0) {
    return { images: [], warning };
  }

  const images = await Promise.all(
    collected.map((entry, idx) =>
      measureImageBlob(
        entry.blob,
        entry.name || `pasted-${idx + 1}.${extFromMime(entry.blob.type || 'image/png')}`
      )
    )
  );

  return { images, warning };
}

/**
 * Reads image(s) directly from navigator.clipboard.read() for explicit UI Paste buttons.
 */
export async function readImagesFromSystemClipboard(): Promise<
  ClipboardExtractionResult & { permissionDenied?: boolean }
> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.read) {
    return {
      images: [],
      permissionDenied: true,
      warning: 'Press Ctrl+V / Cmd+V to paste',
    };
  }

  let clipItems: ClipboardItems;
  try {
    clipItems = await navigator.clipboard.read();
  } catch {
    return {
      images: [],
      permissionDenied: true,
      warning: 'Press Ctrl+V / Cmd+V to paste',
    };
  }

  const collected: { blob: Blob; name?: string }[] = [];
  let warning: string | undefined;

  for (const item of clipItems) {
    const imgTypes = item.types.filter((t) => isImageMime(t));
    if (imgTypes.length > 0) {
      // Prefer PNG/WebP/JPEG/SVG in clean order
      const bestType =
        imgTypes.find((t) => t === 'image/png') ||
        imgTypes.find((t) => t === 'image/webp') ||
        imgTypes.find((t) => t === 'image/jpeg') ||
        imgTypes.find((t) => t === 'image/svg+xml') ||
        imgTypes[0];
      try {
        const blob = await item.getType(bestType);
        collected.push({ blob });
      } catch {
        // Continue to next item
      }
      continue;
    }

    const html = item.types.includes('text/html')
      ? await (await item.getType('text/html')).text().catch(() => null)
      : null;
    const plain = item.types.includes('text/plain')
      ? await (await item.getType('text/plain')).text().catch(() => null)
      : null;
    if (html || plain) {
      const fb = await resolveFallbackFromTextAndHtml(html, plain);
      collected.push(...fb.blobs);
      if (fb.warning) warning = fb.warning;
    }
  }

  if (collected.length === 0) {
    return { images: [], warning: warning || 'No image found in clipboard' };
  }

  const images = await Promise.all(
    collected.map((entry, idx) =>
      measureImageBlob(
        entry.blob,
        entry.name || `pasted-${idx + 1}.${extFromMime(entry.blob.type || 'image/png')}`
      )
    )
  );

  return { images, warning };
}

/**
 * Natural aspect-ratio auto-route helper for single pasted images on main Studio sections.
 */
export function classifyAspectRoute(width: number, height: number): 'avatar' | 'banner' | 'post' {
  const ratio = width / Math.max(1, height);
  if (ratio >= 0.8 && ratio <= 1.25) return 'avatar';
  if (ratio >= 2.2 && ratio <= 3.8) return 'banner';
  return 'post';
}
