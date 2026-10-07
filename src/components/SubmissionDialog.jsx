import { useState } from 'react';
import Modal from './Modal.jsx';
import ImagePicker from './ImagePicker.jsx';
import { apiUrl } from '../config.js';
import { uploadArtwork } from '../api.js';
import { cohortName, INTERN_NAMES } from '../../shared/intern-cohort.js';
import { FIELD_LIMITS } from '../../shared/artwork-rules.js';

export default function SubmissionDialog({ onClose, onUploaded }) {
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedName, setSubmittedName] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!image) return setError('Choose a JPEG or PNG image first.');
    const form = new FormData(event.currentTarget);
    const code = form.get('code');
    form.delete('code');
    form.set('image', image);
    setBusy(true);
    try {
      const artwork = await uploadArtwork(form, code);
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
      ) : !apiUrl ? (
        <p className="error" role="status">
          Uploads are not configured yet. Please contact the organizer.
        </p>
      ) : (
        <form onSubmit={submit}>
          <p className="muted">Add your artwork and a few words about it.</p>
          <fieldset disabled={busy}>
            <ImagePicker onChange={setImage} />
            <label htmlFor="artist-name">Your name</label>
            <input
              id="artist-name"
              name="name"
              list="intern-names"
              placeholder="Type or select your name"
              autoComplete="off"
              required
              maxLength={FIELD_LIMITS.name}
              onChange={(event) => {
                const input = event.currentTarget;
                input.setCustomValidity(
                  input.value && !cohortName(input.value)
                    ? 'Select a name from the list.'
                    : '',
                );
              }}
            />
            <datalist id="intern-names">
              {INTERN_NAMES.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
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
            <label htmlFor="upload-code">Upload code</label>
            <input
              id="upload-code"
              name="code"
              type="password"
              required
              maxLength={128}
              autoComplete="off"
              aria-describedby="upload-note"
            />
            <p className="form-note" id="upload-note">
              Use the code shared by your organizer. Your name, description, and artwork will be
              visible to everyone.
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
