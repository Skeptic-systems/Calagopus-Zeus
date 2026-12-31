import { useEffect, useRef } from 'react';
import type { Raster } from '../raster.ts';
import { addTick, enqueue } from './ticker.ts';

export interface Painting {
  readonly w: number;
  readonly h: number;
  frame(t: number): Raster;
}

const PIXEL = 2;

interface DotCanvasProps {
  /** Makes the picture for a size. Has to stay the same function until the picture changes. */
  paint: (w: number, h: number) => Painting | null;
  moving?: boolean;
  /** CSS pixels per picture pixel. Below the default the picture is a thumbnail of the whole scene. */
  pixel?: number;
  className?: string;
}

/**
 * A canvas that fills its parent and draws only while it is on the screen.
 * It is decoration, so screen readers skip it. What it says has to be there as text as well.
 */
export default function DotCanvas({ paint, moving = false, pixel = PIXEL, className }: DotCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    const parent = canvas?.parentElement;
    if (!canvas || !ctx || !parent) return;

    let painting: Painting | null = null;
    let visible = false;
    let size = { w: 0, h: 0 };
    let cancelJob = () => {};
    let stopTick = () => {};

    const show = (t: number) => {
      if (!painting) return;
      const img = painting.frame(t);
      ctx.putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
    };

    const update = () => {
      stopTick();
      stopTick = () => {};
      if (!visible || size.w === 0 || size.h === 0) return;

      const start = () => {
        if (moving) stopTick = addTick(show);
      };
      if (painting && painting.w === size.w && painting.h === size.h) {
        start();
        return;
      }

      cancelJob();
      cancelJob = enqueue(() => {
        painting = paint(size.w, size.h);
        if (!painting) return;
        canvas.width = painting.w;
        canvas.height = painting.h;
        show(0);
        canvas.dataset.ready = '';
        start();
      });
    };

    const resize = new ResizeObserver(([entry]) => {
      // Rounded to the dither pattern, so that dragging a window does not draw every single pixel.
      const next = {
        w: Math.ceil(entry.contentRect.width / pixel / 16) * 16,
        h: Math.ceil(entry.contentRect.height / pixel / 2) * 2,
      };
      if (next.w === size.w && next.h === size.h) return;
      size = next;
      canvas.style.width = `${next.w * pixel}px`;
      canvas.style.height = `${next.h * pixel}px`;
      update();
    });
    const screen = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        update();
      },
      { rootMargin: '120px' },
    );
    resize.observe(parent);
    screen.observe(parent);

    return () => {
      resize.disconnect();
      screen.disconnect();
      cancelJob();
      stopTick();
    };
  }, [paint, moving, pixel]);

  return (
    <canvas
      ref={ref}
      aria-hidden='true'
      data-small={pixel < 1.5 || undefined}
      className={className ? `zeus-dots ${className}` : 'zeus-dots'}
    />
  );
}
