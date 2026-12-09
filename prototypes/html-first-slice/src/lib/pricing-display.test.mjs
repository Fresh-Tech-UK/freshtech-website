import test from 'node:test';
import assert from 'node:assert/strict';
import { gbp, monthlyPrice } from './pricing-display.mjs';

const plan = { perPerson: 55, perComputer: 15, minimumMonthly: 150 };

test('the plan is priced per person plus per computer', () => {
  assert.deepEqual(monthlyPrice(plan, 10, 10), { raw: 700, minimumApplied: false, monthly: 700 });
  assert.deepEqual(monthlyPrice(plan, 20, 25), { raw: 1475, minimumApplied: false, monthly: 1475 });
});

test('small setups pay the monthly minimum', () => {
  assert.deepEqual(monthlyPrice(plan, 1, 1), { raw: 70, minimumApplied: true, monthly: 150 });
  assert.deepEqual(monthlyPrice(plan, 2, 2), { raw: 140, minimumApplied: true, monthly: 150 });
  assert.equal(monthlyPrice(plan, 3, 3).minimumApplied, false);
});

test('counts must be whole numbers', () => {
  assert.throws(() => monthlyPrice(plan, 1.5, 1), /people must be a whole number/);
  assert.throws(() => monthlyPrice(plan, 1, -1), /computers must be a whole number/);
});

test('pounds are formatted for the UK', () => {
  assert.equal(gbp(16800), '£16,800');
});
