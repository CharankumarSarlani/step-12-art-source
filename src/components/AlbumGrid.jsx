import { initials } from '../artworks.js';
import Icon from './Icon.jsx';

function AlbumCard({ album, index, onSelect }) {
  const artworkCount = album.items.length;

  return (
    <button className="album-card" onClick={() => onSelect(album.name)}>
      <div className="album-cover">
        <img src={album.items[0].image} alt={`Artwork by ${album.name}`} />
        <span>
          <Icon name="album" size={24} />
        </span>
      </div>
      <div className="album-info">
        <span className={`avatar tone-${index % 4}`}>{initials(album.name)}</span>
        <div>
          <h3>{album.name}</h3>
          <p>
            {artworkCount} {artworkCount === 1 ? 'artwork' : 'artworks'}
          </p>
        </div>
        <Icon name="plus" />
      </div>
    </button>
  );
}

export default function AlbumGrid({ albums, onArtistSelect }) {
  return (
    <div className="album-grid">
      {albums.map((album, index) => (
        <AlbumCard key={album.name} album={album} index={index} onSelect={onArtistSelect} />
      ))}
    </div>
  );
}
