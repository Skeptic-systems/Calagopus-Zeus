import { createBrowserHistory as create } from 'history-original';

export * from 'history-original';

const BASE = '/demo';

/**
 * The panel lives below /demo and does not know it. Its links keep their short addresses, as parts of
 * the panel and of the theme look for them, only the address bar gets the long ones.
 */
export function createBrowserHistory() {
  const prefix = (url?: string | URL | null) => (typeof url === 'string' && url.startsWith('/') ? BASE + url : url);
  const real = window;
  const location = new Proxy(real.location, {
    get(target, key) {
      if (key === 'pathname') return target.pathname.slice(BASE.length) || '/';
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const states = new Proxy(real.history, {
    get(target, key) {
      if (key === 'pushState' || key === 'replaceState') {
        return (state: unknown, title: string, url?: string | null) => target[key](state, title, prefix(url));
      }
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const view = {
    location,
    history: states,
    document: real.document,
    addEventListener: real.addEventListener.bind(real),
    removeEventListener: real.removeEventListener.bind(real),
  };
  return create({ window: view as unknown as Window });
}
