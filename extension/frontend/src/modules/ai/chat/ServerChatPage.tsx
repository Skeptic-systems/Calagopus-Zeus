import ServerContentContainer from '@/elements/containers/ServerContentContainer.tsx';
import { useServerStore } from '@/stores/server.ts';
import translations from '../../../translations.ts';
import Workspace from './Workspace.tsx';

/** The chats about one server, which is already chosen for a new one. */
export default function ServerChatPage() {
  const z = translations.useTranslations();
  const server = useServerStore((state) => state.server);
  return (
    <ServerContentContainer title={z.t('ai.nav', {})} hideTitleComponent>
      <Workspace
        server={{
          uuid: server.uuid,
          identifier: server.uuidShort,
          name: server.name,
          egg: server.egg?.name ?? '',
          address: null,
        }}
      />
    </ServerContentContainer>
  );
}
