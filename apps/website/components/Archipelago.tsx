'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { BAYER, hash, hex } from '@scenes/math.ts';
import { renderIsland } from '@scenes/render.ts';
import type { Scene } from '@scenes/types.ts';
import { type CloudLayer, paintClouds, paintSky } from '@/lib/clouds.ts';
import { type Library, loadLibrary } from '@/lib/library.ts';
import { prefersStill } from '@/lib/ticker.ts';

/** Where an island floats: share of the width and height, for wide and for narrow screens. */
interface Spot {
  id: string;
  wide: [number, number];
  tall: [number, number];
  /** Stays dark at the start, so that there is something left to do. */
  dark?: boolean;
}

const SPOTS: readonly Spot[] = [
  { id: 'temple', wide: [0.715, 0.4], tall: [0.5, 0.66] },
  { id: 'minecraft', wide: [0.91, 0.27], tall: [0.82, 0.55] },
  { id: 'valheim', wide: [0.535, 0.205], tall: [0.17, 0.565] },
  { id: 'factorio', wide: [0.545, 0.7], tall: [0.19, 0.775], dark: true },
  { id: 'ark', wide: [0.905, 0.63], tall: [0.82, 0.77] },
  { id: 'palworld', wide: [0.73, 0.755], tall: [-1, -1], dark: true },
  { id: 'rust', wide: [0.3, 0.8], tall: [-1, -1], dark: true },
];

/** CSS pixels per picture pixel, on wide and on narrow screens. */
const PIXEL = { wide: 2, tall: 1.5 };
const SPRITE = { w: 176, h: 150 };
const BOLT_MS = 520;
const BOLT = '#74D0FF';

const NIGHT = [
  [0, '#05070F'],
  [0.45, '#0A1026'],
  [0.8, '#182250'],
  [1, '#2A3776'],
] as const;

const CLOUDS: readonly CloudLayer[] = [
  { height: 24, speed: 0.7, seed: 3, rim: '#5B6DB8', body: '#2B3873', foot: '#1A2350' },
  { height: 13, speed: 1.5, seed: 8, rim: '#B9C8F7', body: '#4A5BA6', foot: '#080B18' },
];

const canvasOf = (w: number, h: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
};

interface Sprite {
  scene: Scene;
  off: HTMLCanvasElement;
  lit: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  /** First covered row in the middle column, where lightning ends. */
  top: number;
}

function makeSprite(scene: Scene, tone: string): Sprite {
  const { w, h } = SPRITE;
  const paint = (on: boolean) => {
    const img = renderIsland(scene, { on, w, h, tone });
    const canvas = canvasOf(w, h);
    canvas.getContext('2d')?.putImageData(new ImageData(img.data, w, h), 0, 0);
    return { canvas, img };
  };
  const lit = paint(true);
  let top = 0;
  while (top < h - 1 && lit.img.data[(top * w + w / 2) * 4 + 3] === 0) top++;

  const glow = canvasOf(w * 2, h * 2);
  const ctx = glow.getContext('2d');
  if (ctx) {
    const [r, g, b] = hex(tone);
    for (let y = 0; y < h * 2; y += 2) {
      for (let x = 0; x < w * 2; x += 2) {
        const light = 0.62 * Math.exp(-(((x - w) / 92) ** 2 + ((y - h) / 62) ** 2));
        if (light - 0.03 < BAYER[(y / 2) & 7][(x / 2) & 7]) continue;
        ctx.fillStyle = `rgb(${r} ${g} ${b} / ${0.25 + light})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return { scene, off: paint(false).canvas, lit: lit.canvas, glow, top };
}

interface Strike {
  index: number;
  at: number;
  seed: number;
}

function drawBolt(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, age: number) {
  // Bright, a short gap, and bright again: that is how lightning reads as lightning.
  const life = age / BOLT_MS;
  const alpha = life < 0.22 ? 1 : life < 0.34 ? 0.25 : 1 - (life - 0.34) / 0.66;
  const path = (fromX: number, fromY: number, toX: number, toY: number, width: number, salt: number) => {
    const steps = Math.max(3, Math.round(Math.abs(toY - fromY) / 13));
    let px = fromX;
    let py = fromY;
    for (let i = 1; i <= steps; i++) {
      const share = i / steps;
      const sway = i === steps ? 0 : (hash(i, salt, seed) - 0.5) * 30;
      const nx = Math.round(fromX + (toX - fromX) * share + sway);
      const ny = Math.round(fromY + (toY - fromY) * share);
      const length = Math.max(Math.abs(nx - px), Math.abs(ny - py));
      for (let k = 0; k <= length; k++) {
        const cx = Math.round(px + ((nx - px) * k) / length);
        const cy = Math.round(py + ((ny - py) * k) / length);
        ctx.fillStyle = BOLT;
        ctx.fillRect(cx - 1, cy, width + 2, 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(cx, cy, width, 1);
      }
      if (width > 1 && i > 1 && i < steps && hash(i, 5, seed) > 0.68) {
        path(nx, ny, nx + (hash(i, 6, seed) - 0.5) * 90, ny + 26 + hash(i, 7, seed) * 22, 1, salt + i);
      }
      px = nx;
      py = ny;
    }
  };
  ctx.globalAlpha = Math.max(0, alpha);
  path(x + (hash(1, 2, seed) - 0.5) * 120, 0, x, y, 2, 1);
  ctx.globalAlpha = 1;
}

export default function Archipelago() {
  const ref = useRef<HTMLCanvasElement>(null);
  const strike = useRef<(index: number) => void>(() => {});
  const [on, setOn] = useState<readonly boolean[]>(() => SPOTS.map(() => false));
  const [library, setLibrary] = useState<Library | null>(null);
  const lights = useRef(on);
  const touched = useRef(false);

  useEffect(() => {
    void loadLibrary().then(setLibrary);
  }, []);

  useEffect(() => {
    lights.current = on;
  }, [on]);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !parent || !ctx) return;

    const still = prefersStill();
    const sprites: (Sprite | null)[] = SPOTS.map(() => null);
    const level: number[] = SPOTS.map((_, i) => (lights.current[i] ? 1 : 0));
    let strikes: Strike[] = [];
    let w = 0;
    let h = 0;
    let tall = false;
    let sky = canvasOf(1, 1);
    let bank = canvasOf(1, 1);
    let visible = true;
    let frame = 0;
    let last = 0;
    let cloudsAt = -1;

    const place = (index: number, t: number) => {
      const [x, y] = tall ? SPOTS[index].tall : SPOTS[index].wide;
      const bob = still ? 0 : Math.round(Math.sin(t * 0.7 + index * 1.9) * 2.4);
      return { x: Math.round(w * x), y: Math.round(h * y) + bob };
    };

    const draw = (now: number) => {
      const t = still ? 0 : now / 1000;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(sky, 0, 0, w, h);

      strikes = strikes.filter((each) => now - each.at < BOLT_MS);
      const flash = strikes.reduce((sum, each) => Math.max(sum, 1 - (now - each.at) / 260), 0);
      if (flash > 0) {
        ctx.fillStyle = `rgb(116 160 255 / ${flash * 0.13})`;
        ctx.fillRect(0, 0, w, h);
      }

      for (let i = 0; i < SPOTS.length; i++) {
        const goal = lights.current[i] ? 1 : 0;
        level[i] = still ? goal : level[i] + (goal - level[i]) * 0.28;
        const sprite = sprites[i];
        const { x, y } = place(i, t);
        if (!sprite || x < 0) continue;
        ctx.globalAlpha = level[i];
        ctx.drawImage(sprite.glow, x - SPRITE.w, y - SPRITE.h);
        ctx.globalAlpha = 1;
        const [left, top] = [x - SPRITE.w / 2, y - SPRITE.h / 2];
        ctx.drawImage(sprite.off, left, top);
        ctx.globalAlpha = level[i];
        ctx.drawImage(sprite.lit, left, top);
        ctx.globalAlpha = 1;
      }

      const step = Math.floor(t * 3);
      if (step !== cloudsAt) {
        cloudsAt = step;
        const paper = new ImageData(bank.width, bank.height);
        paintClouds(paper, CLOUDS, t);
        bank.getContext('2d')?.putImageData(paper, 0, 0);
      }
      ctx.drawImage(bank, 0, h - bank.height * 2, bank.width * 2, bank.height * 2);

      for (const each of strikes) {
        const sprite = sprites[each.index];
        const { x, y } = place(each.index, t);
        if (sprite) drawBolt(ctx, x, y - SPRITE.h / 2 + sprite.top + 2, each.seed, now - each.at);
      }
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!visible || document.hidden || now - last < (strikes.length > 0 ? 32 : 90)) return;
      last = now;
      draw(now);
    };

    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const narrow = width < 900;
      const pixel = narrow ? PIXEL.tall : PIXEL.wide;
      const next = { w: Math.ceil(width / pixel / 8) * 8, h: Math.ceil(height / pixel / 4) * 4 };
      if (next.w === w && next.h === h) return;
      ({ w, h } = next);
      tall = narrow;
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${w * pixel}px`;
      canvas.style.height = `${h * pixel}px`;
      ctx.imageSmoothingEnabled = false;
      sky = canvasOf(w / 2, h / 2);
      const paper = new ImageData(sky.width, sky.height);
      paintSky(paper, NIGHT, 0.006, (x, y) => (narrow ? y < 0.5 : x < 0.5 && y > 0.22 && y < 0.68) || y < 0.08);
      sky.getContext('2d')?.putImageData(paper, 0, 0);
      bank = canvasOf(w / 2, Math.min(80, h / 2));
      cloudsAt = -1;
      draw(performance.now());
    });
    resize.observe(parent);
    const screen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    screen.observe(parent);

    strike.current = (index) => {
      if (!still && !lights.current[index]) strikes.push({ index, at: performance.now(), seed: Math.random() * 999 });
      setOn((before) => before.map((value, i) => (i === index ? !value : value)));
      if (still) requestAnimationFrame(() => draw(0));
    };
    if (!still) frame = requestAnimationFrame(loop);

    const timers: ReturnType<typeof setTimeout>[] = [];
    if (library) {
      // One island after the other, so that the page stays responsive meanwhile.
      SPOTS.forEach(({ id }, i) => {
        timers.push(
          setTimeout(() => {
            const scene = id === 'temple' ? library.TEMPLE_SCENE : library.sceneById(id);
            if (scene) sprites[i] = makeSprite(scene, id === 'temple' ? BOLT : scene.tone);
            if (still) draw(0);
          }, i * 24),
        );
      });
      const first = SPOTS.flatMap(({ dark }, i) => (dark ? [] : [i]));
      first.forEach((index, i) => {
        timers.push(
          setTimeout(
            () => {
              if (!lights.current[index] && (i === 0 || !touched.current)) strike.current(index);
            },
            still ? 300 : 650 + i * 480 + (i > 0 ? 350 : 0),
          ),
        );
      });
    }

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      screen.disconnect();
      for (const timer of timers) clearTimeout(timer);
    };
  }, [library]);

  const running = on.filter(Boolean).length;

  return (
    <>
      <div className='sky' aria-hidden='true'>
        <canvas ref={ref} />
      </div>
      <div className='spots'>
        {SPOTS.map(({ id, wide, tall }, i) => {
          const label = id === 'temple' ? 'Olympus' : (library?.sceneById(id)?.label ?? '');
          return (
            <button
              key={id}
              type='button'
              className='spot'
              disabled={!library}
              aria-pressed={on[i]}
              aria-label={`${label}: ${on[i] ? 'running, stop' : 'stopped, start'}`}
              style={
                {
                  '--wx': `${wide[0] * 100}%`,
                  '--wy': `${wide[1] * 100}%`,
                  '--tx': `${tall[0] * 100}%`,
                  '--ty': `${tall[1] * 100}%`,
                } as CSSProperties
              }
              data-off-narrow={tall[0] < 0 || undefined}
              onClick={() => {
                touched.current = true;
                strike.current(i);
              }}
            >
              <span data-on={on[i] || undefined}>
                <i aria-hidden='true' />
                {label}
                <small>{on[i] ? 'Running' : 'Offline'}</small>
              </span>
            </button>
          );
        })}
      </div>
      <p className='sky-count' aria-live='polite'>
        <b>{running}</b> {running === 1 ? 'island is' : 'islands are'} running.{' '}
        {running === SPOTS.length ? 'All of Olympus is awake.' : 'Strike a dark one to start it.'}
      </p>
    </>
  );
}
