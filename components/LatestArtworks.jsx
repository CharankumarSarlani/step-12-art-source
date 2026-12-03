import { examples } from '@/lib/artworks.js';
import ArtworkCard from './ArtworkCard.jsx';
import Icon from './Icon.jsx';

function AlbumHeading({ artist, count, onBack }) {
  return (
    <div className="album-heading">
      <button className="text-button" onClick={onBack}>
        <Icon name="back" />
        All albums
      </button>
      <h2>
        {artist}’s collection <span className="count">{count}</span>
      </h2>
    </div>
  );
}

function SampleNotice({ onUpload }) {
  return (
    <div className="sample-banner">
      <span>
        <strong>Your gallery starts with you.</strong> Here’s a little inspiration while we wait for
        the first submission.
      </span>
      <button onClick={onUpload}>
        Share the first artwork <Icon name="plus" size={16} />
      </button>
    </div>
  );
}

export default function LatestArtworks({
  artworks,
  selectedArtist,
  showSampleNotice,
  onBack,
  onUpload,
  onArtworkSelect,
}) {
  const collection = artworks.length || !showSampleNotice ? artworks : examples;
  const visibleArtworks = selectedArtist
    ? artworks.filter((artwork) => artwork.name.toLowerCase() === selectedArtist.toLowerCase())
    : collection;

  return (
    <>
      {selectedArtist && (
        <AlbumHeading artist={selectedArtist} count={visibleArtworks.length} onBack={onBack} />
      )}
      {!artworks.length && showSampleNotice && <SampleNotice onUpload={onUpload} />}
      <div className={selectedArtist ? 'art-grid' : 'art-grid latest-art-grid'}>
        {visibleArtworks.map((artwork, index) => (
          <ArtworkCard key={artwork.id} artwork={artwork} index={index} onOpen={onArtworkSelect} />
        ))}
      </div>
    </>
  );
}
