import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';
import Icon from './Icon.jsx';
import { initials } from '@/lib/artworks.js';

export function Header({ headerRef, onUpload }) {
  const { data: session, status } = useSession();
  const user = session?.user;

  return (
    <header ref={headerRef} className="header">
      <Link className="brand" href="/" aria-label="STEP–12 Art home">
        <img className="brand-icon" src="/step-logo.svg" alt="" width="42" height="42" />
        <span>
          STEP–12<span className="brand-art"> art</span>
        </span>
      </Link>
      <div className="header-actions">
        {status === 'loading' ? null : user ? (
          <>
            {user.isAdmin && (
              <Link className="ghost" href="/admin">
                Dashboard
              </Link>
            )}
            <button className="primary" onClick={onUpload}>
              <Icon name="plus" size={18} />
              Upload artwork
            </button>
            <span className="header-user" title={user.email}>
              <span className="avatar tone-1">{initials(user.name || user.email)}</span>
              <button className="link-button" onClick={() => signOut({ callbackUrl: '/' })}>
                Sign out
              </button>
            </span>
          </>
        ) : (
          <Link className="primary" href="/signin">
            Sign in to upload
          </Link>
        )}
      </div>
    </header>
  );
}
