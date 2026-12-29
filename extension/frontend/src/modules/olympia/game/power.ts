import type { useServerStoreApi } from '@/stores/server.ts';

/** Longer than most games need to stop. */
const STOP_PATIENCE = 120_000;

/** Waits until the server is off, which the websocket of the page tells. */
export function stopped(store: ReturnType<typeof useServerStoreApi>): Promise<boolean> {
  return new Promise((resolve) => {
    if (store.getState().state === 'offline') return resolve(true);
    const done = (result: boolean) => {
      clearTimeout(timer);
      unsubscribe();
      resolve(result);
    };
    const timer = setTimeout(() => done(false), STOP_PATIENCE);
    const unsubscribe = store.subscribe((state) => state.state === 'offline' && done(true));
  });
}
