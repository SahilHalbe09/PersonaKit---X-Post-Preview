import { useEffect, useRef, useState, type ReactNode } from 'react';

interface ScaledDesktopFrameProps {
  /** Intrinsic desktop layout width in pixels (default 600px for X timeline/profile). */
  targetWidth?: number;
  /** Disable dynamic downscaling (e.g. when user picks an explicit zoom percentage). */
  disableScale?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Renders a true fixed-width desktop mockup (e.g. 600px) and proportionally
 * scales it down on narrower viewports so overlapping avatars, tabs, safe zones,
 * and media crop bounds keep their exact desktop proportions on mobile.
 */
export function ScaledDesktopFrame({
  targetWidth = 600,
  disableScale = false,
  className = '',
  children,
}: ScaledDesktopFrameProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState<number | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const measure = () => {
      const avail = outer.clientWidth;
      if (avail <= 0) return;
      const nextScale = disableScale ? 1 : Math.min(1, avail / targetWidth);
      setScale(nextScale);
      setContentHeight(inner.offsetHeight);
    };

    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    ro.observe(inner);

    return () => ro.disconnect();
  }, [targetWidth, disableScale]);

  const isScaled = !disableScale && scale < 0.999;

  return (
    <div
      ref={outerRef}
      className={`mx-auto w-full ${className}`}
      style={{
        maxWidth: disableScale ? undefined : `${targetWidth}px`,
        height: isScaled && contentHeight ? `${Math.ceil(contentHeight * scale)}px` : undefined,
        overflow: isScaled ? 'hidden' : undefined,
      }}
    >
      <div
        ref={innerRef}
        style={
          isScaled
            ? {
                width: `${targetWidth}px`,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
              }
            : {
                width: disableScale ? `${targetWidth}px` : '100%',
                maxWidth: `${targetWidth}px`,
                margin: '0 auto',
              }
        }
      >
        {children}
      </div>
    </div>
  );
}
