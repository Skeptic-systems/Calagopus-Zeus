import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
// Inside this file the import below is the original, everywhere else it is this file (see overrides.ts).
import StockDashboardHome from '@/pages/dashboard/home/DashboardHome.tsx';
import DashboardHomeAll from '@/pages/dashboard/home/DashboardHomeAll.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import translations from '../../translations.ts';
import { useSeesAllServers } from '../servers.ts';

// The list hands this on to getServers.ts next door, which knows more than yes and no.
const ALL = 'all' as unknown as boolean;

function AllServers() {
  const { t } = useTranslations();
  const z = translations.useTranslations();

  return (
    <AccountContentContainer
      title={t('pages.account.home.title', {})}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.home.containerAll}
    >
      <div className='zeus-all-servers'>
        <h2>{z.t('servers.all', {})}</h2>
        <DashboardHomeAll others={ALL} />
      </div>
    </AccountContentContainer>
  );
}

/** Admins get one list with every server, whatever tab the address names. Everybody else has the tabs. */
export default function DashboardHome() {
  return useSeesAllServers() ? <AllServers /> : <StockDashboardHome />;
}
