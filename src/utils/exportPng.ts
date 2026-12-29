import { toBlob, toPng } from 'html-to-image';

export async function exportElementToPng(
  element: HTMLElement,
  filename: string,
  backgroundColor = '#09090B',
  pixelRatio = 2
): Promise<void> {
  const dataUrl = await toPng(element, {
    pixelRatio,
    backgroundColor,
    cacheBust: true,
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
  const blob = await toBlob(element, {
    pixelRatio,
    backgroundColor,
    cacheBust: true,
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
