import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import translations from '../../../translations.ts';
import Workspace from './Workspace.tsx';

export default function ChatPage() {
  const z = translations.useTranslations();
  return (
    <AccountContentContainer title={z.t('ai.nav', {})} hideTitleComponent>
      <Workspace />
    </AccountContentContainer>
  );
}
