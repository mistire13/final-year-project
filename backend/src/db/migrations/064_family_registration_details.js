'use strict';
exports.up = async knex => {
  await knex.schema.alterTable('children', table => table.jsonb('registration_details').nullable());
};
exports.down = async knex => {
  await knex.schema.alterTable('children', table => table.dropColumn('registration_details'));
};
