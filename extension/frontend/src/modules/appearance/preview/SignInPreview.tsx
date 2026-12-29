import { Navigate } from 'react-router';
import Button from '@/elements/buttons/Button.tsx';
import Card from '@/elements/data-display/Card.tsx';
import PasswordInput from '@/elements/input/PasswordInput.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import AuthWrapper from '@/pages/auth/AuthWrapper.tsx';
import translations from '../../../translations.ts';
import { isPreview } from './frame.ts';

/** People who are signed in cannot open the real page, so the preview shows its frame with a sample form. */
export default function SignInPreview() {
  const z = translations.useTranslations();
  if (!isPreview()) return <Navigate to='/' replace />;

  return (
    <AuthWrapper>
      <Card className='w-full'>
        <Stack>
          <TextInput label={z.t('preview.sampleUser', {})} readOnly tabIndex={-1} />
          <PasswordInput label={z.t('preview.samplePassword', {})} readOnly tabIndex={-1} />
          <Button fullWidth>{z.t('preview.sampleButton', {})}</Button>
        </Stack>
      </Card>
    </AuthWrapper>
  );
}
