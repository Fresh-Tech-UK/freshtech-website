import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pricing } from '../src/generated/pricing-data.mjs';
import { PRICING_DESCRIPTION, PRICING_H1, pricingHead } from '../src/lib/pricing-seo.mjs';
import { gbp, monthlyPrice } from '../src/lib/pricing-display.mjs';

const html = await readFile(resolve('dist/pricing/index.html'), 'utf8');
const text = html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replaceAll('&pound;', '£').replaceAll('&#163;', '£')
  .replaceAll('&ndash;', '–').replaceAll('&middot;', '·')
  .replaceAll('&rsquo;', '’').replaceAll('&#39;', "'")
  .replaceAll('&quot;', '"').replaceAll('&amp;', '&')
  .replace(/\s+/g, ' ').trim();
let assertions = 0;
const check = (condition, message) => { assertions++; assert.ok(condition, message); };
const hasText = value => text.includes(String(value).replace(/\s+/g, ' ').trim());

const expectedSections = ['hero', 'live-stats', 'plan', 'inclusions', 'extras', 'agreement', 'comparison', 'objections', 'free-review', 'final-cta'];
const actualSections = [...html.matchAll(/data-section="([^"]+)"/g)].map(match => match[1]);
check(JSON.stringify(actualSections) === JSON.stringify(expectedSections), `Pricing section order differs: ${actualSections.join(', ')}`);

for (const expected of [
  PRICING_H1, 'One plan. No tiers to pick from.', 'What every client gets',
  'What is not in the monthly fee', 'The terms, in plain English', 'Compare the real cost',
  'The three blockers. Addressed.', "Not sure what you're paying for?", "20 minutes. That's all it takes.",
]) check(hasText(expected), `Pricing output is missing source copy: ${expected}`);

const plan = pricing.plan;
check((html.match(/data-plan-card/g) || []).length === 1, 'There must be exactly one plan card');
check(hasText(plan.name) && hasText(plan.note) && hasText(plan.minimumNote), 'Plan name, note or minimum note missing');
check(hasText(`${gbp(plan.perPerson)} per person / month`), 'Per-person price missing from the plan card');
check(hasText(`+ ${gbp(plan.perComputer)} per computer / month`), 'Per-computer price missing from the plan card');
check(hasText(`${gbp(plan.minimumMonthly)} a month minimum`), 'Monthly minimum missing from the plan card');
// The worked examples and the no-JavaScript estimate must be the plan arithmetic.
for (const [people, computers] of [[1, 1], [5, 5], [10, 10], [25, 30]]) {
  check(hasText(gbp(monthlyPrice(plan, people, computers).monthly)), `Worked example for ${people} people and ${computers} computers is missing or wrong`);
}
check((html.match(/data-plan-example/g) || []).length === 4, 'Worked example count differs');
check(hasText(`Example: 10 people with 10 computers is ${gbp(monthlyPrice(plan, 10, 10).monthly)} per month`), 'No-JavaScript estimate is missing or wrong');
check(html.includes(`data-per-person="${plan.perPerson}"`) && html.includes(`data-per-computer="${plan.perComputer}"`) && html.includes(`data-minimum="${plan.minimumMonthly}"`), 'Calculator rates differ from the plan');
for (const price of [gbp(plan.perPerson), gbp(plan.perComputer), gbp(plan.minimumMonthly)]) {
  check(PRICING_DESCRIPTION.includes(price), `Meta description no longer quotes the plan price ${price}`);
}

for (const item of pricing.included) {
  check(hasText(item.title), `Inclusion title missing: ${item.title}`);
  check(hasText(item.desc), `Inclusion description missing: ${item.title}`);
}
check((html.match(/data-extra-card/g) || []).length === pricing.extras.length, 'Separately charged item count differs');
for (const item of pricing.extras) {
  for (const value of Object.values(item)) check(hasText(value), `Separately charged item is incomplete: ${item.title}`);
}
check((html.match(/data-agreement-card/g) || []).length === pricing.agreement.length, 'Agreement card count differs');
for (const item of pricing.agreement) {
  check(hasText(item.title) && hasText(item.desc), `Agreement term missing: ${item.title}`);
}
const objectionCards = [...html.matchAll(/<article class="objection-card">([\s\S]*?)<\/article>/g)].map(match => match[1]);
check(objectionCards.length === pricing.objections.length, 'Objection card inventory differs');
for (const objection of pricing.objections) {
  check(hasText(objection.q) && hasText(objection.a), `Objection missing: ${objection.q}`);
}
// The three tiers, their prices, the contractual response table and the items
// withdrawn with them must not come back by accident.
for (const retired of ['Standard', 'Premium plan', 'Most popular', '/ user / month', 'Same SLA on every plan', '£10/user/month', 'money-back guarantee', '30-day rolling', 'webhosting', 'Domain renewal']) {
  check(!hasText(retired), `Retired pricing copy is back: ${retired}`);
}
check(!html.includes('data-tier-card') && !html.includes('class="sla-table"'), 'Retired tier cards or SLA table are back');
check(hasText('Last reviewed December 2026 · Sam James'), 'Last-reviewed stamp missing');

for (const href of ['#plan', '/contact', '/contact?ref=spend-review', '/microsoft-business-premium', '/terms-of-business']) {
  check(html.includes(`href="${href}"`), `Pricing link missing: ${href}`);
}
check(html.includes('data-website-proof') && html.includes('data-proof-metrics hidden') && html.includes('data-proof-feedback hidden'), 'Proof must start hidden');
check(html.includes('data-calculator'), 'Calculator hook missing');
check(html.includes('class="static-fallback"'), 'No-JavaScript calculator fallback missing');
check(!/<[^>]+class=["'][^"']*\bslice-note\b[^"']*["']/i.test(html), 'Old partial-slice note remains');
check(!html.includes('data-reactroot') && !html.includes('<astro-island'), 'Pricing output contains framework hydration markup');

const head = pricingHead();
check(html.includes(`<title>${head.title}</title>`), 'Pricing title does not match SEO contract');
check(html.includes(`<link rel="canonical" href="${head.canonical}">`), 'Pricing canonical missing');
check(html.includes(`content="${head.description.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"`), 'Pricing description missing');
const schemaMatch = html.match(/<script id="json-ld-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/);
check(Boolean(schemaMatch), 'Pricing JSON-LD block missing');
const schemas = JSON.parse(schemaMatch[1]);
check(JSON.stringify(schemas) === JSON.stringify(head.schemas), 'Pricing JSON-LD differs from SEO contract');
check(html.includes('aria-current="page">Pricing</a>'), 'Pricing navigation item is not active');

console.log(`${assertions} pricing parity assertions passed`);
