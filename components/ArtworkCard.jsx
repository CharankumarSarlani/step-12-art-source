import Icon from './Icon.jsx';
import { initials } from '@/lib/artworks.js';
export default function ArtworkCard({ artwork, onOpen, index }) {
  const title = artwork.title?.trim() || 'Untitled artwork';
  return (
    <article className="art-card" style={{ animationDelay: `${index * 50}ms` }}>
      <button
        className="art-card-open"
        onClick={() => onOpen(artwork)}
        aria-label={`View ${title} by ${artwork.name}`}
      />
      <div className="art-image">
        <img
          src={artwork.image}
          alt={title}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.display = 'none';
            event.currentTarget.nextElementSibling.hidden = false;
          }}
        />
        <span hidden className="image-error">
          Image unavailable
        </span>
        {artwork.sample && <span className="sample-tag">SAMPLE ARTWORK</span>}
        <span className="view-tag">
          View artwork <Icon name="plus" size={16} />
        </span>
      </div>
      <div className="art-info">
        <div className="art-heading">
          <h3>{title}</h3>
          {!artwork.sample && (
            <span className="date">
              {new Date(artwork.createdAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          )}
        </div>
        <p className="art-description">{artwork.description}</p>
        <div className="artist">
          <span className={`avatar tone-${index % 4}`}>{initials(artwork.name)}</span>
          <span>{artwork.name}</span>
          {artwork.sample && <small>Inspiration collection</small>}
        </div>
      </div>
    </article>
  );
}
