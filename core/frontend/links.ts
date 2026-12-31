import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { create } from 'zustand';
import { shared } from './shared.ts';

/** An entry a module adds to the main navigation of the themes. */
export interface MainLink {
  id: string;
  to: string;
  icon: IconDefinition;
  label: () => string;
  /** Something is waiting there for the person who is signed in. */
  count: number;
}

export const useMainLinks = shared('links', () => create<{ links: readonly MainLink[] }>(() => ({ links: [] })));

export function setMainLink(link: MainLink) {
  useMainLinks.setState(({ links }) => ({ links: [...links.filter((other) => other.id !== link.id), link] }));
}

export function removeMainLink(id: string) {
  useMainLinks.setState(({ links }) =>
    links.some((link) => link.id === id) ? { links: links.filter((link) => link.id !== id) } : { links },
  );
}
