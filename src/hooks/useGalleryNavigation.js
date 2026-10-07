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

export default function useGalleryNavigation() {
  const [location, setLocation] = useState(() => readGalleryLocation(window.location.href));

  useEffect(() => {
    const onBackOrForward = () => setLocation(readGalleryLocation(window.location.href));
    window.addEventListener('popstate', onBackOrForward);
    return () => window.removeEventListener('popstate', onBackOrForward);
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
