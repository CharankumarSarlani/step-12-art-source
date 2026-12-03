import { useCallback, useEffect, useState } from 'react';
import { fetchArtworks } from '@/lib/artwork-client.js';

export default function useArtworks() {
  const [artworks, setArtworks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      setArtworks(await fetchArtworks());
    } catch (error) {
      setError(error.message || 'The gallery is unavailable. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  function addArtwork(artwork) {
    setArtworks((current) => [artwork, ...current]);
  }

  return { artworks, loading, error, reload, addArtwork };
}
