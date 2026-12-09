import assert from 'node:assert/strict';
import test from 'node:test';
import { absoluteImageUrl, contentImageSrcset, contentImageUrl, contentImageVariant, isContentImage, parseContentImage } from './content-image.mjs';

test('parses scaled, cropped and absolute renditions', () => {
  assert.deepEqual(parseContentImage('/images/content/zero-trust.1200.jpg'), { stem: 'zero-trust', width: 1200, height: null, format: 'jpg' });
  assert.deepEqual(parseContentImage('https://fresh-tech.uk/images/content/a-b.800x450.webp'), { stem: 'a-b', width: 800, height: 450, format: 'webp' });
});

test('rejects anything outside the naming rule', () => {
  for (const url of ['/images/content/Zero.1200.jpg', '/images/content/a.jpg', '/images/content/a.0.jpg', '/images/content/a.1200.gif', '/images/content/../a.1200.jpg', '/images/team/a.1200.jpg', 'https://example.com/images/content/a.1200.jpg', null]) {
    assert.equal(isContentImage(url), false, String(url));
  }
  assert.throws(() => contentImageUrl('Bad Stem', 100), /Not a valid content image/);
});

test('derives other renditions from any one of them', () => {
  assert.equal(contentImageVariant('/images/content/a-b.1200.jpg', 256, 192), '/images/content/a-b.256x192.webp');
  assert.equal(contentImageVariant('/images/content/a-b.1200.jpg', 625, null, 'png'), '/images/content/a-b.625.png');
  assert.equal(contentImageVariant('https://res.cloudinary.com/demo/image/upload/a.jpg', 256), null);
});

test('builds scaled and cropped srcsets, and none for other URLs', () => {
  assert.equal(contentImageSrcset('/images/content/a.1200.jpg', [480, 720]), '/images/content/a.480.webp 480w, /images/content/a.720.webp 720w');
  assert.equal(contentImageSrcset('/images/content/a.1200.jpg', [400, 800], [16, 9]), '/images/content/a.400x225.webp 400w, /images/content/a.800x450.webp 800w');
  assert.equal(contentImageSrcset('https://example.com/a.jpg', [480]), undefined);
});

test('absolute URLs are only added to site-relative paths', () => {
  assert.equal(absoluteImageUrl('/images/content/a.1200.jpg'), 'https://fresh-tech.uk/images/content/a.1200.jpg');
  assert.equal(absoluteImageUrl('https://example.com/a.jpg'), 'https://example.com/a.jpg');
});
