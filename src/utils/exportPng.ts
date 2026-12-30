import { toBlob, toPng } from 'html-to-image';

/**
 * Exports an element at authentic unscaled 1:1 × pixelRatio resolution,
 * even when the element sits inside a zoomed-out infinite canvas container.
 */
export async function exportElementToPng(
  element: HTMLElement,
  filename: string,
  backgroundColor = '#09090B',
  pixelRatio = 2
): Promise<void> {
  const w = Math.max(1, Math.round(element.offsetWidth || element.scrollWidth));
  const h = Math.max(1, Math.round(element.offsetHeight || element.scrollHeight));

  const dataUrl = await toPng(element, {
    pixelRatio,
    backgroundColor,
    cacheBust: true,
    width: w,
    height: h,
    style: {
      transform: 'none',
      transformOrigin: 'top left',
      margin: '0',
    },
  });

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function copyElementToClipboard(
  element: HTMLElement,
  backgroundColor = '#09090B',
  pixelRatio = 2
): Promise<boolean> {
  const w = Math.max(1, Math.round(element.offsetWidth || element.scrollWidth));
  const h = Math.max(1, Math.round(element.offsetHeight || element.scrollHeight));

  const blob = await toBlob(element, {
    pixelRatio,
    backgroundColor,
    cacheBust: true,
    width: w,
    height: h,
    style: {
      transform: 'none',
      transformOrigin: 'top left',
      margin: '0',
    },
  });
  if (!blob) return false;
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  }
  return false;
}

export function downloadDataUrl(url: string, filename: string): void {
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  link.remove();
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

      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.save();
      ctx.translate(targetWidth / 2 + tx, targetHeight / 2 + ty);
      ctx.scale(zoom, zoom);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Failed to load image for crop export'));
    img.src = src;
  });
}
