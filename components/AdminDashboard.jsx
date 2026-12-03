'use client';

import { useState } from 'react';
import Link from 'next/link';
import AdminArtworkPanel from './AdminArtworkPanel.jsx';
import AdminInternsPanel from './AdminInternsPanel.jsx';

const TABS = [
  ['artwork', 'Artwork'],
  ['interns', 'Interns'],
];

export default function AdminDashboard({ viewerName }) {
  const [tab, setTab] = useState('artwork');

  return (
    <>
      <header className="header">
        <Link className="brand" href="/" aria-label="STEP–12 Art home">
          <img className="brand-icon" src="/step-logo.svg" alt="" width="42" height="42" />
          <span>
            STEP–12<span className="brand-art"> art</span>
          </span>
        </Link>
        <div className="header-actions">
          <span className="muted">Signed in as {viewerName}</span>
          <Link className="ghost" href="/">
            Back to gallery
          </Link>
        </div>
      </header>
      <main>
        <section className="gallery-section">
          <span className="eyebrow">ORGANIZER</span>
          <h1 className="admin-title">
            Dashboard<span>.</span>
          </h1>
          <div className="gallery-toolbar">
            <div className="tabs" role="tablist">
              {TABS.map(([id, label]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={tab === id}
                  className={tab === id ? 'active' : ''}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {tab === 'artwork' ? <AdminArtworkPanel /> : <AdminInternsPanel />}
        </section>
      </main>
    </>
  );
}
