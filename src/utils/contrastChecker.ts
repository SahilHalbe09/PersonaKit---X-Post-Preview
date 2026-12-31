export interface ContrastResult {
  ratio: number;
  status: 'high' | 'medium' | 'low';
  label: string;
}

export interface EdgeDiagnostics {
  light: ContrastResult;
  dim: ContrastResult;
  dark: ContrastResult;
  edgeHex: string;
  edgeLuminance: number;
  analyzed: boolean;
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

function contrastRatio(lum1: number, lum2: number): number {
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function classify(ratio: number): ContrastResult {
  if (ratio >= 1.5) {
    return { ratio, status: 'high', label: 'High Contrast' };
  }
  if (ratio >= 1.22) {
    return { ratio, status: 'medium', label: 'Borderline' };
  }
  return { ratio, status: 'low', label: 'Low Edge Contrast' };
}

const DEFAULT_RESULT: EdgeDiagnostics = {
  light: { ratio: 1.1, status: 'low', label: 'Pending' },
  dim: { ratio: 1.1, status: 'low', label: 'Pending' },
  dark: { ratio: 1.1, status: 'low', label: 'Pending' },
  edgeHex: '#F4F4F1',
  edgeLuminance: 0.9,
  analyzed: false,
};

/**
 * Samples the outer circular edge ring of the avatar using an offscreen HTML5 Canvas
 * to detect whether the border visually blends into Light (#FFFFFF), Dim (#15202B), or Lights Out (#000000).
 */
export async function analyzeAvatarEdgeContrast(
  imageUrl: string,
  transform?: { zoom: number; panX: number; panY: number }
): Promise<EdgeDiagnostics> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = imageUrl;
    });

    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return DEFAULT_RESULT;

    // Cover-fit image into square canvas applying optional zoom & pan transform
    const scale = Math.max(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
    const drawW = (img.naturalWidth || size) * scale;
    const drawH = (img.naturalHeight || size) * scale;
    const zoom = transform?.zoom ?? 1;
    const tx = ((transform?.panX ?? 0) / 100) * size;
    const ty = ((transform?.panY ?? 0) / 100) * size;
    ctx.save();
    ctx.translate(size / 2 + tx, size / 2 + ty);
    ctx.scale(zoom, zoom);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    const data = ctx.getImageData(0, 0, size, size).data;
    const cx = size / 2;
    const cy = size / 2;
    const innerR = size * 0.41;
    const outerR = size * 0.485;

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let lumSum = 0;
    let count = 0;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist >= innerR && dist <= outerR) {
          const i = (y * size + x) * 4;
          const a = data[i + 3];
          if (a < 24) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          rSum += r;
          gSum += g;
          bSum += b;
          lumSum += relativeLuminance(r, g, b);
          count++;
        }
      }
    }

    if (count === 0) return DEFAULT_RESULT;

    const avgR = rSum / count;
    const avgG = gSum / count;
    const avgB = bSum / count;
    const edgeLum = lumSum / count;

    const lightLum = relativeLuminance(255, 255, 255); // #FFFFFF
    const dimLum = relativeLuminance(21, 32, 43); // #15202B
    const darkLum = relativeLuminance(0, 0, 0); // #000000

    return {
      light: classify(contrastRatio(edgeLum, lightLum)),
      dim: classify(contrastRatio(edgeLum, dimLum)),
      dark: classify(contrastRatio(edgeLum, darkLum)),
      edgeHex: rgbToHex(avgR, avgG, avgB),
      edgeLuminance: edgeLum,
      analyzed: true,
    };
  } catch {
    return DEFAULT_RESULT;
  }
}
