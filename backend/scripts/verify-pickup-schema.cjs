'use strict';

// Run as the runtime role. Check the deployed schema even when migrations
// are managed separately and that role cannot read knex_migrations.
async function verifyPickupSchema(client) {
  await client.query('SELECT decision_history FROM pickup_guardians LIMIT 0');
  await client.query('SELECT can_review_pickups FROM guardian_links LIMIT 0');
  const { rows: [scope] } = await client.query(`
    SELECT EXISTS (SELECT FROM pg_trigger WHERE tgrelid='pickup_guardians'::regclass
                   AND tgname='archive_pickup_decision' AND tgenabled IN ('O','A')) AS history,
           EXISTS (SELECT FROM pg_constraint WHERE conrelid='pickup_guardians'::regclass
                   AND conname='pickup_guardian_status' AND pg_get_constraintdef(oid) LIKE '%expired%') AS expiry,
           (SELECT bool_and(relrowsecurity AND relforcerowsecurity) FROM pg_class
             WHERE oid IN ('pickup_guardians'::regclass, 'guardian_links'::regclass)) AS isolated`);
  if (!scope.history || !scope.expiry || !scope.isolated) {
    throw new Error('Pickup consent schema incomplete. Check migrations 080 and 081 before serving requests.');
  }
}

module.exports = { verifyPickupSchema };
