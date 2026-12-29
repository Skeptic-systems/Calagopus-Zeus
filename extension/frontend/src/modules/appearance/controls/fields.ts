import type { LookField } from '../../../core/look.ts';

/** Ids of the accent colours stay in the frontend, only the colour itself is saved. */
export const ACCENTS = [
  ['Ember', '#FF4D61'],
  ['Amber', '#F7B733'],
  ['Moss', '#5FD36B'],
  ['Glacier', '#4CC9FF'],
  ['Violet', '#A98BFF'],
  ['Mono', '#D6D6DC'],
] as const;

/** Every field with a fixed list of values: value and the text for it. */
export const OPTIONS = {
  background: [
    ['oled', 'look.oled'],
    ['soft', 'look.soft'],
    ['graphite', 'look.graphite'],
  ],
  cards: [
    ['scene', 'card.scene'],
    ['compact', 'card.compact'],
    ['list', 'card.list'],
  ],
  corners: [
    ['sharp', 'look.sharp'],
    ['round', 'look.round'],
  ],
  spacing: [
    ['tight', 'look.tight'],
    ['airy', 'look.airy'],
  ],
  navigation: [
    ['top', 'look.top'],
    ['side', 'look.side'],
  ],
} as const satisfies Partial<Record<LookField, readonly (readonly [string, string])[]>>;

export type OptionField = keyof typeof OPTIONS;
