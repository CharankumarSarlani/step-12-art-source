import Modal from './Modal.jsx';

export default function ArtworkDetail({ artwork, onClose }) {
  const title = artwork.title?.trim() || 'Untitled artwork';
  return (
    <Modal className="detail-modal" onClose={onClose} label="detail-title">
      <img src={artwork.image} alt={title} />
      <div className="detail-info">
        <h2 id="detail-title">{title}</h2>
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
