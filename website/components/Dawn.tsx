'use client';

import { useEffect, useRef } from 'react';
import { BAYER } from '@scenes/math.ts';
import { renderIsland } from '@scenes/render.ts';
import { type CloudLayer, paintClouds, paintSky } from '@/lib/clouds.ts';
import { loadLibrary } from '@/lib/library.ts';
import { addTick, prefersStill } from '@/lib/ticker.ts';

const SKY = [
  [0, '#080B18'],
  [0.3, '#141A40'],
  [0.52, '#3A2C68'],
  [0.7, '#94487C'],
  [0.86, '#EE7F78'],
  [1, '#FFC892'],
] as const;

const CLOUDS: readonly CloudLayer[] = [
  { height: 30, speed: 0.5, seed: 5, rim: '#FFB48C', body: '#A6527F', foot: '#6A3A74' },
  { height: 14, speed: 1.2, seed: 12, rim: '#FFE6C4', body: '#6A3A74', foot: '#171029' },
];

const PIXEL = 4;
const TEMPLE = { w: 176, h: 150 };

/** The end of the night: the sun comes up behind Olympus. */
export default function Dawn() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !parent || !ctx) return;
    let gone = false;
    let sky = document.createElement('canvas');
    let bank = document.createElement('canvas');
    let temple: HTMLCanvasElement | null = null;
    let visible = false;
    let last = -1;

    const draw = (t: number) => {
      const { width: w, height: h } = canvas;
      if (!visible || w === 0) return;
      const step = Math.floor(t * 2);
      if (step === last) return;
      last = step;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sky, 0, 0, w, h);
      if (temple) {
        const bob = Math.round(Math.sin(t * 0.7) * 2);
        ctx.drawImage(temple, Math.round(w / 2 - TEMPLE.w / 2), h - 196 + bob);
      }
      const paper = new ImageData(bank.width, bank.height);
      paintClouds(paper, CLOUDS, t);
      bank.getContext('2d')?.putImageData(paper, 0, 0);
      ctx.drawImage(bank, 0, h - bank.height * 2, bank.width * 2, bank.height * 2);
    };

    const resize = new ResizeObserver(([{ contentRect }]) => {
      const w = Math.ceil(contentRect.width / PIXEL / 2) * 2;
      const h = Math.ceil(contentRect.height / PIXEL / 2) * 2;
      if (w === 0 || h === 0) return;
      canvas.width = w * 2;
      canvas.height = h * 2;
      canvas.style.width = `${w * PIXEL}px`;
      canvas.style.height = `${h * PIXEL}px`;
      sky = document.createElement('canvas');
      sky.width = w;
      sky.height = h;
      const paper = new ImageData(w, h);
      paintSky(paper, SKY, 0.004, (x, y) => y < 0.46 && Math.abs(x - 0.5) < 0.37);
      const radius = Math.min(58, w * 0.24);
      const [cx, cy] = [w / 2, h - 52];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const d = Math.hypot(x - cx, y - cy) - radius;
          const light = d < 0 ? 1 : Math.exp(-d / 11) * 0.75 - 0.02;
          if (light <= BAYER[y & 7][x & 7]) continue;
          const i = (y * w + x) * 4;
          paper.data.set(d < 0 ? [255, 236, 200] : [255, 196, 140], i);
        }
      }
      sky.getContext('2d')?.putImageData(paper, 0, 0);
      bank = document.createElement('canvas');
      bank.width = w;
      bank.height = Math.min(84, h);
      last = -1;
      draw(0);
    });
    resize.observe(parent);
    const screen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = -1;
      draw(prefersStill() ? 0 : performance.now() / 1000);
    });
    screen.observe(parent);
    const stop = addTick(draw);

    void loadLibrary().then(({ TEMPLE_SCENE }) => {
      if (gone) return;
      const { w, h } = TEMPLE;
      const img = renderIsland(TEMPLE_SCENE, { on: true, w, h, tone: '#FFA24D' });
      temple = document.createElement('canvas');
      temple.width = w;
      temple.height = h;
      temple.getContext('2d')?.putImageData(new ImageData(img.data, w, h), 0, 0);
      last = -1;
      draw(0);
    });

    return () => {
      gone = true;
      resize.disconnect();
      screen.disconnect();
      stop();
    };
  }, []);

  return (
    <div className='dawn' aria-hidden='true'>
      <canvas ref={ref} />
    </div>
  );
}
