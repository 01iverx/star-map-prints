import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const MIN = 1;
const MAX = 4;
const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

interface Props {
  /** Height / width of the poster. */
  ratio: number;
  label: string;
  closeLabel: string;
  hint: string;
  onClose: () => void;
  children: ReactNode;
}

/** Full-screen viewer. Opens fitted to the window; zoom with the slider, buttons or mouse wheel. */
export function Lightbox({ ratio, label, closeLabel, hint, onClose, children }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [scale, setScale] = useState(1);
  // Point (0..1 of content) to keep under the given screen position after a zoom.
  const anchor = useRef<{ fx: number; fy: number; sx: number; sy: number } | null>(null);

  const pad = 48;
  const fitW = Math.max(200, Math.min(view.w - 2 * pad - 72, (view.h - 2 * pad) / ratio));
  const w = fitW * scale;
  const h = w * ratio;

  useEffect(() => {
    const onResize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=') zoomBy(1.25);
      if (e.key === '-') zoomBy(0.8);
      if (e.key === '0') zoomTo(1);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);

  const zoomTo = useCallback((next: number, sx?: number, sy?: number) => {
    const el = scroller.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = sx ?? rect.width / 2;
    const py = sy ?? rect.height / 2;
    const content = el.firstElementChild as HTMLElement;
    anchor.current = {
      fx: (el.scrollLeft + px - content.offsetLeft) / content.offsetWidth,
      fy: (el.scrollTop + py - content.offsetTop) / content.offsetHeight,
      sx: px,
      sy: py,
    };
    setScale(clamp(next));
  }, []);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const zoomBy = useCallback((k: number, sx?: number, sy?: number) => zoomTo(scaleRef.current * k, sx, sy), [zoomTo]);

  // Keep the anchored point in place once the new size is laid out.
  useLayoutEffect(() => {
    const el = scroller.current;
    const a = anchor.current;
    if (!el || !a) return;
    const content = el.firstElementChild as HTMLElement;
    el.scrollLeft = content.offsetLeft + a.fx * content.offsetWidth - a.sx;
    el.scrollTop = content.offsetTop + a.fy * content.offsetHeight - a.sy;
    anchor.current = null;
  }, [scale]);

  // Wheel zoom needs a non-passive listener to stop the page from scrolling.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomBy(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  // Drag to pan when zoomed in.
  const drag = useRef<{ x: number; y: number; l: number; t: number } | null>(null);

  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={label}>
      <div
        ref={scroller}
        className={scale > 1 ? 'lightbox-scroll pannable' : 'lightbox-scroll'}
        onClick={(e) => e.target === e.currentTarget && onClose()}
        onPointerDown={(e) => {
          if (scale <= 1 || e.button !== 0) return;
          const el = scroller.current!;
          drag.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop };
          el.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const el = scroller.current!;
          el.scrollLeft = d.l - (e.clientX - d.x);
          el.scrollTop = d.t - (e.clientY - d.y);
        }}
        onPointerUp={() => (drag.current = null)}
      >
        <div className="lightbox-content" style={{ width: w, height: h }}>
          {children}
        </div>
      </div>

      <button type="button" className="lightbox-close" onClick={onClose} aria-label={closeLabel} autoFocus>
        ×
      </button>

      <div className="zoom-rail" aria-label="Zoom">
        <button type="button" onClick={() => zoomBy(1.25)} disabled={scale >= MAX} aria-label="Zoom in">
          +
        </button>
        <input
          type="range"
          min={MIN}
          max={MAX}
          step={0.01}
          value={scale}
          aria-label="Zoom"
          onChange={(e) => zoomTo(parseFloat(e.target.value))}
        />
        <button type="button" onClick={() => zoomBy(0.8)} disabled={scale <= MIN} aria-label="Zoom out">
          −
        </button>
        <button type="button" className="zoom-pct" onClick={() => zoomTo(1)} title="Fit">
          {Math.round(scale * 100)}%
        </button>
      </div>
      <p className="lightbox-hint">{hint}</p>
    </div>,
    document.body,
  );
}
