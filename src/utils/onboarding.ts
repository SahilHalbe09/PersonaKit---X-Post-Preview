export const TUTORIAL_STORAGE_KEY = 'xstage_tutorial_v1';
export const MEDIA_HINT_DISMISSED_KEY = 'xstage_media_hint_dismissed_v1';
export const HAS_USED_MEDIA_KEY = 'xstage_has_used_media_v1';
export const HAS_INLINE_EDITED_KEY = 'xstage_has_inline_edited_v1';

export type TutorialStatus = 'completed' | 'skipped' | null;

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors (private browsing / quota)
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function getTutorialStatus(): TutorialStatus {
  const raw = readStorage(TUTORIAL_STORAGE_KEY);
  if (raw === 'completed' || raw === 'skipped') return raw;
  return null;
}

export function setTutorialStatus(status: 'completed' | 'skipped'): void {
  writeStorage(TUTORIAL_STORAGE_KEY, status);
}

export function hasUsedCustomMedia(): boolean {
  return readStorage(HAS_USED_MEDIA_KEY) === '1';
}

export function markCustomMediaUsed(): void {
  writeStorage(HAS_USED_MEDIA_KEY, '1');
}

export function isMediaHintDismissed(): boolean {
  return readStorage(MEDIA_HINT_DISMISSED_KEY) === '1';
}

export function dismissMediaHint(): void {
  writeStorage(MEDIA_HINT_DISMISSED_KEY, '1');
}

export function hasUsedInlineEdit(): boolean {
  return readStorage(HAS_INLINE_EDITED_KEY) === '1';
}

export function markInlineEditUsed(): void {
  writeStorage(HAS_INLINE_EDITED_KEY, '1');
}

export function resetAllOnboardingState(): void {
  removeStorage(TUTORIAL_STORAGE_KEY);
  removeStorage(MEDIA_HINT_DISMISSED_KEY);
  removeStorage(HAS_USED_MEDIA_KEY);
  removeStorage(HAS_INLINE_EDITED_KEY);
}
