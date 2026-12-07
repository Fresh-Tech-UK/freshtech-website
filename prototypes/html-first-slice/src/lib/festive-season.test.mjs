import assert from 'node:assert/strict';
import test from 'node:test';
import { isFestiveSeason } from './festive-season.mjs';

const at = (year, month, day, hour = 12) => new Date(year, month - 1, day, hour);

test('the season opens on 1 December and closes after 5 January', () => {
  assert.equal(isFestiveSeason(at(2026, 11, 30, 23)), false);
  assert.equal(isFestiveSeason(at(2026, 12, 1, 0)), true);
  assert.equal(isFestiveSeason(at(2026, 12, 25)), true);
  assert.equal(isFestiveSeason(at(2026, 12, 31, 23)), true);
  assert.equal(isFestiveSeason(at(2027, 1, 1, 0)), true);
  assert.equal(isFestiveSeason(at(2027, 1, 5, 23)), true);
  assert.equal(isFestiveSeason(at(2027, 1, 6, 0)), false);
});

test('the rest of the year is never festive', () => {
  for (let month = 2; month <= 11; month++) assert.equal(isFestiveSeason(at(2027, month, 15)), false, `month ${month}`);
});

test('an unusable date is treated as out of season', () => {
  assert.equal(isFestiveSeason(new Date(Number.NaN)), false);
  assert.equal(isFestiveSeason(undefined), false);
  assert.equal(isFestiveSeason('2026-12-25'), false);
});
