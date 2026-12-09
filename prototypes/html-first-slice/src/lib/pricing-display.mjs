// Price arithmetic for the single plan. The pricing page, the calculator's
// server-rendered defaults and the homepage all use this, so a price is only
// ever worked out one way.
export const gbp = value => `£${value.toLocaleString('en-GB')}`;

export function monthlyPrice(plan, people, computers) {
  for (const [label, value] of [['people', people], ['computers', computers]]) {
    if (!Number.isInteger(value) || value < 0) throw new Error(`${label} must be a whole number of zero or more`);
  }
  const raw = people * plan.perPerson + computers * plan.perComputer;
  const minimumApplied = raw < plan.minimumMonthly;
  return { raw, minimumApplied, monthly: minimumApplied ? plan.minimumMonthly : raw };
}
