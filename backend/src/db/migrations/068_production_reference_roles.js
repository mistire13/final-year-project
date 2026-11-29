'use strict';

// Fresh deployments need lookup roles, but must never run development user seeds.
exports.up = async knex => {
  await knex('roles').insert([
    { id: 0, name: 'super_admin' }, { id: 1, name: 'admin' },
    { id: 2, name: 'caregiver' }, { id: 3, name: 'parent' },
  ]).onConflict('id').ignore();
};
// Other records may reference these fixed roles; rolling back must preserve them.
exports.down = async () => {};
