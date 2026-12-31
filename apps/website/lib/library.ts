import { useSyncExternalStore } from 'react';

/** The islands are a lot of code, so they are loaded after the page itself. */
export type Library = typeof import('@scenes/library/index.ts');

let library: Library | null = null;
let loading: Promise<Library> | null = null;
const listeners = new Set<() => void>();

export function loadLibrary(): Promise<Library> {
  loading ??= import('@scenes/library/index.ts').then((loaded) => {
    library = loaded;
    for (const listener of listeners) listener();
    return loaded;
  });
  return loading;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  loadLibrary().catch((error) => console.error('The islands could not be loaded', error));
  return () => {
    listeners.delete(listener);
  };
};

export const useLibrary = () =>
  useSyncExternalStore(
    subscribe,
    () => library,
    () => null,
  );
