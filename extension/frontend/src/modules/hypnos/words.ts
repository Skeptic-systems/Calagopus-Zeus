import { getTranslations } from '@/providers/TranslationProvider.tsx';
import type { HypnosSettings, WatchedServer } from './api.ts';
import translations from '../../translations.ts';

const DAY = 86_400;

function size(mib: number) {
  return mib >= 1024 ? `${Math.round((mib / 1024) * 10) / 10} GB` : `${mib} MB`;
}

/** What happens on a server, and what Hypnos will do next. */
export function describe(server: WatchedServer, settings: HypnosSettings): [string, string?] {
  const { t, tItem } = translations.getTranslations();
  const { seen, idleSeconds } = server;

  if (server.asleep) {
    const shrunk = server.diskBefore !== null && server.diskBefore !== server.disk;
    const before = server.diskBefore ? size(server.diskBefore) : t('hypnos.unlimited', {});
    return [
      t('hypnos.asleep', { date: new Date(server.asleep).toLocaleDateString(getTranslations().language) }),
      shrunk ? t('hypnos.shrunk', { before, now: size(server.disk) }) : undefined,
    ];
  }
  if (server.suspended) return [t('hypnos.otherwise', {})];
  if (server.exempt) return [t('hypnos.isExempt', {})];
  if (seen === 'no-game') return [t('hypnos.seen.no-game', {})];
  if (seen === 'players') return [t('hypnos.seen.players', { players: tItem('player', server.players ?? 0) })];
  if (seen === 'busy') return [t('hypnos.seen.busy', {})];

  const idle = Math.floor(idleSeconds / DAY);
  const now = `${t(`hypnos.seen.${seen}`, {})} · ${
    idle > 0 ? t('hypnos.idle', { days: tItem('day', idle) }) : t('hypnos.idleToday', {})
  }`;
  if (seen === 'unclear') return [now, t('hypnos.paused', {})];
  if (!settings.enabled) return [now];

  const left = (days: number) => tItem('day', Math.max(0, Math.ceil(days - idleSeconds / DAY)));
  if (seen !== 'offline' && settings.stopDays > 0 && idleSeconds < settings.stopDays * DAY) {
    return [now, t('hypnos.stopsIn', { days: left(settings.stopDays) })];
  }
  if (settings.suspendDays === 0) return [now];
  if (idleSeconds >= settings.suspendDays * DAY) return [now, t('hypnos.soon', {})];
  return [now, t('hypnos.suspendsIn', { days: left(settings.suspendDays) })];
}
