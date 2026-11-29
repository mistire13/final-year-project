"use strict";

exports.up = async (knex) => {
  await knex("users").where({ preferred_language: "om" }).update({ preferred_language: "en" });
  await knex.raw("ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_preferred_language");
  await knex.raw(
    "ALTER TABLE users ADD CONSTRAINT chk_users_preferred_language CHECK (preferred_language IN ('en', 'am'))",
  );

  const hasPlatform = await knex.schema.hasTable("platform_accounts");
  if (hasPlatform) {
    await knex("platform_accounts")
      .where({ preferred_language: "om" })
      .update({ preferred_language: "en" });
    await knex.raw("ALTER TABLE platform_accounts DROP CONSTRAINT IF EXISTS chk_platform_preferred_language");
    await knex.raw(
      "ALTER TABLE platform_accounts ADD CONSTRAINT chk_platform_preferred_language CHECK (preferred_language IN ('en', 'am'))",
    );
  }
};

exports.down = async (knex) => {
  await knex.raw("ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_preferred_language");
  await knex.raw(
    "ALTER TABLE users ADD CONSTRAINT chk_users_preferred_language CHECK (preferred_language IN ('en', 'am', 'om'))",
  );

  const hasPlatform = await knex.schema.hasTable("platform_accounts");
  if (hasPlatform) {
    await knex.raw("ALTER TABLE platform_accounts DROP CONSTRAINT IF EXISTS chk_platform_preferred_language");
    await knex.raw(
      "ALTER TABLE platform_accounts ADD CONSTRAINT chk_platform_preferred_language CHECK (preferred_language IN ('en', 'am', 'om'))",
    );
  }
};

