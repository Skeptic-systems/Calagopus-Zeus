'use client';

import { useCallback, useEffect, useRef } from 'react';
import { createCard } from '@scenes/cards.ts';
import { renderChart } from '@scenes/charts.ts';
import { createHero, type HeroId } from '@scenes/hero.ts';
import type { Raster } from '@scenes/raster.ts';
import type { Scene } from '@scenes/types.ts';
import { useLibrary } from '@/lib/library.ts';
import { addTick, enqueue } from '@/lib/ticker.ts';

interface Painting {
  readonly w: number;
  readonly h: number;
  frame(t: number): Raster;
}

interface DotsProps {
  /** Has to stay the same function until the picture changes. */
  paint: (w: number, h: number) => Painting | null;
  moving?: boolean;
  /** CSS pixels per picture pixel. */
  pixel?: number;
}

/** A canvas that fills its parent and draws only while it is on the screen. */
export function Dots({ paint, moving = false, pixel = 2 }: DotsProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    const parent = canvas?.parentElement;
    if (!canvas || !ctx || !parent) return;

    let painting: Painting | null = null;
    let visible = false;
    let size = { w: 0, h: 0 };
    let cancel = () => {};
    let stop = () => {};

    const show = (t: number) => {
      if (!painting) return;
      const img = painting.frame(t);
      ctx.putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
    };
    const update = () => {
      stop();
      stop = () => {};
      if (!visible || size.w === 0 || size.h === 0) return;
      const start = () => {
        if (moving) stop = addTick(show);
      };
      if (painting && painting.w === size.w && painting.h === size.h) return start();
      cancel();
      cancel = enqueue(() => {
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
      { rootMargin: '160px' },
    );
    resize.observe(parent);
    screen.observe(parent);
    return () => {
      resize.disconnect();
      screen.disconnect();
      cancel();
      stop();
    };
  }, [paint, moving, pixel]);

  return <canvas ref={ref} aria-hidden='true' className='dots' />;
}

interface IslandProps {
  scene: Scene;
  tone?: string;
  on: boolean;
  moving?: boolean;
  focus?: number;
  pixel?: number;
}

/** The island of a game. Its lights are on while the server runs. */
export function Island({ scene, tone = scene.tone, on, moving = false, focus, pixel }: IslandProps) {
  const paint = useCallback(
    (w: number, h: number) => createCard({ scene, tone, on, w, h, focus: w < 300 ? 0.5 : focus }),
    [scene, tone, on, focus],
  );
  return <Dots paint={paint} moving={moving && on} pixel={pixel} />;
}

interface HeroPictureProps {
  id: HeroId;
  tone: string;
  moving?: boolean;
  focus?: number;
  quietLeft?: boolean;
  pixel?: number;
}

export function HeroPicture({ id, tone, moving, focus, quietLeft, pixel }: HeroPictureProps) {
  const temple = useLibrary()?.TEMPLE_SCENE;
  const paint = useCallback(
    (w: number, h: number) => {
      if (id === 'temple' && !temple) return null;
      return createHero({ id, w, h, tone, temple, ...(w < 300 ? { focus: 0.5 } : { focus, quietLeft }) });
    },
    [id, tone, focus, quietLeft, temple],
  );
  return <Dots paint={paint} moving={moving} pixel={pixel} />;
}

export function Chart({ values, tone }: { values: readonly number[]; tone: string }) {
  const paint = useCallback(
    (w: number, h: number) => ({ w, h, frame: () => renderChart(values, w, h, tone) }),
    [values, tone],
  );
  return <Dots paint={paint} />;
}
