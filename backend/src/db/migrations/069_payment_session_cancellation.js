'use strict';
exports.up = async knex => {
  await knex.raw(`ALTER TABLE subscription_payment_intents DROP CONSTRAINT payment_intent_status_valid;
    ALTER TABLE subscription_payment_intents ADD CONSTRAINT payment_intent_status_valid
    CHECK(status IN ('pending','verification_pending','verified','rejected','consumed','resolved','cancelled'));`);
};
exports.down = async knex => {
  // Preserve cancellation records; refuse rollback if the older schema cannot represent them.
  await knex.raw(`ALTER TABLE subscription_payment_intents DROP CONSTRAINT payment_intent_status_valid;
    ALTER TABLE subscription_payment_intents ADD CONSTRAINT payment_intent_status_valid
    CHECK(status IN ('pending','verification_pending','verified','rejected','consumed','resolved'));`);
};
