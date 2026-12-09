import { areaServed, sharedSchemas, siteTitle } from './service-seo.mjs';

const SITE = 'https://fresh-tech.uk';
export const PRICING_RAW_TITLE = 'Pricing: One IT support plan, priced openly';
// Quotes the plan prices in data/pricing.json; verify-pricing-output.mjs fails
// the build if the two drift apart.
export const PRICING_DESCRIPTION = "One managed IT support and security plan: £55 per person plus £15 per computer a month, from £150 a month. Onsite visits and projects billed separately.";
export const PRICING_CANONICAL = `${SITE}/pricing`;
// The pricing H1. Held here because the page, the two output checks and the two
// browser gates all assert it; when it was a literal in each, an October 2026
// change to the heading left four of them stale.
export const PRICING_H1 = 'One plan. Nothing important left out.';

export function pricingHead() {
  const { localBusiness, organization } = sharedSchemas();
  return {
    title: siteTitle(PRICING_RAW_TITLE),
    description: PRICING_DESCRIPTION,
    canonical: PRICING_CANONICAL,
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: PRICING_RAW_TITLE,
        description: PRICING_DESCRIPTION,
        url: PRICING_CANONICAL,
        provider: { '@id': `${SITE}/#localbusiness` },
        areaServed: areaServed(),
      },
      localBusiness,
      organization,
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Pricing', item: PRICING_CANONICAL },
        ],
      },
    ],
  };
}
