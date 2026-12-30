/**
 * Every extension of Zeus is built on its own and works without the others. What they still tell
 * each other lies on the window, because each of them has its own copy of `core`.
 */
const store = ((window as { zeusShared?: Record<string, unknown> }).zeusShared ??= {});

/** The same value in all extensions of Zeus. The first one that asks creates it. */
export const shared = <T>(name: string, create: () => T): T => (store[name] ??= create()) as T;

/** Whether this extension is the first one that asks, for things that should only be there once. */
export function claim(name: string): boolean {
  if (store[name]) return false;
  store[name] = true;
  return true;
}
