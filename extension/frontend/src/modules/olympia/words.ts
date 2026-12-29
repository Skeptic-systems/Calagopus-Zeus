import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { GameAction, Label } from './api.ts';
import translations from '../../translations.ts';

/** Picks the language of a text that came with the description of a game. */
export function useLabel() {
  const { language } = useTranslations();
  const german = language.startsWith('de');
  return (label: Label | null | undefined) => (Array.isArray(label) ? label[german ? 1 : 0] : (label ?? ''));
}

/** The names of actions, the usual ones in the words of Zeus. */
export function useActionName() {
  const z = translations.useTranslations();
  const label = useLabel();
  return (action: GameAction) => {
    switch (action.id) {
      case 'kick':
        return z.t('olympia.actions.kick', {});
      case 'ban':
        return z.t('olympia.actions.ban', {});
      case 'op':
        return z.t('olympia.actions.op', {});
      case 'deop':
        return z.t('olympia.actions.deop', {});
      case 'say':
        return z.t('olympia.actions.say', {});
      case 'save':
        return z.t('olympia.actions.save', {});
      default:
        return label(action.label) || action.id;
    }
  };
}
