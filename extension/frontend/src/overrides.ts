import ServerItem from '@/elements/servers/ServerItem.tsx';
import ZeusServerItem from './core/slots/ServerItem.tsx';

// The build of the panel only reads this file and never runs it. `shared` has a function of this
// name but does not export it (panel 1.3.0), so it is written down here for the type check.
const defineOverride = <T>(original: T, replacement: NoInfer<T>) => ({ original, replacement });

// The panel allows one override per file, whichever extension it comes from. That is why only the
// core overrides files and hands over to the active theme, and themes never do it themselves.
export default [defineOverride(ServerItem, ZeusServerItem)];
