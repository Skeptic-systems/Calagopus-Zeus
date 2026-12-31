import getServerGroupServers from '@/api/me/servers/groups/getServerGroupServers.ts';
import getServers from '@/api/server/getServers.ts';
import ReauthenticationAlert from '@/elements/auth/ReauthenticationAlert.tsx';
import PreviewCard from '@/elements/data-display/PreviewCard.tsx';
import ServerItem from '@/elements/servers/ServerItem.tsx';
import DashboardHome from '@/pages/dashboard/home/DashboardHome.tsx';
import ZeusDashboardHome from './slots/DashboardHome.tsx';
import zeusGetServerGroupServers from './slots/getServerGroupServers.ts';
import zeusGetServers from './slots/getServers.ts';
import ZeusPreviewCard from './slots/PreviewCard.tsx';
import ZeusReauthenticationAlert from './slots/ReauthenticationAlert.tsx';
import ZeusServerItem from './slots/ServerItem.tsx';

// The build of the panel only reads this file and never runs it. `shared` has a function of this
// name but does not export it (panel 1.3.0), so it is written down here for the type check.
const defineOverride = <T>(original: T, replacement: NoInfer<T>) => ({ original, replacement });

// The panel allows one override per file, whichever extension it comes from. That is why only
// this one overrides files and hands over to the active theme, and other themes never do it themselves.
export default [
  defineOverride(ServerItem, ZeusServerItem),
  defineOverride(DashboardHome, ZeusDashboardHome),
  defineOverride(ReauthenticationAlert, ZeusReauthenticationAlert),
  defineOverride(PreviewCard, ZeusPreviewCard),
  defineOverride(getServers, zeusGetServers),
  defineOverride(getServerGroupServers, zeusGetServerGroupServers),
];
