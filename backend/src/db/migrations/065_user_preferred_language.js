"use strict";

exports.up = async (knex) => {
  await knex.schema.alterTable("users", (table) => {
    table.string("preferred_language", 5).notNullable().defaultTo("en");
  });
  await knex.raw(
    "ALTER TABLE users ADD CONSTRAINT chk_users_preferred_language CHECK (preferred_language IN ('en', 'am', 'om'))",
  );

  const hasPlatform = await knex.schema.hasTable("platform_accounts");
  if (hasPlatform) {
    await knex.schema.alterTable("platform_accounts", (table) => {
      table.string("preferred_language", 5).notNullable().defaultTo("en");
    });
    await knex.raw(
      "ALTER TABLE platform_accounts ADD CONSTRAINT chk_platform_preferred_language CHECK (preferred_language IN ('en', 'am', 'om'))",
    );
  }
};

exports.down = async (knex) => {
  await knex.raw("ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_preferred_language");
  await knex.schema.alterTable("users", (table) => {
    table.dropColumn("preferred_language");
  });

  const hasPlatform = await knex.schema.hasTable("platform_accounts");
  if (hasPlatform) {
    await knex.raw("ALTER TABLE platform_accounts DROP CONSTRAINT IF EXISTS chk_platform_preferred_language");
    await knex.schema.alterTable("platform_accounts", (table) => {
      table.dropColumn("preferred_language");
    });
  }
};

