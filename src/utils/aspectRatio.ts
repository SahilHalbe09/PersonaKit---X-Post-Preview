export interface CropCheckResult {
  cropped: boolean;
  axis: 'none' | 'sides' | 'top-bottom';
  clampedRatio: number;
  cropPercent: number;
  label: string;
  detail: string;
}

export interface SlideCropDiagnostics {
  ratio: number;
  ratioLabel: string;
  mobile: CropCheckResult;
  desktop: CropCheckResult;
  single: CropCheckResult;
}

const KNOWN_RATIOS: Array<{ value: number; label: string }> = [
  { value: 1, label: '1:1' },
  { value: 4 / 5, label: '4:5' },
  { value: 3 / 4, label: '3:4' },
  { value: 2 / 3, label: '2:3' },
  { value: 9 / 16, label: '9:16' },
  { value: 20 / 17, label: '20:17' },
  { value: 4 / 3, label: '4:3' },
  { value: 3 / 2, label: '3:2' },
  { value: 16 / 9, label: '16:9' },
  { value: 1.91, label: '1.91:1' },
  { value: 2, label: '2:1' },
  { value: 5 / 2, label: '5:2' },
  { value: 3, label: '3:1' },
];

export function formatAspectRatio(width: number, height: number): string {
  if (!width || !height) return '1:1';
  const ratio = width / height;
  for (const known of KNOWN_RATIOS) {
    if (Math.abs(ratio - known.value) <= 0.03) {
      return known.label;
    }
  }
  return `${ratio.toFixed(2)}:1`;
}

function evaluateRange(
  ratio: number,
  minRatio: number,
  maxRatio: number,
  surface: string
): CropCheckResult {
  const tolerance = 0.015;
  if (ratio > maxRatio + tolerance) {
    const cropPercent = Math.round((1 - maxRatio / ratio) * 100);
    return {
      cropped: true,
      axis: 'sides',
      clampedRatio: maxRatio,
      cropPercent,
      label: 'Sides cropped',
      detail: `${cropPercent}% trimmed on left/right in ${surface}`,
    };
  }
  if (ratio < minRatio - tolerance) {
    const cropPercent = Math.round((1 - ratio / minRatio) * 100);
    return {
      cropped: true,
      axis: 'top-bottom',
      clampedRatio: minRatio,
      cropPercent,
      label: 'Top/bottom cropped',
      detail: `${cropPercent}% trimmed on top/bottom in ${surface}`,
    };
  }
  return {
    cropped: false,
    axis: 'none',
    clampedRatio: ratio,
    cropPercent: 0,
    label: 'Uncropped',
    detail: `Fits cleanly in ${surface}`,
  };
}

/**
 * Simulates X's real 2026 carousel & single-media crop bounds:
 * - Mobile (iOS) carousel: 4:5 (0.80) to 20:17 (1.18) uncropped
 * - Desktop Web carousel: 3:4 (0.75) to 4:3 (1.33) uncropped
 * - Single media feed frame: 3:4 (0.75) to 2:1 (2.00) uncropped
 */
export function getSlideCropDiagnostics(width: number, height: number): SlideCropDiagnostics {
  const safeW = Math.max(1, width || 1);
  const safeH = Math.max(1, height || 1);
  const ratio = safeW / safeH;
  return {
    ratio,
    ratioLabel: formatAspectRatio(safeW, safeH),
    mobile: evaluateRange(ratio, 0.8, 20 / 17, 'Mobile carousel'),
    desktop: evaluateRange(ratio, 0.75, 4 / 3, 'Desktop carousel'),
    single: evaluateRange(ratio, 0.75, 2.0, 'Single post'),
  };
}

/**
 * Determines whether X truncates post text behind the inline blue "Show more" link.
 * X typically folds after ~280 characters or ~5+ line breaks in the main timeline.
 */
export function getPostFoldCutoff(text: string, isLongMode: boolean): {
  shouldFold: boolean;
  previewText: string;
  charCount: number;
  lineBreakCount: number;
} {
  const charCount = text.length;
  const lines = text.split('\n');
  const lineBreakCount = Math.max(0, lines.length - 1);

  if (!isLongMode && charCount <= 280 && lineBreakCount < 5) {
    return { shouldFold: false, previewText: text, charCount, lineBreakCount };
  }

  const exceedsChars = charCount > 280;
  const exceedsLines = lineBreakCount >= 5;
  if (!exceedsChars && !exceedsLines) {
    return { shouldFold: false, previewText: text, charCount, lineBreakCount };
  }

  // Cut cleanly at the 5th line if line breaks trigger the fold early
  let candidate = text;
  if (exceedsLines) {
    const firstFive = lines.slice(0, 5).join('\n');
    if (firstFive.length < candidate.length) {
      candidate = firstFive;
    }
  }
  if (candidate.length > 268) {
    const slice = candidate.slice(0, 268);
    const lastSpace = slice.lastIndexOf(' ');
    candidate = lastSpace > 180 ? slice.slice(0, lastSpace) : slice;
  }

  return {
    shouldFold: true,
    previewText: candidate.replace(/[\s,;:–—-]+$/, ''),
    charCount,
    lineBreakCount,
  };
}
