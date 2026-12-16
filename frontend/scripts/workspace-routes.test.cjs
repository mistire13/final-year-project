const test = require('node:test');
const assert = require('node:assert/strict');
const { workspaceRouteFailure } = require('../src/portal/workspaceRoutes.ts');
const { plusNavigationFeatures } = require('../src/portal/subscriptions.ts');

test('staff front-desk shifts route is allowed on Plus and forbidden without access instead of 404', () => {
  const staffPages = ['arrivals', 'pickups', 'reports', 'health', 'communication', 'events', 'staff-scheduling'];
  const knownPages = [...new Set([...staffPages, ...Object.keys(plusNavigationFeatures), 'dashboard', 'workspace', 'users', 'email-settings', 'account-settings', 'profile'])];
  const plusAvailable = ['account-settings', 'email-settings', 'profile', ...staffPages];
  const standardAvailable = ['account-settings', 'email-settings', 'profile', ...staffPages.filter((p) => p !== 'staff-scheduling')];

  assert.equal(workspaceRouteFailure('/staff/staff-scheduling', 'caregiver', knownPages, plusAvailable), null);
  assert.equal(workspaceRouteFailure('/staff/arrivals', 'caregiver', knownPages, plusAvailable), null);
  assert.equal(workspaceRouteFailure('/staff/staff-scheduling', 'caregiver', knownPages, standardAvailable), 'forbidden');
  assert.equal(workspaceRouteFailure('/staff/unknown-route', 'caregiver', knownPages, plusAvailable), 'not-found');
});

