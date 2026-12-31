/** One clock for all moving pictures. It stands still while the tab is in the background. */
const FRAME_MS = 125;

type Tick = (seconds: number) => void;

const ticks = new Set<Tick>();
let timer: ReturnType<typeof setInterval> | null = null;

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

const run = () => {
  if (document.hidden || reduced.matches || document.documentElement.dataset.animations === 'off') return;
  const seconds = performance.now() / 1000;
  for (const tick of ticks) tick(seconds);
};

export function addTick(tick: Tick): () => void {
  ticks.add(tick);
  timer ??= setInterval(run, FRAME_MS);
  return () => {
    ticks.delete(tick);
    if (ticks.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Draws one picture after the other with room for input in between, instead of all in one go. */
const queue = new Set<() => void>();
let working = false;

const work = () => {
  const start = performance.now();
  for (const job of queue) {
    queue.delete(job);
    job();
    if (performance.now() - start > 12) break;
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
  return () => queue.delete(job);
}
