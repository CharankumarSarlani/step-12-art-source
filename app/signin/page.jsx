import { Suspense } from 'react';
import SignInPanel from '@/components/SignInPanel.jsx';

export const metadata = { title: 'Sign in · STEP–12 Art' };

export default function SignInPage() {
  return (
    <Suspense>
      <SignInPanel />
    </Suspense>
  );
}
