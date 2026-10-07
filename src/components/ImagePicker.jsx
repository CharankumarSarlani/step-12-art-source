import { useEffect, useState } from 'react';
import { MAX_IMAGE_SIZE } from '../../shared/artwork-rules.js';

export default function ImagePicker({ file, onChange }) {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return setPreview('');
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(event) {
    const selected = event.target.files[0];
    setError('');
    if (!selected) return;
    if (
      !['image/jpeg', 'image/png'].includes(selected.type) ||
      selected.size > MAX_IMAGE_SIZE ||
      !selected.size
    ) {
      setError('Choose a JPEG or PNG image up to 5 MB.');
      event.target.value = '';
      onChange(null);
      return;
    }
    onChange(selected);
  }

  return (
    <div className="dropzone">
      {preview && (
        <img
          src={preview}
          alt="Preview of your artwork"
          onError={() => {
            setError('This image cannot be opened. Choose another image.');
            onChange(null);
          }}
        />
      )}
      <label htmlFor="artwork-image">Choose your artwork</label>
      <input
        id="artwork-image"
        type="file"
        accept="image/jpeg,image/png"
        onChange={choose}
        aria-describedby="image-help"
      />
      <small id="image-help">JPEG or PNG, up to 5 MB.</small>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
