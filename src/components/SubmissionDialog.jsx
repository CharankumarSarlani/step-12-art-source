import Modal from './Modal.jsx';
import { submissionUrl } from '../config.js';

export default function SubmissionDialog({ onClose }) {
  return (
    <Modal onClose={onClose} label="submission-title">
      <span className="eyebrow">MAKE YOUR MARK</span>
      <h2 id="submission-title">
        Share your artwork<span>.</span>
      </h2>
      <p className="muted">
        Submit through GitHub using your GitHub account. Add your name, a description, and one JPEG
        or PNG image up to 5 MB.
      </p>
      <p className="form-note">
        A maintainer reviews your submission before it appears in the gallery. Follow your GitHub
        issue for publication updates.
      </p>
      {submissionUrl ? (
        <a className="primary full" href={submissionUrl}>
          Continue to GitHub
        </a>
      ) : (
        <p className="error" role="status">
          Artwork submissions aren’t configured yet.
        </p>
      )}
    </Modal>
  );
}
