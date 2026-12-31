import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

export interface AnchoredPortalMenuProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  align?: 'start' | 'end';
  side?: 'bottom' | 'top';
  offset?: number;
  zIndexClass?: string;
  className?: string;
  role?: string;
  ariaLabel?: string;
  ignoreRefs?: RefObject<HTMLElement | null>[];
  children: ReactNode;
}

const VIEWPORT_PAD = 8;

export function AnchoredPortalMenu({
  open,
  anchorRef,
  onClose,
  align = 'end',
  side = 'bottom',
  offset = 8,
  zIndexClass = 'z-[115]',
  className = '',
  role = 'menu',
  ariaLabel,
  ignoreRefs,
  children,
}: AnchoredPortalMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [coords, setCoords] = useState<{ left: number; top: number; ready: boolean }>({
    left: -9999,
    top: -9999,
    ready: false,
  });

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    const menu = menuRef.current;
    if (!anchor || !menu) return;

    const aRect = anchor.getBoundingClientRect();
    const mWidth = menu.offsetWidth;
    const mHeight = menu.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = align === 'end' ? aRect.right - mWidth : aRect.left;
    if (left + mWidth > vw - VIEWPORT_PAD) {
      left = Math.max(VIEWPORT_PAD, vw - VIEWPORT_PAD - mWidth);
    }
    if (left < VIEWPORT_PAD) {
      left = VIEWPORT_PAD;
    }

    let top = side === 'bottom' ? aRect.bottom + offset : aRect.top - mHeight - offset;

    if (side === 'bottom' && top + mHeight > vh - VIEWPORT_PAD) {
      const aboveTop = aRect.top - mHeight - offset;
      if (aboveTop >= VIEWPORT_PAD || aRect.top > vh - aRect.bottom) {
        top = Math.max(VIEWPORT_PAD, aboveTop);
      } else {
        top = Math.max(VIEWPORT_PAD, vh - VIEWPORT_PAD - mHeight);
      }
    } else if (side === 'top' && top < VIEWPORT_PAD) {
      const belowTop = aRect.bottom + offset;
      if (belowTop + mHeight <= vh - VIEWPORT_PAD || vh - aRect.bottom > aRect.top) {
        top = Math.min(vh - VIEWPORT_PAD - mHeight, belowTop);
        top = Math.max(VIEWPORT_PAD, top);
      } else {
        top = VIEWPORT_PAD;
      }
    }

    setCoords({ left: Math.round(left), top: Math.round(top), ready: true });
  }, [align, anchorRef, offset, side]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords((prev) => (prev.ready ? { left: -9999, top: -9999, ready: false } : prev));
      return;
    }
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    const menu = menuRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined' && menu
        ? new ResizeObserver(() => updatePosition())
        : null;
    if (ro && menu) ro.observe(menu);

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      if (ignoreRefs?.some((r) => r.current?.contains(target))) return;
      onCloseRef.current();
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener('mousedown', handleDown, true);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('mousedown', handleDown, true);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [anchorRef, ignoreRefs, open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={menuRef}
      role={role}
      aria-label={ariaLabel}
      data-export-ignore="true"
      data-canvas-hud="true"
      data-portal-menu="true"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        left: coords.left,
        top: coords.top,
        visibility: coords.ready ? 'visible' : 'hidden',
      }}
      className={`fixed ${zIndexClass} ${className}`}
    >
      {children}
    </div>,
    document.body
  );
}
