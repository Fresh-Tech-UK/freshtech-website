// Self-hosted content images. Masters live in image-sources/<stem>.(jpg|png);
// pages reference renditions by name and scripts/generate-content-images.mjs
// cuts exactly the renditions a build references into <dist>/images/content/.
//
//   /images/content/<stem>.<width>.<format>            scaled to that width
//   /images/content/<stem>.<width>x<height>.<format>   centre-cropped to fill
//
// Formats are webp (pages), jpg (social cards, feeds) and png (logos in
// structured data). Content records store one rendition, normally
// <stem>.1200.jpg; every helper here derives the others from its stem.
const SITE = 'https://fresh-tech.uk';
export const CONTENT_IMAGE_DIR = '/images/content/';
export const CONTENT_IMAGE_PATTERN = /^(?:https:\/\/fresh-tech\.uk)?\/images\/content\/([a-z0-9]+(?:-[a-z0-9]+)*)\.([1-9]\d{1,3})(?:x([1-9]\d{1,3}))?\.(webp|jpg|png)$/;

export function parseContentImage(url) {
  const match = typeof url === 'string' ? url.match(CONTENT_IMAGE_PATTERN) : null;
  return match ? { stem: match[1], width: Number(match[2]), height: match[3] ? Number(match[3]) : null, format: match[4] } : null;
}
export const isContentImage = url => parseContentImage(url) !== null;

export function contentImageUrl(stem, width, height = null, format = 'webp') {
  const url = `${CONTENT_IMAGE_DIR}${stem}.${width}${height ? `x${height}` : ''}.${format}`;
  if (!CONTENT_IMAGE_PATTERN.test(url)) throw new Error(`Not a valid content image rendition: ${url}`);
  return url;
}

// Another rendition of the same master; null when the URL is not a content image.
export function contentImageVariant(url, width, height = null, format = 'webp') {
  const parsed = parseContentImage(url);
  return parsed ? contentImageUrl(parsed.stem, width, height, format) : null;
}

// `ratio` is [w, h] for a cropped set (for example [16, 9]); omit it to keep the master's shape.
export function contentImageSrcset(url, widths, ratio = null) {
  const parsed = parseContentImage(url);
  if (!parsed) return undefined;
  return widths.map(width => `${contentImageUrl(parsed.stem, width, ratio ? Math.round((width * ratio[1]) / ratio[0]) : null)} ${width}w`).join(', ');
}

// Social cards, feeds and structured data need an absolute URL.
export const absoluteImageUrl = url => (typeof url === 'string' && url.startsWith('/') ? `${SITE}${url}` : url);
