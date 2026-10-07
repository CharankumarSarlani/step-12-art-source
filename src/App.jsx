import { useRef, useState } from 'react';
import { Header } from './components/Layout.jsx';
import Gallery from './components/Gallery.jsx';
import FloatingUpload from './components/FloatingUpload.jsx';
import ArtworkDetail from './components/ArtworkDetail.jsx';
import SubmissionDialog from './components/SubmissionDialog.jsx';
import useArtworks from './hooks/useArtworks.js';
import useGalleryNavigation from './hooks/useGalleryNavigation.js';

export default function App() {
  const gallery = useArtworks();
  const headerRef = useRef(null);
  const { activeTab, selectedArtist, changeTab, selectArtist } = useGalleryNavigation();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedArtwork, setSelectedArtwork] = useState(null);

  function openUpload() {
    setUploadOpen(true);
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
