'use client';

import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';

// NextAuth redirects here with ?error=AccessDenied when the sign-in callback
// refuses an address that is not on the cohort allowlist. Saying so plainly
// saves an intern from retrying a sign-in that can never succeed.
const MESSAGES = {
  AccessDenied:
    'That Google account is not on the intern list yet. Ask your organizer to add the address you just used.',
  OAuthAccountNotLinked: 'That email is already registered with a different sign-in method.',
  Verification: 'That sign-in link has expired. Please try again.',
};

export default function SignInPanel() {
  const error = useSearchParams().get('error');
  const message = error ? MESSAGES[error] || 'Sign-in did not complete. Please try again.' : '';

  return (
    <main className="signin">
      <Link className="brand" href="/" aria-label="STEP–12 Art home">
        <img className="brand-icon" src="/step-logo.svg" alt="" width="42" height="42" />
        <span>
          STEP–12<span className="brand-art"> art</span>
        </span>
      </Link>
      <div className="signin-card">
        <span className="eyebrow">INTERNS</span>
        <h1>
          Sign in to upload<span>.</span>
        </h1>
        <p className="muted">
          Use the Google account your organizer has on file. Browsing the gallery needs no
          sign-in.
        </p>
        {message && (
          <p className="error" role="alert">
            {message}
          </p>
        )}
        <button className="google-button" onClick={() => signIn('google', { callbackUrl: '/' })}>
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>
        <p className="form-note">
          We use your Google account only to identify you in the gallery.
        </p>
        <Link className="link-button" href="/">
          Back to the gallery
        </Link>
      </div>
    </main>
  );
}
