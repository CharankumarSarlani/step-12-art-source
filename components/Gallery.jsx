import { groupByArtist } from '@/lib/artworks.js';
import GalleryTabs from './GalleryTabs.jsx';
import LatestArtworks from './LatestArtworks.jsx';
import AlbumGrid from './AlbumGrid.jsx';
import Icon from './Icon.jsx';

function EmptyAlbums({ onUpload }) {
  return (
    <div className="empty">
      <Icon name="album" size={40} />
      <h2>Every artist starts somewhere.</h2>
      <p>Upload your first artwork to create your own album.</p>
      <button className="primary" onClick={onUpload}>
        <Icon name="plus" />
        Share your artwork
      </button>
    </div>
  );
}

function GalleryContent({
  artworks,
  albums,
  loading,
  error,
  activeTab,
  selectedArtist,
  onArtistSelect,
  onUpload,
  onArtworkSelect,
}) {
  if (loading && !artworks.length) {
    return (
      <div className="loading" role="status">
        Opening the gallery…
      </div>
    );
  }

  if (activeTab === 'latest' || selectedArtist) {
    return (
      <LatestArtworks
        artworks={artworks}
        selectedArtist={selectedArtist}
        showSampleNotice={!error}
        onBack={() => onArtistSelect(null)}
        onUpload={onUpload}
        onArtworkSelect={onArtworkSelect}
      />
    );
  }

  if (!albums.length) return error ? null : <EmptyAlbums onUpload={onUpload} />;
  return <AlbumGrid albums={albums} onArtistSelect={onArtistSelect} />;
}

export default function Gallery(props) {
  const { artworks, error, onRetry, activeTab, onTabChange } = props;
  const albums = groupByArtist(artworks);

  return (
    <section id="gallery" className="gallery-section">
      <GalleryTabs
        artworkCount={artworks.length}
        albumCount={albums.length}
        activeTab={activeTab}
        onTabChange={onTabChange}
      />
      <div id="gallery-panel" role="tabpanel" aria-labelledby={`${activeTab}-tab`} tabIndex={0}>
        {error && (
          <div className="load-error" role="alert">
            {error}
            <button onClick={onRetry}>Try again</button>
          </div>
        )}
        <GalleryContent {...props} albums={albums} />
      </div>
    </section>
  );
}
