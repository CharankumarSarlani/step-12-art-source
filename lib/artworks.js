export const examples = [
  {
    id: 'sample-1',
    name: 'Vincent van Gogh',
    title: 'Wheat Field with Cypresses',
    description: 'Swirling skies and golden fields. A little inspiration for your next creation.',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/c/ce/Wheat-Field-with-Cypresses-%281889%29-Vincent-van-Gogh-Met.jpg',
    source: 'https://en.wikipedia.org/wiki/Wheat_Field_with_Cypresses',
    sample: true,
  },
  {
    id: 'sample-2',
    name: 'Claude Monet',
    title: 'Water Lilies',
    description: 'An exploration of light, reflections, and the quiet colors of a garden pond.',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/b/b6/Water-Lilies_Claude_Monet_%281916-1919%29-_Fondation_Beyeler_Basel_%28W1854%29.jpg',
    source:
      'https://commons.wikimedia.org/wiki/File:Water-Lilies_Claude_Monet_(1916-1919)-_Fondation_Beyeler_Basel_(W1854).jpg',
    sample: true,
  },
];
export const initials = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

export function groupByArtist(artworks) {
  const albums = new Map();
  for (const artwork of artworks) {
    const key = artwork.name.toLowerCase();
    if (!albums.has(key)) albums.set(key, { name: artwork.name, items: [] });
    albums.get(key).items.push(artwork);
  }
  return Array.from(albums.values());
}
