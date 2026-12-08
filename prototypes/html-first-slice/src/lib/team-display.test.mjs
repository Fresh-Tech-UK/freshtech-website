import assert from 'node:assert/strict';
import test from 'node:test';
import { authorPosts, cardImageSources, expertiseIcon, portraitSources, readingTime, teamIconNodes } from './team-display.mjs';
import { personSchema, teamDescription, teamSeo } from './team-seo.mjs';

const member = {
  name: 'Ann One', shortName: 'Ann', slug: 'ann-one', role: 'Engineer', power: 'The Tester', bio: 'Short.',
  extendedBio: 'x'.repeat(200), expertise: ['Networking', 'Unknown Skill'], imgMasked: 'm', imgUnmasked: 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/b.png?v=2', linkedin: '',
};

test('author posts match shortName exactly, newest first, ties in source order', () => {
  const posts = [
    { slug: 'a', author: 'Ann', date: 'Jan 5, 2026' }, { slug: 'b', author: 'Ann One', date: 'Feb 1, 2026' },
    { slug: 'c', author: 'Ann', date: 'Mar 1, 2026' }, { slug: 'd', author: 'Ann', date: 'Jan 5, 2026' },
  ];
  assert.deepEqual(authorPosts(posts, member).map(post => post.slug), ['c', 'a', 'd']);
});

test('reading time follows ReadingTime.tsx: 200 wpm, minimum one minute, tags stripped', () => {
  assert.equal(readingTime('one two'), '1 min read');
  assert.equal(readingTime(`<p>${'word '.repeat(401)}</p>`), '3 min read');
});

test('expertise icons fall back to Shield and every glyph exists', () => {
  assert.equal(expertiseIcon('Networking'), 'Cpu');
  assert.equal(expertiseIcon('Unknown Skill'), 'Shield');
  for (const name of ['Shield', 'Cloud', 'Cpu', 'Wrench', 'Calendar', 'Clock', 'ArrowRight', 'Linkedin']) assert.ok(teamIconNodes(name).length);
});

test('Cloudinary images are requested at rendered sizes, other URLs pass through', () => {
  assert.equal(portraitSources(member.imgUnmasked).src, 'https://res.cloudinary.com/demo/image/upload/w_256,c_fill,ar_1:1,g_north,f_auto,q_auto/b.png?v=2');
  assert.match(cardImageSources('https://res.cloudinary.com/demo/image/upload/v1/x.jpg').srcset, /w_400,c_fill,ar_16:9,f_auto,q_auto\/v1\/x\.jpg 400w/);
  assert.equal(cardImageSources('https://example.com/x.jpg').src, 'https://example.com/x.jpg');
});

test('self-hosted portraits use their pre-sized WebP files and an absolute social image', () => {
  const local = { ...member, imgUnmasked: '/images/team/ann-one-unmasked-20260101.png' };
  assert.deepEqual(portraitSources(local.imgUnmasked), {
    src: '/images/team/ann-one-unmasked-20260101-256.webp',
    srcset: '/images/team/ann-one-unmasked-20260101-256.webp 256w, /images/team/ann-one-unmasked-20260101-512.webp 512w',
    sizes: '(min-width: 768px) 256px, 192px',
  });
  assert.equal(teamSeo(local).image, 'https://fresh-tech.uk/images/team/ann-one-unmasked-20260101.png');
  assert.equal(personSchema(local).image, 'https://fresh-tech.uk/images/team/ann-one-unmasked-20260101.png');
  assert.equal(teamSeo(member).image, member.imgUnmasked);
});

test('head follows AuthorPage: truncated description, profile type, Person without sameAs when LinkedIn is empty', () => {
  assert.equal(teamDescription(member), `${'x'.repeat(155)}...`);
  const seo = teamSeo(member);
  assert.equal(seo.title, 'Ann One - Engineer | Fresh Tech IT Support');
  assert.equal(seo.ogType, 'profile');
  assert.deepEqual(seo.schemas.map(schema => schema['@type']), ['Person', 'Organization', 'BreadcrumbList']);
  assert.equal('sameAs' in personSchema(member), false);
  assert.deepEqual(personSchema({ ...member, linkedin: 'https://www.linkedin.com/in/ann/' }).sameAs, ['https://www.linkedin.com/in/ann/']);
});

test('self-hosted post images on profile cards use 16:9 WebP crops', () => {
  const card = cardImageSources('/images/content/a-b.1200.jpg');
  assert.equal(card.src, '/images/content/a-b.640x360.webp');
  assert.equal(card.srcset, '/images/content/a-b.400x225.webp 400w, /images/content/a-b.640x360.webp 640w, /images/content/a-b.800x450.webp 800w');
});
