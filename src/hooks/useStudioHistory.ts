import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CompareBoardState,
  MediaAssetState,
  PostStudioState,
  ProfileIdentity,
  SampleContent,
  XTheme,
} from '../types';
import type { CanvasFrameId, Point } from '../components/canvas/canvasLayout';

export const MAX_HISTORY_DEPTH = 50;

export type TrackedPostState = Omit<PostStudioState, 'mobileScrollOffset'>;

export interface StudioDocument {
  media: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  postState: TrackedPostState;
  framePositions: Record<CanvasFrameId, Point>;
  frameThemeOverrides: Partial<Record<CanvasFrameId, XTheme>>;
  compareMode: 'A' | 'B';
  compareState: CompareBoardState;
}

export interface HistoryEntry<T> {
  state: T;
  label: string;
}

interface HistorySnapshot<T> {
  past: HistoryEntry<T>[];
  present: T;
  future: HistoryEntry<T>[];
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

/**
 * Collect any blob: object URLs referenced inside a document snapshot so we
 * never revoke a URL while it is still reachable from past, present, or future.
 */
function collectBlobUrls(doc: StudioDocument, out: Set<string>) {
  const push = (url: string | null | undefined) => {
    if (url && url.startsWith('blob:')) out.add(url);
  };
  push(doc.media.pfpUrl);
  push(doc.media.bannerUrl);
  push(doc.media.postImageUrl);
  push(doc.postState.singleMedia.url);
  push(doc.postState.article.coverUrl);
  push(doc.postState.linkCard.imageUrl);
  push(doc.postState.quotePost.avatarUrl);
  push(doc.postState.quotePost.imageUrl);
  for (const slide of doc.postState.carouselSlides) {
    push(slide.url);
  }
  for (const variant of doc.compareState.variants) {
    push(variant.overrides.avatarUrl);
    push(variant.overrides.bannerUrl);
    push(variant.overrides.articleCoverUrl);
    push(variant.overrides.linkImageUrl);
    if (variant.overrides.postMediaUrls) {
      for (const u of variant.overrides.postMediaUrls) {
        push(u);
      }
    }
  }
}

function revokeUnreferencedBlobUrls(
  removedEntries: HistoryEntry<StudioDocument>[],
  retained: HistorySnapshot<StudioDocument>
) {
  if (removedEntries.length === 0 || typeof URL === 'undefined' || !URL.revokeObjectURL) return;
  const candidateUrls = new Set<string>();
  for (const entry of removedEntries) {
    collectBlobUrls(entry.state, candidateUrls);
  }
  if (candidateUrls.size === 0) return;

  const liveUrls = new Set<string>();
  collectBlobUrls(retained.present, liveUrls);
  for (const e of retained.past) collectBlobUrls(e.state, liveUrls);
  for (const e of retained.future) collectBlobUrls(e.state, liveUrls);

  for (const url of candidateUrls) {
    if (!liveUrls.has(url)) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked object URLs
      }
    }
  }
}

function pushPastEntry(
  past: HistoryEntry<StudioDocument>[],
  entry: HistoryEntry<StudioDocument>
): { nextPast: HistoryEntry<StudioDocument>[]; evicted: HistoryEntry<StudioDocument>[] } {
  const combined = [...past, entry];
  if (combined.length <= MAX_HISTORY_DEPTH) {
    return { nextPast: combined, evicted: [] };
  }
  const overflow = combined.length - MAX_HISTORY_DEPTH;
  return {
    nextPast: combined.slice(overflow),
    evicted: combined.slice(0, overflow),
  };
}

export function useStudioHistory(initialDoc: StudioDocument) {
  const [history, setHistory] = useState<HistorySnapshot<StudioDocument>>(() => ({
    past: [],
    present: initialDoc,
    future: [],
  }));

  // Mirror latest snapshot synchronously so rapid/async handlers never read stale closures
  const historyRef = useRef<HistorySnapshot<StudioDocument>>(history);
  historyRef.current = history;

  const transactionRef = useRef<{
    baseState: StudioDocument;
    label: string;
  } | null>(null);

  const pendingDebounceRef = useRef<{
    baseState: StudioDocument;
    label: string;
    timer: number;
  } | null>(null);

  const applySnapshot = useCallback(
    (
      next: HistorySnapshot<StudioDocument>,
      removed: HistoryEntry<StudioDocument>[] = []
    ) => {
      historyRef.current = next;
      setHistory(next);
      if (removed.length > 0) {
        revokeUnreferencedBlobUrls(removed, next);
      }
    },
    []
  );

  /** Commit any active debounced typing burst immediately into one history entry. */
  const flushPending = useCallback(() => {
    const pending = pendingDebounceRef.current;
    if (!pending) return;
    window.clearTimeout(pending.timer);
    pendingDebounceRef.current = null;

    const current = historyRef.current;
    if (current.present === pending.baseState) return;

    const { nextPast, evicted } = pushPastEntry(current.past, {
      state: pending.baseState,
      label: pending.label,
    });
    const removed = [...evicted, ...current.future];
    applySnapshot(
      {
        past: nextPast,
        present: current.present,
        future: [],
      },
      removed
    );
  }, [applySnapshot]);

  // Clear pending timer on unmount
  useEffect(() => {
    return () => {
      if (pendingDebounceRef.current) {
        window.clearTimeout(pendingDebounceRef.current.timer);
        pendingDebounceRef.current = null;
      }
    };
  }, []);

  /** Record a discrete logical action immediately as 1 undo step. */
  const commit = useCallback(
    (label: string, updater: (prev: StudioDocument) => StudioDocument) => {
      flushPending();
      const current = historyRef.current;
      const nextPresent = updater(current.present);
      if (nextPresent === current.present) return;

      const { nextPast, evicted } = pushPastEntry(current.past, {
        state: current.present,
        label,
      });
      const removed = [...evicted, ...current.future];
      applySnapshot(
        {
          past: nextPast,
          present: nextPresent,
          future: [],
        },
        removed
      );
    },
    [applySnapshot, flushPending]
  );

  /** Replace present state silently (for IndexedDB hydration; never pollutes Undo stack). */
  const replacePresent = useCallback(
    (updater: (prev: StudioDocument) => StudioDocument) => {
      const current = historyRef.current;
      const nextPresent = updater(current.present);
      if (nextPresent === current.present) return;
      applySnapshot({
        ...current,
        present: nextPresent,
      });
    },
    [applySnapshot]
  );

  /**
   * Begin a continuous interaction (e.g. frame drag or zoom/pan slider).
   * Captures the pre-interaction snapshot without pushing to past until endTransaction.
   */
  const beginTransaction = useCallback(
    (label: string) => {
      flushPending();
      if (!transactionRef.current) {
        transactionRef.current = {
          baseState: historyRef.current.present,
          label,
        };
      }
    },
    [flushPending]
  );

  /** Update present live during an active drag/slider without pushing intermediate steps. */
  const previewTransaction = useCallback(
    (updater: (prev: StudioDocument) => StudioDocument, fallbackLabel?: string) => {
      if (!transactionRef.current && fallbackLabel) {
        flushPending();
        transactionRef.current = {
          baseState: historyRef.current.present,
          label: fallbackLabel,
        };
      }
      const current = historyRef.current;
      const nextPresent = updater(current.present);
      if (nextPresent === current.present) return;
      applySnapshot({
        ...current,
        present: nextPresent,
      });
    },
    [applySnapshot, flushPending]
  );

  /** Commit a completed drag/slider transaction as 1 step ONLY if state actually changed. */
  const endTransaction = useCallback(
    (isEqual?: (before: StudioDocument, after: StudioDocument) => boolean) => {
      const tx = transactionRef.current;
      if (!tx) return false;
      transactionRef.current = null;

      const current = historyRef.current;
      const unchanged =
        current.present === tx.baseState ||
        (isEqual ? isEqual(tx.baseState, current.present) : false);
      if (unchanged) {
        return false;
      }

      const { nextPast, evicted } = pushPastEntry(current.past, {
        state: tx.baseState,
        label: tx.label,
      });
      const removed = [...evicted, ...current.future];
      applySnapshot(
        {
          past: nextPast,
          present: current.present,
          future: [],
        },
        removed
      );
      return true;
    },
    [applySnapshot]
  );

  /** Group rapid typing bursts (~500ms window) into a single undo entry. */
  const recordDebounced = useCallback(
    (label: string, updater: (prev: StudioDocument) => StudioDocument, delayMs = 500) => {
      const pending = pendingDebounceRef.current;
      if (pending && pending.label !== label) {
        flushPending();
      }

      const current = historyRef.current;
      const baseState =
        pendingDebounceRef.current?.baseState ?? current.present;
      const nextPresent = updater(current.present);
      if (nextPresent === current.present) return;

      if (pendingDebounceRef.current) {
        window.clearTimeout(pendingDebounceRef.current.timer);
      }

      const timer = window.setTimeout(() => {
        flushPending();
      }, delayMs);

      pendingDebounceRef.current = {
        baseState,
        label,
        timer,
      };

      applySnapshot({
        ...current,
        present: nextPresent,
      });
    },
    [applySnapshot, flushPending]
  );

  const undo = useCallback((): { label: string } | null => {
    flushPending();
    if (transactionRef.current) {
      // Cancel active uncommitted drag cleanly before stepping back
      transactionRef.current = null;
    }
    const current = historyRef.current;
    if (current.past.length === 0) return null;

    const entry = current.past[current.past.length - 1];
    const nextPast = current.past.slice(0, -1);
    const nextFuture: HistoryEntry<StudioDocument>[] = [
      { state: current.present, label: entry.label },
      ...current.future,
    ];

    applySnapshot({
      past: nextPast,
      present: entry.state,
      future: nextFuture,
    });
    return { label: entry.label };
  }, [applySnapshot, flushPending]);

  const redo = useCallback((): { label: string } | null => {
    flushPending();
    if (transactionRef.current) {
      transactionRef.current = null;
    }
    const current = historyRef.current;
    if (current.future.length === 0) return null;

    const entry = current.future[0];
    const nextFuture = current.future.slice(1);
    const { nextPast, evicted } = pushPastEntry(current.past, {
      state: current.present,
      label: entry.label,
    });

    applySnapshot(
      {
        past: nextPast,
        present: entry.state,
        future: nextFuture,
      },
      evicted
    );
    return { label: entry.label };
  }, [applySnapshot, flushPending]);

  const canUndo = history.past.length > 0 || pendingDebounceRef.current !== null;
  const canRedo = history.future.length > 0;
  const undoLabel =
    pendingDebounceRef.current?.label ??
    history.past[history.past.length - 1]?.label ??
    null;
  const redoLabel = history.future[0]?.label ?? null;

  return {
    present: history.present,
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    pastCount: history.past.length,
    futureCount: history.future.length,
    commit,
    replacePresent,
    beginTransaction,
    previewTransaction,
    endTransaction,
    recordDebounced,
    flushPending,
    undo,
    redo,
  };
}
