/** One clock for all moving pictures. It stands still in the background and with reduced motion. */
const FRAME_MS = 110;

type Tick = (seconds: number) => void;

const ticks = new Set<Tick>();
let timer: ReturnType<typeof setInterval> | null = null;

export const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function addTick(tick: Tick): () => void {
  ticks.add(tick);
  timer ??= setInterval(() => {
    if (document.hidden || prefersStill()) return;
    const seconds = performance.now() / 1000;
    for (const each of ticks) each(seconds);
  }, FRAME_MS);
  return () => {
    ticks.delete(tick);
    if (ticks.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Draws one picture after the other with room for input in between. */
const queue = new Set<() => void>();
let working = false;

const work = () => {
  const start = performance.now();
  for (const job of queue) {
    queue.delete(job);
    job();
    if (performance.now() - start > 10) break;
  }
  working = queue.size > 0;
  if (working) setTimeout(work, 0);
};

export function enqueue(job: () => void): () => void {
  queue.add(job);
  if (!working) {
    working = true;
    setTimeout(work, 0);
  }
  return () => {
    queue.delete(job);
  };
}
