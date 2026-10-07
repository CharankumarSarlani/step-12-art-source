export async function fetchArtworks() {
  const basePath = import.meta.env.BASE_URL;
  const response = await fetch(`${basePath}artworks.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error('The gallery could not be loaded. Please try again.');

  const artworks = await response.json();
  return artworks.map((artwork) => ({ ...artwork, image: `${basePath}${artwork.image}` }));
}
