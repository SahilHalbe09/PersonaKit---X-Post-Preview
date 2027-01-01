import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Search } from 'lucide-react';
import {
  CATEGORY_ORDER,
  fuzzyScoreCommand,
  getCommandDisplayParts,
  type ShortcutCategory,
  type StudioCommand,
} from '../../utils/shortcuts';

interface CommandPaletteProps {
  open: boolean;
  commands: StudioCommand[];
  recentIds: string[];
  isMac: boolean;
  onClose: () => void;
  onExecute: (command: StudioCommand) => void;
}

interface RenderItem {
  key: string;
  section: string;
  command: StudioCommand;
}

function KeyCapBadge({ parts }: { parts: string[] }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5">
      {parts.map((part, i) => (
        <kbd
          key={`${part}-${i}`}
          className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-[5px] border border-[var(--xs-border)] bg-[var(--xs-kbd-bg)] px-1.5 font-mono text-[10px] font-medium tabular-nums leading-none text-[var(--xs-text-secondary)]"
        >
          {part}
        </kbd>
      ))}
    </span>
  );
}

export function CommandPalette({
  open,
  commands,
  recentIds,
  isMac,
  onClose,
  onExecute,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const pointerMovedRef = useRef(false);

  // Reset search query and focus input on open
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    pointerMovedRef.current = false;
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  const { groups, flatItems } = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      const grouped: { title: string; isRecent?: boolean; items: RenderItem[] }[] = [];
      const flat: RenderItem[] = [];

      // Recent group (up to last 3 executed commands)
      const recentCmds = recentIds
        .map((id) => commands.find((c) => c.id === id))
        .filter((c): c is StudioCommand => Boolean(c));
      if (recentCmds.length > 0) {
        const items = recentCmds.map((command) => ({
          key: `recent:${command.id}`,
          section: 'Recent',
          command,
        }));
        grouped.push({ title: 'Recent', isRecent: true, items });
        flat.push(...items);
      }

      // Grouped by category in stable order
      for (const category of CATEGORY_ORDER as ShortcutCategory[]) {
        const catCmds = commands.filter((c) => c.category === category);
        if (catCmds.length === 0) continue;
        const items = catCmds.map((command) => ({
          key: `${category}:${command.id}`,
          section: category,
          command,
        }));
        grouped.push({ title: category, items });
        flat.push(...items);
      }
      return { groups: grouped, flatItems: flat };
    }

    // Fuzzy-ranked matches
    const scored = commands
      .map((command) => ({ command, score: fuzzyScoreCommand(command, trimmed) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.command.label.localeCompare(b.command.label));

    const items: RenderItem[] = scored.map(({ command }) => ({
      key: `search:${command.id}`,
      section: command.category,
      command,
    }));

    return {
      groups: items.length > 0 ? [{ title: 'Results', items }] : [],
      flatItems: items,
    };
  }, [commands, query, recentIds]);

  // Keep activeIndex in bounds whenever list changes
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Auto-scroll highlighted row into view
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-palette-index="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const runItem = (item: RenderItem | undefined) => {
    if (!item || item.command.disabled) return;
    // Close palette BEFORE running actions so focus shifts and popovers open cleanly
    onClose();
    onExecute(item.command);
  };

  let runningIndex = 0;

  return (
    <div
      data-export-ignore="true"
      data-canvas-hud="true"
      className="fixed inset-0 z-[160] flex items-start justify-center px-4 pt-[12vh] backdrop-blur-[2px]"
      style={{ backgroundColor: 'var(--xs-scrim)' }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        style={{ boxShadow: 'var(--xs-shadow-popover)' }}
        className="flex w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-[var(--xs-border)] bg-[var(--xs-popover-bg)] backdrop-blur-xl"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onClose();
            return;
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            pointerMovedRef.current = false;
            const len = flatItems.length;
            if (len > 0) {
              const delta = e.key === 'ArrowDown' ? 1 : -1;
              setActiveIndex((prev) => {
                for (let step = 1; step <= len; step++) {
                  const candidate = (prev + delta * step + len * 2) % len;
                  if (!flatItems[candidate]?.command.disabled) return candidate;
                }
                return prev;
              });
            }
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            runItem(flatItems[activeIndex]);
          }
        }}
      >
        {/* Search header */}
        <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-[var(--xs-border)] px-3.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--xs-text-muted)]" strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command..."
            aria-label="Search commands"
            spellCheck={false}
            autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent text-[14px] font-normal text-[var(--xs-text)] placeholder-[var(--xs-text-muted)] outline-none"
          />
          <kbd className="inline-flex h-5 shrink-0 items-center justify-center rounded-[5px] border border-[var(--xs-border)] bg-[var(--xs-kbd-bg)] px-1.5 font-mono text-[10px] font-medium tabular-nums text-[var(--xs-text-muted)]">
            Esc
          </kbd>
        </div>

        {/* Scrollable grouped actions */}
        <div
          ref={listRef}
          className="xs-scroll max-h-[min(420px,56vh)] overflow-y-auto overscroll-contain p-1.5"
          onPointerMove={() => {
            pointerMovedRef.current = true;
          }}
        >
          {flatItems.length === 0 ? (
            <div className="flex h-24 items-center justify-center text-[13px] text-[var(--xs-text-muted)]">
              No matching commands
            </div>
          ) : (
            groups.map((group, gIdx) => (
              <div key={group.title} className={gIdx > 0 ? 'mt-2' : ''}>
                <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[var(--xs-text-muted)]">
                  {group.isRecent && (
                    <Clock className="h-3 w-3 text-[var(--xs-text-muted)]" strokeWidth={1.5} />
                  )}
                  <span>{group.title}</span>
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const idx = runningIndex++;
                    const isActive = idx === activeIndex;
                    const parts = getCommandDisplayParts(item.command, isMac);
                    const isSearchMode = Boolean(query.trim());

                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-palette-index={idx}
                        disabled={item.command.disabled}
                        onPointerEnter={() => {
                          if (pointerMovedRef.current) {
                            setActiveIndex(idx);
                          }
                        }}
                        onClick={() => runItem(item)}
                        className={`flex h-9 w-full items-center justify-between gap-3 rounded-[9px] px-2.5 text-left transition-colors ${
                          isActive
                            ? 'bg-[var(--xs-active)] text-[var(--xs-text)]'
                            : 'text-[var(--xs-text-body)] hover:bg-[var(--xs-hover)]'
                        } ${item.command.disabled ? 'cursor-not-allowed opacity-40' : ''}`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-[13px] font-medium">
                            {item.command.label}
                          </span>
                          {isSearchMode && (
                            <span className="shrink-0 text-[11px] font-normal text-[var(--xs-text-muted)]">
                              {item.command.category}
                            </span>
                          )}
                          {item.command.status && (
                            <span className="inline-flex h-[18px] shrink-0 items-center rounded-[5px] border border-[var(--xs-border)] bg-[var(--xs-kbd-bg)] px-1.5 font-mono text-[10px] font-medium tabular-nums text-[var(--xs-text-secondary)]">
                              {item.command.status}
                            </span>
                          )}
                        </div>
                        {parts && <KeyCapBadge parts={parts} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex h-8 shrink-0 items-center justify-between border-t border-[var(--xs-border)] bg-[var(--xs-surface-sunken)]/80 px-3.5 text-[11px] font-normal text-[var(--xs-text-muted)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="font-mono text-[10px] tabular-nums text-[var(--xs-text-secondary)]">↑↓</kbd>
              <span>Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="font-mono text-[10px] tabular-nums text-[var(--xs-text-secondary)]">↵</kbd>
              <span>Run</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="font-mono text-[10px] tabular-nums text-[var(--xs-text-secondary)]">Esc</kbd>
              <span>Close</span>
            </span>
          </div>
          <span className="font-mono text-[10px] tabular-nums text-[var(--xs-text-muted)]">
            {flatItems.length}
          </span>
        </div>
      </div>
    </div>
  );
}
