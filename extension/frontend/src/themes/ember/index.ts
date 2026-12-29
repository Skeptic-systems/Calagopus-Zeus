import { faBolt } from '@fortawesome/free-solid-svg-icons';
import type { ZeusTheme } from '../../core/types.ts';
import { LOOK_FIELDS } from '../../core/look.ts';
import translations from '../../translations.ts';
import { AdminBackdrop, ServerBackdrop } from './Backdrops.tsx';
import Hero from './Hero.tsx';
import { replacements } from './icons.ts';
import { mantineTheme } from './mantine.ts';
import Navigation from './Navigation.tsx';
import ServerCard from './ServerCard.tsx';
import SignIn from './SignIn.tsx';

/** Black, dotted light, and an island for every game. */
export const ember: ZeusTheme = {
  id: 'ember',
  label: () => translations.getTranslations().t('theme.ember', {}),
  description: () => translations.getTranslations().t('theme.emberText', {}),
  icon: faBolt,
  schemes: ['dark'],
  supports: LOOK_FIELDS,
  mantineTheme,
  stylesheets: [() => import('./ember.css?inline')],
  slots: {
    serverCard: ServerCard,
    dashboardHero: Hero,
    serverBackdrop: ServerBackdrop,
    adminBackdrop: AdminBackdrop,
    navigation: Navigation,
    signIn: SignIn,
  },
  enter(scope) {
    for (const [original, replacement] of replacements) scope.replaceIcon(original, replacement);
  },
};
