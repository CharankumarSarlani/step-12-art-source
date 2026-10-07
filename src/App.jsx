import { useState } from 'react';
import { Header, Introduction, Contribution, Footer } from './components/Layout.jsx';
import Gallery from './components/Gallery.jsx';
import ArtworkDetail from './components/ArtworkDetail.jsx';
import SubmissionDialog from './components/SubmissionDialog.jsx';
import useArtworks from './hooks/useArtworks.js';

export default function App() {
  const gallery = useArtworks();
  const [activeTab, setActiveTab] = useState('latest');
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedArtwork, setSelectedArtwork] = useState(null);

  function openUpload() {
    setUploadOpen(true);
  }

  function changeTab(tab) {
    setActiveTab(tab);
    setSelectedArtist(null);
  }

  return (
    <>
      <a className="skip-link" href="#gallery">
        Skip to gallery
      </a>
      <Header onUpload={openUpload} />
      <main>
        <Introduction />
        <Gallery
          artworks={gallery.artworks}
          loading={gallery.loading}
          error={gallery.error}
          onRetry={gallery.reload}
          activeTab={activeTab}
          onTabChange={changeTab}
          selectedArtist={selectedArtist}
          onArtistSelect={setSelectedArtist}
          onUpload={openUpload}
          onArtworkSelect={setSelectedArtwork}
        />
        <Contribution onUpload={openUpload} />
      </main>
      <Footer />
      {uploadOpen && (
        <SubmissionDialog onClose={() => setUploadOpen(false)} onUploaded={gallery.addArtwork} />
      )}
      {selectedArtwork && (
        <ArtworkDetail artwork={selectedArtwork} onClose={() => setSelectedArtwork(null)} />
      )}
    </>
  );
}
