import { FIELD_LIMITS } from '../shared/artwork-rules.js';

const FIELD_NAMES = ['Your name', 'Artwork title', 'Description', 'Artwork image'];
const ATTACHMENT_PATTERN =
  /https:\/\/(?:github\.com\/user-attachments\/assets\/[a-f0-9-]+|user-images\.githubusercontent\.com\/[^\s<>"')]+)/gi;

function readFields(body) {
  const headings = [
    ...body.matchAll(/^### (Your name|Artwork title|Description|Artwork image)\r?$/gm),
  ];
  if (
    headings.length !== FIELD_NAMES.length ||
    headings.some((heading, index) => heading[1] !== FIELD_NAMES[index])
  ) {
    throw new Error('Use the artwork Issue form and keep its field headings unchanged.');
  }

  return headings.map((heading, index) => {
    const end = headings[index + 1]?.index ?? body.length;
    const value = body.slice(heading.index + heading[0].length, end).trim();
    return value === '_No response_' ? '' : value;
  });
}

export function parseSubmission(issue) {
  const [rawName, rawTitle, description, attachment] = readFields(issue.body || '');
  const name = rawName.replace(/\s+/g, ' ');
  const title = rawTitle || 'Untitled artwork';
  const exceedsLimits =
    name.length > FIELD_LIMITS.name ||
    title.length > FIELD_LIMITS.title ||
    description.length > FIELD_LIMITS.description;
  if (!name || !description || exceedsLimits) {
    throw new Error('Add your name and description, and keep within the field limits.');
  }

  const urls = attachment.match(ATTACHMENT_PATTERN) || [];
  if (urls.length !== 1)
    throw new Error('Attach exactly one JPEG or PNG using GitHub’s image attachment button.');
  return { name, title, description, attachmentUrl: urls[0] };
}

export function isApprovedArtwork(issue) {
  if (issue.pull_request) return false;
  const labels = issue.labels.map((label) => (typeof label === 'string' ? label : label.name));
  return labels.includes('artwork') && labels.includes('publish-artwork');
}
