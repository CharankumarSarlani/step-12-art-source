import { useState } from 'react';
import { useSession } from 'next-auth/react';
import Modal from './Modal.jsx';
import ImagePicker from './ImagePicker.jsx';
import { uploadArtwork } from '@/lib/artwork-client.js';
import { FIELD_LIMITS } from '@/shared/artwork-rules.js';

export default function SubmissionDialog({ onClose, onUploaded }) {
  const { data: session } = useSession();
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedName, setSubmittedName] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!image) return setError('Choose a JPEG, PNG, or GIF image first.');
    const form = new FormData(event.currentTarget);
    form.set('image', image);
    setBusy(true);
    try {
      // The artist is taken from the session on the server, so nothing here
      // decides who the artwork is credited to.
      const artwork = await uploadArtwork(form);
      onUploaded(artwork);
      setSubmittedName(artwork.name);
    } catch (error) {
      setError(error.message || 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={() => !busy && onClose()} label="submission-title">
      <span className="eyebrow">MAKE YOUR MARK</span>
      <h2 id="submission-title">
        {submittedName ? (
          <>
            Thanks, {submittedName}
            <span>!</span>
          </>
        ) : (
          <>
            Share your artwork<span>.</span>
          </>
        )}
      </h2>
      {submittedName ? (
        <div className="submission-success" role="status">
          <p className="muted">Share your artwork.</p>
          <p>Your artwork is now in the gallery.</p>
          <button className="primary full" onClick={onClose}>
            Back to gallery
          </button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <p className="muted">Add your artwork and a few words about it.</p>
          <fieldset disabled={busy}>
            <ImagePicker onChange={setImage} />
            <p className="form-identity">
              Uploading as <strong>{session?.user?.name}</strong>
            </p>
            <label htmlFor="artwork-title">
              Artwork title <small>optional</small>
            </label>
            <input id="artwork-title" name="title" maxLength={FIELD_LIMITS.title} />
            <label htmlFor="artwork-description">Description</label>
            <textarea
              id="artwork-description"
              name="description"
              required
              maxLength={FIELD_LIMITS.description}
              rows={3}
            />
            <p className="form-note" id="upload-note">
              Your name, description, and artwork will be visible to everyone.
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="primary full" type="submit">
              {busy ? 'Uploading…' : 'Publish artwork'}
            </button>
          </fieldset>
        </form>
      )}
    </Modal>
  );
}
