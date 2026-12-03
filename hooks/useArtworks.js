import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchArtworks, mergeArtworks } from '@/lib/artwork-client.js';

export default function useArtworks() {
  const [artworks, setArtworks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pending = useRef(null);
  const uploadVersion = useRef(0);
  const recentlyUploaded = useRef([]);

  const reload = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const startedAt = uploadVersion.current;
    setLoading(true);

    try {
      const result = await fetchArtworks({ signal: controller.signal });
      if (!controller.signal.aborted) {
        const concurrent = recentlyUploaded.current.filter(({ version }) => version > startedAt);
        recentlyUploaded.current = concurrent;
        const latest = mergeArtworks(
          concurrent.map(({ artwork }) => artwork),
          result.artworks,
        );
        setArtworks((current) => (result.error ? mergeArtworks(latest, current) : latest));
        setError(result.error);
      }
    } catch {
      if (!controller.signal.aborted) setError('The gallery is unavailable. Please try again.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    return () => pending.current?.abort();
  }, [reload]);

  function addArtwork(artwork) {
    recentlyUploaded.current.unshift({ version: ++uploadVersion.current, artwork });
    setArtworks((current) => mergeArtworks([artwork], current));
  }

  return { artworks, loading, error, reload, addArtwork };
}
