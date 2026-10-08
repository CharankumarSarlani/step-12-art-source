import { useState } from 'react';
import { MAX_IMAGE_SIZE } from '../../shared/artwork-rules.js';

export default function ImagePicker({ onChange }) {
  const [error, setError] = useState('');

  function choose(event) {
    const selected = event.target.files[0];
    setError('');
    if (!selected) return;
    if (
      !['image/jpeg', 'image/png', 'image/gif'].includes(selected.type) ||
      selected.size > MAX_IMAGE_SIZE ||
      !selected.size
    ) {
      setError('Choose a JPEG, PNG, or GIF image up to 5 MB.');
      event.target.value = '';
      onChange(null);
      return;
    }
    onChange(selected);
  }

  return (
    <div className="dropzone">
      <label htmlFor="artwork-image">Choose your artwork</label>
      <input
        id="artwork-image"
        type="file"
        accept="image/jpeg,image/png,image/gif"
        onChange={choose}
        aria-describedby="image-help"
      />
      <small id="image-help">JPEG, PNG, or GIF, up to 5 MB.</small>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
