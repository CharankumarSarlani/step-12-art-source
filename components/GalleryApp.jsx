'use client';

import { useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Header } from './Layout.jsx';
import Gallery from './Gallery.jsx';
import FloatingUpload from './FloatingUpload.jsx';
import ArtworkDetail from './ArtworkDetail.jsx';
import SubmissionDialog from './SubmissionDialog.jsx';
import useArtworks from '@/hooks/useArtworks.js';
import useGalleryNavigation from '@/hooks/useGalleryNavigation.js';

// This is the client boundary for the public gallery. Everything it imports is
// part of the browser bundle, so those files need no 'use client' of their own.
export default function GalleryApp() {
  const gallery = useArtworks();
  const headerRef = useRef(null);
  const { activeTab, selectedArtist, changeTab, selectArtist } = useGalleryNavigation();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedArtwork, setSelectedArtwork] = useState(null);
  const { data: session } = useSession();

  // Visitors who are not signed in are sent to Google rather than shown a form
  // they cannot submit.
  function openUpload() {
    if (session?.user) setUploadOpen(true);
    else window.location.href = '/signin';
  }

  return (
    <>
      <a className="skip-link" href="#gallery">
        Skip to gallery
      </a>
      <Header headerRef={headerRef} onUpload={openUpload} />
      <main>
        <Gallery
          artworks={gallery.artworks}
          loading={gallery.loading}
          error={gallery.error}
          onRetry={gallery.reload}
          activeTab={activeTab}
          onTabChange={changeTab}
          selectedArtist={selectedArtist}
          onArtistSelect={selectArtist}
          onUpload={openUpload}
          onArtworkSelect={setSelectedArtwork}
        />
      </main>
      <FloatingUpload headerRef={headerRef} onUpload={openUpload} />
      {uploadOpen && (
        <SubmissionDialog onClose={() => setUploadOpen(false)} onUploaded={gallery.addArtwork} />
      )}
      {selectedArtwork && (
        <ArtworkDetail artwork={selectedArtwork} onClose={() => setSelectedArtwork(null)} />
      )}
    </>
  );
}
