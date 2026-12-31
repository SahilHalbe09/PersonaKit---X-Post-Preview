export type ShortcutCategory =
  | 'Tools'
  | 'Navigation'
  | 'View'
  | 'Panels'
  | 'Compare'
  | 'History'
  | 'Selection'
  | 'Export';

export interface ShortcutBinding {
  key: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
  code?: string;
}

export interface StudioCommandMeta {
  id: string;
  label: string;
  category: ShortcutCategory;
  aliases?: string[];
  bindings?: ShortcutBinding[];
  displayKeys?: string[];
  showInPopover?: boolean;
  allowWhileTyping?: boolean;
  preventDefault?: boolean;
}

export interface StudioCommand extends StudioCommandMeta {
  status?: string;
  disabled?: boolean;
  run: () => void;
}

export const CATEGORY_ORDER: ShortcutCategory[] = [
  'Tools',
  'Navigation',
  'View',
  'Panels',
  'Compare',
  'History',
  'Selection',
  'Export',
];

const RECENT_STORAGE_KEY = 'xstage_recent_commands_v1';

export function loadRecentCommandIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string').slice(0, 3);
  } catch {
    return [];
  }
}

export function recordRecentCommandId(id: string): string[] {
  const prev = loadRecentCommandIds();
  const next = [id, ...prev.filter((item) => item !== id)].slice(0, 3);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

function normalizeDisplayKey(key: string): string {
  const lower = key.toLowerCase();
  if (lower === 'escape') return 'Esc';
  if (lower === ' ') return 'Space';
  if (lower === 'arrowup') return '↑';
  if (lower === 'arrowdown') return '↓';
  if (lower === 'enter') return '↵';
  if (key.length === 1) return key.toUpperCase();
  return key;
}

export function formatBindingParts(binding: ShortcutBinding, isMac: boolean): string[] {
  const parts: string[] = [];
  if (binding.mod) parts.push(isMac ? '⌘' : 'Ctrl');
  if (binding.alt) parts.push(isMac ? '⌥' : 'Alt');
  if (binding.shift) parts.push(isMac ? '⇧' : 'Shift');
  parts.push(normalizeDisplayKey(binding.key));
  return parts;
}

export function formatBindingCompact(binding: ShortcutBinding, isMac: boolean): string {
  const parts = formatBindingParts(binding, isMac);
  if (isMac) {
    return parts.join('');
  }
  return parts.join(' ');
}

export function getCommandDisplayParts(
  cmd: Pick<StudioCommandMeta, 'bindings' | 'displayKeys'>,
  isMac: boolean
): string[] | null {
  if (cmd.displayKeys && cmd.displayKeys.length > 0) {
    return cmd.displayKeys;
  }
  if (cmd.bindings && cmd.bindings.length > 0) {
    return formatBindingParts(cmd.bindings[0], isMac);
  }
  return null;
}

export function getCommandTooltip(
  label: string,
  cmd: Pick<StudioCommandMeta, 'bindings' | 'displayKeys'> | undefined,
  isMac: boolean
): string {
  if (!cmd) return label;
  if (cmd.bindings && cmd.bindings.length > 0) {
    return `${label} (${formatBindingCompact(cmd.bindings[0], isMac)})`;
  }
  if (cmd.displayKeys && cmd.displayKeys.length > 0) {
    return `${label} (${cmd.displayKeys.join(' ')})`;
  }
  return label;
}

// Map Shift+Digit symbols on US layouts back to their digit so Shift+1 / Shift+2 match reliably
const SHIFT_DIGIT_MAP: Record<string, string> = {
  '!': '1',
  '@': '2',
  '#': '3',
  '$': '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
};

export function matchesBinding(
  e: KeyboardEvent,
  binding: ShortcutBinding,
  _isMac: boolean
): boolean {
  const wantsMod = Boolean(binding.mod);
  const hasMod = e.metaKey || e.ctrlKey;
  if (wantsMod !== hasMod) return false;

  const wantsAlt = Boolean(binding.alt);
  if (wantsAlt !== e.altKey) return false;

  const wantsShift = Boolean(binding.shift);
  // Some punctuation keys like "?" naturally carry shiftKey=true on US keyboards
  if (binding.key !== '?' && binding.key !== '+' && binding.key !== '_') {
    if (wantsShift !== e.shiftKey) return false;
  }

  if (binding.code && e.code === binding.code) {
    return true;
  }

  const eventKeyLower = e.key.toLowerCase();
  const targetKeyLower = binding.key.toLowerCase();
  if (eventKeyLower === targetKeyLower) return true;

  // Handle Alt+1..3 on macOS where Option produces symbols like ¡, ™, £
  if (wantsAlt && /^[0-9]$/.test(targetKeyLower) && e.code === `Digit${targetKeyLower}`) {
    return true;
  }

  // Handle Shift+Digit symbols like !, @, )
  if (wantsShift && SHIFT_DIGIT_MAP[e.key] === targetKeyLower) {
    return true;
  }

  // Handle Shift+letter / Cmd+Shift+letter reliably via e.code when available
  if (
    targetKeyLower.length === 1 &&
    /^[a-z]$/.test(targetKeyLower) &&
    e.code === `Key${targetKeyLower.toUpperCase()}`
  ) {
    return true;
  }

  return false;
}

/**
 * Lightweight fuzzy + alias scorer for Command Palette filtering.
 * Returns 0 when there is no match; higher numbers indicate stronger relevance.
 */
export function fuzzyScoreCommand(cmd: StudioCommand, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 1;

  const label = cmd.label.toLowerCase();
  const category = cmd.category.toLowerCase();
  const aliases = (cmd.aliases ?? []).map((a) => a.toLowerCase());
  const haystack = [label, category, ...aliases];

  // Exact prefix on label
  if (label.startsWith(q)) return 120 - Math.min(20, label.length - q.length);
  // Word-start match on label
  if (label.includes(` ${q}`)) return 100;
  // Substring match on label
  if (label.includes(q)) return 85;
  // Exact or prefix alias match
  if (aliases.some((a) => a === q)) return 95;
  if (aliases.some((a) => a.startsWith(q))) return 80;
  if (aliases.some((a) => a.includes(q))) return 65;
  // Category match
  if (category.includes(q)) return 45;

  // Ordered token match across combined text
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const joined = haystack.join(' ');
    if (tokens.every((t) => joined.includes(t))) {
      return 60;
    }
  }

  // Subsequence fuzzy match against label + aliases
  for (const text of [label, ...aliases]) {
    let qi = 0;
    let consecutive = 0;
    let maxConsecutive = 0;
    for (let i = 0; i < text.length && qi < q.length; i++) {
      if (text[i] === q[qi]) {
        qi++;
        consecutive++;
        if (consecutive > maxConsecutive) maxConsecutive = consecutive;
      } else {
        consecutive = 0;
      }
    }
    if (qi === q.length) {
      return 20 + maxConsecutive * 6;
    }
  }

  return 0;
}
