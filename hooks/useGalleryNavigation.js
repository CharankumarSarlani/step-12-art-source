import { useEffect, useState } from 'react';

export function readGalleryLocation(href) {
  const params = new URL(href).searchParams;
  const selectedArtist = params.get('intern')?.trim() || null;
  return {
    activeTab: selectedArtist || params.get('view') === 'albums' ? 'albums' : 'latest',
    selectedArtist,
  };
}

export function galleryUrl(href, { activeTab, selectedArtist }) {
  const url = new URL(href);
  if (activeTab === 'albums') url.searchParams.set('view', 'albums');
  else url.searchParams.delete('view');
  if (selectedArtist) url.searchParams.set('intern', selectedArtist);
  else url.searchParams.delete('intern');
  return url;
}

// What the server renders, before any URL has been read.
const DEFAULT_LOCATION = { activeTab: 'latest', selectedArtist: null };

export default function useGalleryNavigation() {
  // Deliberately not read from `window` here: this runs during server
  // rendering, where there is no URL, and a different first client render would
  // be a hydration mismatch. The real location is adopted on mount below.
  const [location, setLocation] = useState(DEFAULT_LOCATION);

  useEffect(() => {
    const read = () => setLocation(readGalleryLocation(window.location.href));
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);

  function navigate(next) {
    const url = galleryUrl(window.location.href, next);
    if (url.href !== window.location.href) window.history.pushState(null, '', url);
    setLocation(next);
  }

  return {
    ...location,
    changeTab: (activeTab) => navigate({ activeTab, selectedArtist: null }),
    selectArtist: (selectedArtist) => navigate({ activeTab: 'albums', selectedArtist }),
  };
}
