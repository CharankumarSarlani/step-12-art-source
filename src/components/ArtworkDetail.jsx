import Modal from './Modal.jsx';

export default function ArtworkDetail({ artwork, onClose }) {
  return (
    <Modal className="detail-modal" onClose={onClose} label="detail-title">
      <img src={artwork.image} alt={artwork.title} />
      <div className="detail-info">
        <span className="eyebrow">
          {artwork.sample ? 'INSPIRATION COLLECTION' : 'FROM OUR COLLECTIVE'}
        </span>
        <h2 id="detail-title">{artwork.title}</h2>
        <p className="detail-artist">By {artwork.name}</p>
        <p>{artwork.description}</p>
        {artwork.source && (
          <a href={artwork.source} target="_blank" rel="noreferrer">
            Image source · Wikimedia Commons
          </a>
        )}
      </div>
    </Modal>
  );
}
