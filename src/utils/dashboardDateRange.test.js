import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDashboardDateRange } from './dashboardDateRange.js';

const currentDate = new Date('2026-12-14T12:00:00.000Z');

test('this month filter requests only the current month', () => {
  assert.deepEqual(getDashboardDateRange('1m', currentDate), {
    from: '2026-12-01',
    to: '2026-12-14',
  });
});

test('three- and six-month filters use the expected month boundaries', () => {
  assert.deepEqual(getDashboardDateRange('3m', currentDate), {
    from: '2026-10-01',
    to: '2026-12-14',
  });
  assert.deepEqual(getDashboardDateRange('6m', currentDate), {
    from: '2026-07-01',
    to: '2026-12-14',
  });
});

test('all-time filter omits date bounds', () => {
  assert.deepEqual(getDashboardDateRange('all', currentDate), {});
});
