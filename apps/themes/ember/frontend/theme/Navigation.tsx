import {
  faBoxArchive,
  faClockRotateLeft,
  faEllipsis,
  faFolderOpen,
  faGraduationCap,
  faMagnifyingGlass,
  faPaintbrush,
  faServer,
  faStopwatch,
  faTerminal,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import AppIcon from '@/elements/AppIcon.tsx';
import Sidebar from '@/elements/navigation/Sidebar.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import QuickActionsTrigger from '@/elements/quickActions/QuickActionsTrigger.tsx';
import { isAdmin } from '@/lib/auth/permissions.ts';
import { getDisabledServerRoutePaths } from '@/lib/domain/server.ts';
import { getAccessibleRoutePaths, isNamedRoutePathAccessible } from '@/lib/routes.ts';
import { useServerPermissions } from '@/plugins/usePermissions.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import serverRoutes from '@/routers/routes/serverRoutes.ts';
import { useGlobalStore } from '@/stores/global.ts';
import { useQuickActionsStore } from '@/stores/quickActions.ts';
import { useServerStore } from '@/stores/server.ts';
import type { NavigationProps } from '../lib/types.ts';
import { type MainLink, useMainLinks } from '../../../../../core/frontend/links.ts';
import { useLook } from '../lib/look.ts';
import translations from '../translations.ts';

const isHome = (path: string) => ['/', '/all', '/grouped', '/others'].includes(path);

/** Dashboard pages can have a bar on top. Servers and the admin area have too many pages for that. */
export default function Navigation({ children, stock }: NavigationProps) {
  const { pathname } = useLocation();
  const { navigation } = useLook();

  if (pathname.startsWith('/server/')) return <ServerNavigation stock={stock} />;
  if (pathname.startsWith('/admin')) return stock;

  return (
    <>
      {navigation === 'top' && <TopBar account={!isHome(pathname)}>{children}</TopBar>}
      {/* The panel brings its own menu for small screens. Only the column for large ones is hidden. */}
      <div className={navigation === 'top' ? 'zeus-nav-small' : 'contents'}>{stock}</div>
      <TabBar />
    </>
  );
}

function TopBar({ children, account }: { children: React.ReactNode; account: boolean }) {
  const { t } = useTranslations();
  const z = translations.useTranslations();
  const { user } = useAuth();
  const routeOrder = useGlobalStore((state) => state.settings.user?.routeOrder);
  const { pathname } = useLocation();
  const extra = useMainLinks((state) => state.links);
  const suspended = !!user?.suspended;

  const link = (to: string, label: string, active: boolean, count = 0) => (
    <NavLink key={to} to={to} className='zeus-top-link' data-active={active || undefined}>
      <i className='zeus-diamond' aria-hidden='true' />
      {label}
      {count > 0 && <span className='zeus-top-count'>{count}</span>}
    </NavLink>
  );
  const isExtra = extra.some((entry) => entry.to === pathname);

  return (
    <header className='zeus-top'>
      <div className='zeus-top-row'>
        <NavLink to='/' className='zeus-logo'>
          <AppIcon />
        </NavLink>
        {!suspended && (
          <nav aria-label={z.t('nav.main', {})}>
            {link('/', t('pages.account.home.title', {}), isHome(pathname))}
            {extra.map((entry) => link(entry.to, entry.label(), pathname === entry.to, entry.count))}
            {isNamedRoutePathAccessible(routeOrder, '/activity') &&
              link('/account/activity', z.t('nav.activity', {}), pathname === '/account/activity')}
            {isNamedRoutePathAccessible(routeOrder, '/') &&
              link('/account', z.t('nav.account', {}), account && !isExtra && pathname !== '/account/activity')}
          </nav>
        )}
        <div className='zeus-top-end'>
          {!suspended && (
            <>
              <QuickActionsTrigger />
              <Tooltip label={z.t('nav.customize', {})}>
                <NavLink to='/account/customize' className='zeus-icon-link' aria-label={z.t('nav.customize', {})}>
                  <FontAwesomeIcon icon={faPaintbrush} />
                </NavLink>
              </Tooltip>
              {isAdmin(user) && (
                <Tooltip label={t('pages.account.admin.title', {})}>
                  <NavLink to='/admin' className='zeus-icon-link' aria-label={t('pages.account.admin.title', {})}>
                    <FontAwesomeIcon icon={faGraduationCap} />
                  </NavLink>
                </Tooltip>
              )}
            </>
          )}
          <Sidebar.Footer />
        </div>
      </div>
      {account && !isExtra && !suspended && <div className='zeus-top-pages'>{children}</div>}
    </header>
  );
}

/** The sidebar of the panel. On phones its button gives way to a bar with the pages used most. */
function ServerNavigation({ stock }: Pick<NavigationProps, 'stock'>) {
  const { t } = useTranslations();
  const z = translations.useTranslations();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const menu = useRef<HTMLDivElement>(null);
  const egg = useServerStore((state) => state.server?.eggConfiguration);
  const [files, backups, schedules] = useServerPermissions(['files.read', 'backups.read', 'schedules.read']);
  if (user?.suspended) return stock;

  const base = pathname.split('/').slice(0, 3).join('/');
  const accessible = getAccessibleRoutePaths(serverRoutes, egg?.routeOrder);
  const disabled = getDisabledServerRoutePaths(egg);

  const tab = (path: string, icon: typeof faServer, label: string, allowed = true) => {
    if (!allowed || disabled.has(path) || (accessible && !accessible.has(path))) return null;
    const active = path === '/' ? pathname.replace(/\/$/, '') === base : pathname.startsWith(base + path);
    return (
      <NavLink to={path === '/' ? base : base + path} data-active={active || undefined}>
        <FontAwesomeIcon icon={icon} />
        {label}
      </NavLink>
    );
  };

  return (
    <>
      <div className='zeus-nav-server' ref={menu}>
        {stock}
      </div>
      <nav className='zeus-tabs' aria-label={z.t('nav.main', {})}>
        {tab('/', faTerminal, t('pages.server.console.title', {}))}
        {tab('/files', faFolderOpen, t('pages.server.files.title', {}), files)}
        {tab('/backups', faBoxArchive, t('pages.server.backups.title', {}), backups)}
        {tab('/schedules', faStopwatch, t('pages.server.schedules.title', {}), schedules)}
        {/* The menu keeps its own state, so it is opened with its own button. */}
        <button type='button' onClick={() => menu.current?.querySelector('button')?.click()}>
          <FontAwesomeIcon icon={faEllipsis} />
          {z.t('nav.more', {})}
        </button>
      </nav>
    </>
  );
}

/** Thumb-sized navigation for phones. */
function TabBar() {
  const z = translations.useTranslations();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const setOpen = useQuickActionsStore((state) => state.setOpen);
  const extra = useMainLinks((state) => state.links);
  if (user?.suspended) return null;

  const tab = (to: string, icon: MainLink['icon'], label: string, active: boolean, count = 0) => (
    <NavLink key={to} to={to} data-active={active || undefined} data-count={count || undefined}>
      <FontAwesomeIcon icon={icon} />
      {label}
    </NavLink>
  );

  return (
    <nav className='zeus-tabs' aria-label={z.t('nav.main', {})}>
      {tab('/', faServer, z.t('nav.servers', {}), isHome(pathname))}
      {/* There is only room for five. The activity stays one tap away in the account. */}
      {extra.length > 0
        ? extra.map((entry) => tab(entry.to, entry.icon, entry.label(), pathname === entry.to, entry.count))
        : tab('/account/activity', faClockRotateLeft, z.t('nav.activity', {}), pathname === '/account/activity')}
      <button type='button' onClick={() => setOpen(true)}>
        <FontAwesomeIcon icon={faMagnifyingGlass} />
        {z.t('nav.search', {})}
      </button>
      {tab('/account/customize', faPaintbrush, z.t('nav.theme', {}), pathname === '/account/customize')}
      {tab('/account', faUser, z.t('nav.account', {}), pathname === '/account')}
    </nav>
  );
}
